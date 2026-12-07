const MAX_AMOUNT = 100000000n;
async function transfer(pool, {customerId, sourceId, destinationId, amountMinor, key}) {
  const ids = [customerId,sourceId,destinationId];
  if (!ids.every(x=>typeof x==='string' && /^[1-9]\d{0,17}$/.test(x)) || sourceId===destinationId ||
      typeof amountMinor!=='string' || !/^[1-9]\d{0,8}$/.test(amountMinor) ||
      BigInt(amountMinor)>MAX_AMOUNT || typeof key!=='string' || !/^[a-zA-Z0-9_-]{8,80}$/.test(key)) {
    throw new Error('Invalid transfer');
  }
  const client=await pool.connect();
  try {
    await client.query('BEGIN');
    const wallets=await client.query('SELECT id,customer_id,currency FROM wallets WHERE id=ANY($1::bigint[]) ORDER BY id FOR UPDATE',[[sourceId,destinationId]]);
    const source=wallets.rows.find(w=>String(w.id)===sourceId);
    const destination=wallets.rows.find(w=>String(w.id)===destinationId);
    if(!source || !destination || String(source.customer_id)!==customerId || source.currency!==destination.currency) throw new Error('Transfer not permitted');
    const description=JSON.stringify({sourceId,destinationId,amountMinor});
    const existing=await client.query('SELECT id,description FROM ledger_transactions WHERE customer_id=$1 AND idempotency_key=$2',[customerId,key]);
    if(existing.rowCount){
      if(existing.rows[0].description!==description) throw new Error('Idempotency conflict');
      await client.query('COMMIT');
      return {id:existing.rows[0].id,replayed:true};
    }
    const balance=await client.query('SELECT balance_minor FROM wallet_balances WHERE wallet_id=$1',[sourceId]);
    if(BigInt(balance.rows[0].balance_minor)<BigInt(amountMinor)) throw new Error('Insufficient simulated balance');
    const tx=await client.query('INSERT INTO ledger_transactions(customer_id,idempotency_key,description) VALUES($1,$2,$3) RETURNING id',[customerId,key,description]);
    const id=tx.rows[0].id;
    await client.query('INSERT INTO ledger_entries(transaction_id,wallet_id,amount_minor) VALUES($1,$2,$3),($1,$4,$5)',[id,sourceId,(-BigInt(amountMinor)).toString(),destinationId,amountMinor]);
    await client.query('COMMIT');
    return {id,replayed:false};
  } catch(err) { await client.query('ROLLBACK'); throw err; }
  finally {client.release();}
}
module.exports={transfer};
