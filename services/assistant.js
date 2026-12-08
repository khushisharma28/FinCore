'use strict';
// Deterministic local fixture. It does not call a model, take actions, or make financial recommendations.
function validateMessage(input){
 if(typeof input!=='string'||!input.trim()||input.length>500)throw new Error('Invalid message');
 return input.trim();
}
async function answer(pool,customerId,message){
 const query=validateMessage(message).toLowerCase();
 if(!/\b(balance|wallet|balances)\b/.test(query))return {answer:'I can summarize your simulated wallet balances. Ask about your balance to continue.',sources:[],mode:'deterministic-demo',simulated:true};
 const result=await pool.query('SELECT wallet_id,currency,balance_minor::text FROM wallet_balances WHERE customer_id=$1 ORDER BY wallet_id LIMIT 10',[customerId]);
 if(!result.rows.length)return {answer:'No simulated wallets found for your account.',sources:[],mode:'deterministic-demo',simulated:true};
 const rows=result.rows.map(row=>({walletId:String(row.wallet_id),currency:String(row.currency).trim(),balanceMinor:String(row.balance_minor)}));
 return {answer:'Your simulated wallet balances are listed below in minor units (for INR, paise).',wallets:rows,sources:rows.map(r=>({type:'wallet',id:r.walletId})),mode:'deterministic-demo',simulated:true};
}
module.exports={answer,validateMessage};
