'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {validateDispute,createDispute,listDisputes}=require('../services/disputes');
test('validates transaction and reason',()=>{
 assert.deepEqual(validateDispute({transactionId:'5',reason:'  This looks wrong  '}),{transactionId:'5',reason:'This looks wrong'});
 for(const x of [{transactionId:'0',reason:'This looks wrong'},{transactionId:5,reason:'This looks wrong'},{transactionId:'5',reason:'short'},{transactionId:'5',reason:'x'.repeat(501)}]) assert.throws(()=>validateDispute(x),/Invalid dispute/);
});
test('scopes creation and reads to the signed-in customer',async()=>{
 const calls=[];const pool={query:async(sql,args)=>{calls.push({sql,args});return {rowCount:1,rows:[{id:'1'}]}}};
 await createDispute(pool,'3',{transactionId:'7',reason:'Payment looks wrong'});await listDisputes(pool,'3');
 assert.deepEqual(calls[0].args,['3','7','Payment looks wrong']);assert.match(calls[0].sql,/w.customer_id=\$1/);
 assert.deepEqual(calls[1].args,['3']);assert.match(calls[1].sql,/WHERE customer_id=\$1/);
});
test('rejects inaccessible or duplicate transaction',async()=>{
 const pool={query:async()=>({rowCount:0,rows:[]})};
 await assert.rejects(createDispute(pool,'3',{transactionId:'7',reason:'Payment looks wrong'}),/unavailable/);
});
