const {test}=require('node:test');
const assert=require('node:assert/strict');
const {transfer}=require('../services/transfer');
const valid={customerId:'1',sourceId:'1',destinationId:'2',amountMinor:'100',key:'demo-key-123'};
test('invalid transfers never open a database connection',async()=>{
 const pool={connect(){assert.fail('database must not be contacted')}};
 for(const change of [{amountMinor:'0'},{amountMinor:'-1'},{amountMinor:'1.5'},{amountMinor:100},{destinationId:'1'},{key:'x'},{customerId:'bad'}]){
  await assert.rejects(transfer(pool,{...valid,...change}),/Invalid transfer/);
 }
});
test('unauthorized transfer rolls back and releases connection',async()=>{
 const calls=[];let released=false;
 const client={async query(sql){calls.push(sql);return {rows:[{id:'1',customer_id:'9',currency:'INR'},{id:'2',customer_id:'2',currency:'INR'}]};},release(){released=true}};
 await assert.rejects(transfer({connect:async()=>client},valid),/Transfer not permitted/);
 assert.equal(calls.at(-1),'ROLLBACK');assert.equal(released,true);
 assert.equal(calls.some(sql=>sql.startsWith('INSERT')),false);
});
