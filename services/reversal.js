// Simulated transfer reversal. Call only from an authenticated endpoint.
async function reverseTransfer(pool, customerId, transactionId, key) {
  if (![customerId, transactionId].every(x => typeof x === 'string' && /^[1-9]\d{0,17}$/.test(x)) ||
      typeof key !== 'string' || !/^[a-zA-Z0-9_-]{8,80}$/.test(key)) throw new Error('Invalid reversal');
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const original = await c.query('SELECT id,description FROM ledger_transactions WHERE id=$1 AND customer_id=$2 FOR UPDATE',[transactionId,customerId]);
    if (!original.rowCount) throw new Error('Transfer unavailable');
    let d;
    try { d=JSON.parse(original.rows[0].description); } catch { throw new Error('Transfer unavailable'); }
    if (!d || ![d.sourceId,d.destinationId,d.amountMinor].every(x => typeof x==='string' && /^[1-9]\d{0,17}$/.test(x))) throw new Error('Transfer unavailable');
    const desc=JSON.stringify({reversalOf:transactionId});
    const replay=await c.query('SELECT id,description FROM ledger_transactions WHERE customer_id=$1 AND idempotency_key=$2',[customerId,key]);
    if (replay.rowCount) {
      if(replay.rows[0].description!==desc) throw new Error('Idempotency conflict');
      await c.query('COMMIT'); return {id:replay.rows[0].id,replayed:true};
    }
    const exists=await c.query('SELECT 1 FROM transfer_reversals WHERE original_transaction_id=$1',[transactionId]);
    if(exists.rowCount) throw new Error('Already reversed');
    const entries=await c.query('SELECT wallet_id,amount_minor FROM ledger_entries WHERE transaction_id=$1 ORDER BY wallet_id',[transactionId]);
    if(entries.rows.length!==2 || !entries.rows.some(e=>String(e.wallet_id)===d.sourceId && String(e.amount_minor)===('-'+d.amountMinor)) || !entries.rows.some(e=>String(e.wallet_id)===d.destinationId && String(e.amount_minor)===d.amountMinor)) throw new Error('Transfer unavailable');
    await c.query('SELECT id FROM wallets WHERE id=ANY($1::bigint[]) ORDER BY id FOR UPDATE',[[d.sourceId,d.destinationId]]);
    const balance=await c.query('SELECT balance_minor FROM wallet_balances WHERE wallet_id=$1',[d.destinationId]);
    if(!balance.rowCount || BigInt(balance.rows[0].balance_minor)<BigInt(d.amountMinor)) throw new Error('Insufficient simulated balance');
    const t=await c.query('INSERT INTO ledger_transactions(customer_id,idempotency_key,description) VALUES($1,$2,$3) RETURNING id',[customerId,key,desc]);
    const id=t.rows[0].id;
    await c.query('INSERT INTO ledger_entries(transaction_id,wallet_id,amount_minor) VALUES($1,$2,$3),($1,$4,$5)',[id,d.sourceId,d.amountMinor,d.destinationId,(-BigInt(d.amountMinor)).toString()]);
    await c.query('INSERT INTO transfer_reversals(original_transaction_id,reversal_transaction_id) VALUES($1,$2)',[transactionId,id]);
    await c.query('COMMIT'); return {id,replayed:false};
  } catch(e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
}
module.exports={reverseTransfer};
