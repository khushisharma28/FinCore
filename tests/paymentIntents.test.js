'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const {createIntent,listIntents}=require('../services/paymentIntents');
test('rejects invalid amounts and idempotency keys before database access',async()=>{
 const pool={query(){assert.fail('Unexpected database access')}};
 for(const [amount,key] of [['0','abcdefgh'],['1.2','abcdefgh'],['100000001','abcdefgh'],[100,'abcdefgh'],['1','bad']])await assert.rejects(createIntent(pool,'1',amount,key),/Invalid payment intent/);
});
test('creates intent with customer scoped inputs',async()=>{
 const pool={query:async(sql,params)=>{assert.deepEqual(params,['4','100','abcdefgh']);return {rowCount:1,rows:[{id:'8',amount_minor:'100'}]}}};
 const result=await createIntent(pool,'4','100','abcdefgh');assert.equal(result.replayed,false);assert.equal(result.simulated,true);
});
test('replays matching key, rejects conflicting amount',async()=>{
 const pool={query:async(sql)=>sql.startsWith('INSERT')?{rowCount:0,rows:[]}:{rowCount:1,rows:[{id:'8',amount_minor:'100'}]}};
 assert.equal((await createIntent(pool,'4','100','abcdefgh')).replayed,true);
 await assert.rejects(createIntent(pool,'4','200','abcdefgh'),/Idempotency conflict/);
});
test('lists only authenticated customer intents',async()=>{
 const pool={query:async(sql,params)=>{assert.match(sql,/WHERE customer_id=\$1/);assert.deepEqual(params,['4']);return {rows:[]}}};
 assert.deepEqual(await listIntents(pool,'4'),[]);
});
