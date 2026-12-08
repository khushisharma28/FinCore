'use strict';
const MAX=100000000n;
function validateIntent(amountMinor,key){
 if(typeof amountMinor!=='string'||! /^[1-9]\d{0,8}$/.test(amountMinor)||BigInt(amountMinor)>MAX||typeof key!=='string'||! /^[a-zA-Z0-9_-]{8,80}$/.test(key))throw new Error('Invalid payment intent');
}
async function createIntent(pool,customerId,amountMinor,key){
 validateIntent(amountMinor,key);
 const inserted=await pool.query(`INSERT INTO payment_intents(customer_id,amount_minor,idempotency_key)
 VALUES($1,$2,$3) ON CONFLICT(customer_id,idempotency_key) DO NOTHING
 RETURNING id,amount_minor::text,currency,status,created_at`,[customerId,amountMinor,key]);
 if(inserted.rowCount)return {...inserted.rows[0],replayed:false,simulated:true};
 const existing=await pool.query('SELECT id,amount_minor::text,currency,status,created_at FROM payment_intents WHERE customer_id=$1 AND idempotency_key=$2',[customerId,key]);
 if(!existing.rowCount)throw new Error('Payment intent unavailable');
 if(existing.rows[0].amount_minor!==amountMinor)throw new Error('Idempotency conflict');
 return {...existing.rows[0],replayed:true,simulated:true};
}
async function listIntents(pool,customerId){
 const result=await pool.query('SELECT id,amount_minor::text,currency,status,created_at FROM payment_intents WHERE customer_id=$1 ORDER BY id DESC LIMIT 100',[customerId]);
 return result.rows;
}
module.exports={validateIntent,createIntent,listIntents};
