const {test}=require('node:test');
const assert=require('node:assert/strict');
const {transfer}=require('../services/transfer');
const valid={customerId:'1',sourceId:'2',destinationId:'3',amountMinor:'100',key:'demo-key-123'};
for(const [name,patch] of Object.entries({
 'zero amount':{amountMinor:'0'},
 'negative amount':{amountMinor:'-1'},
 'fractional minor units':{amountMinor:'1.5'},
 'excessive amount':{amountMinor:'100000001'},
 'same wallet':{destinationId:'2'},
 'invalid identifier':{sourceId:'abc'},
 'missing idempotency key':{key:''}
})){
 test(name,async()=>{
  const pool={connect:()=>{assert.fail('Invalid input reached database')}};
  await assert.rejects(transfer(pool,{...valid,...patch}),/Invalid transfer/);
 });
}
