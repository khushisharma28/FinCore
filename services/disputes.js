'use strict';
function validateDispute(body){
 const {transactionId,reason}=body||{};
 if(typeof transactionId!=='string'||!/^[1-9]\d{0,17}$/.test(transactionId)||typeof reason!=='string'||reason.trim().length<10||reason.length>500||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(reason)) throw new Error('Invalid dispute');
 return {transactionId,reason:reason.trim()};
}
async function createDispute(pool,customerId,body){
 const {transactionId,reason}=validateDispute(body);
 const result=await pool.query(`INSERT INTO disputes(customer_id,transaction_id,reason)
 SELECT $1,t.id,$3 FROM ledger_transactions t
 WHERE t.id=$2 AND EXISTS(SELECT 1 FROM ledger_entries e JOIN wallets w ON w.id=e.wallet_id WHERE e.transaction_id=t.id AND w.customer_id=$1)
 ON CONFLICT (customer_id, transaction_id) DO NOTHING
 RETURNING id,transaction_id,reason,status,created_at`,[customerId,transactionId,reason]);
 if(!result.rowCount)throw new Error('Transaction unavailable or dispute already exists');
 return result.rows[0];
}
async function listDisputes(pool,customerId){
 const r=await pool.query('SELECT id,transaction_id,reason,status,created_at FROM disputes WHERE customer_id=$1 ORDER BY id DESC LIMIT 100',[customerId]);
 return r.rows;
}
module.exports={validateDispute,createDispute,listDisputes};
