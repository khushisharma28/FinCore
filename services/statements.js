'use strict';
// CSV output is synthetic; prefix spreadsheet formula characters to prevent execution on opening.
function cell(value) {
  let text=value == null ? '' : String(value);
  if (/^[\s\u0000-\u001f]*[=+@-]/.test(text) && !/^-\d+$/.test(text)) text="'"+text;
  return '"'+text.replace(/"/g,'""')+'"';
}
function statementCsv(rows) {
  const lines=[['transaction_id','created_at_utc','wallet_id','currency','amount_minor'].map(cell).join(',')];
  for(const r of rows){
    const date = r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at);
    lines.push([r.transaction_id,date,r.wallet_id,r.currency,r.amount_minor].map(cell).join(','));
  }
  return lines.join('\r\n')+'\r\n';
}
async function getStatement(pool, customerId) {
  const result=await pool.query(`SELECT t.id AS transaction_id,t.created_at,e.wallet_id,w.currency,e.amount_minor
    FROM ledger_entries e JOIN ledger_transactions t ON t.id=e.transaction_id
    JOIN wallets w ON w.id=e.wallet_id WHERE w.customer_id=$1
    ORDER BY t.id DESC,e.id DESC LIMIT 1000`,[customerId]);
  return statementCsv(result.rows);
}
module.exports={cell,statementCsv,getStatement};
