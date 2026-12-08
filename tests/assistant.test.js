'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const {answer}=require('../services/assistant');
test('limits input and rejects invalid messages',async()=>{
 const pool={query(){assert.fail('Unexpected query')}};
 for(const message of ['',null,'x'.repeat(501)]) await assert.rejects(answer(pool,'1',message),/Invalid message/);
});
test('reads scoped balance and returns source references',async()=>{
 let params;const pool={query:async(sql,values)=>{assert.match(sql,/WHERE customer_id=\$1/);params=values;return {rows:[{wallet_id:'7',currency:'INR',balance_minor:'50'}]}}};
 const out=await answer(pool,'4','Show my wallet balance');assert.deepEqual(params,['4']);assert.deepEqual(out.sources,[{type:'wallet',id:'7'}]);assert.equal(out.wallets[0].balanceMinor,'50');assert.equal(out.mode,'deterministic-demo');
});
test('non-balance requests do not run SQL or take actions',async()=>{
 const pool={query(){assert.fail('Unexpected query')}};const r=await answer(pool,'1','Send money now');assert.deepEqual(r.sources,[]);assert.match(r.answer,/summarize/);
});
