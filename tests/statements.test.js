'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {cell,statementCsv,getStatement}=require('../services/statements');
test('CSV escapes quotes, commas, and spreadsheet formulas',()=>{
 assert.equal(cell('a,"b"'),'"a,""b"""');
 assert.equal(cell('=cmd()'),'"\'=cmd()"');
 assert.equal(cell('  +cmd'),'"\'  +cmd"');
 assert.equal(cell('-100'),'"-100"');
});
test('exports headers and expected values with UTC timestamps',()=>{
 const csv=statementCsv([{transaction_id:'3',created_at:new Date('2026-01-01T00:00:00Z'),wallet_id:'4',currency:'INR',amount_minor:'-100'}]);
 assert.match(csv,/transaction_id/);assert.match(csv,/2026-01-01T00:00:00.000Z/);assert.match(csv,/"-100"/);
 assert.equal(statementCsv([]).split('\r\n').length,2);
});
test('statement restricts customer and number of entries',async()=>{
 let call;const pool={query:async(sql,values)=>{call={sql,values};return {rows:[]}}};
 await getStatement(pool,'9');assert.deepEqual(call.values,['9']);assert.match(call.sql,/w.customer_id=\$1/);assert.match(call.sql,/LIMIT 1000/);
});
