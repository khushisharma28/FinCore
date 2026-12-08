'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {validateBeneficiaryInput,addBeneficiary,listBeneficiaries,deleteBeneficiary}=require('../services/beneficiaries');
test('validates and trims input',()=>{
 assert.deepEqual(validateBeneficiaryInput({walletId:'12',nickname:'  Alice  '}),{walletId:'12',nickname:'Alice'});
 for(const input of [{walletId:12,nickname:'x'},{walletId:'0',nickname:'x'},{walletId:'1',nickname:' '},{walletId:'1',nickname:'x\ny'},{walletId:'1',nickname:'x'.repeat(81)}]) assert.throws(()=>validateBeneficiaryInput(input),/Invalid beneficiary/);
});
test('queries use authenticated customer and bound parameters',async()=>{
 let calls=[];const pool={query:async(sql,values)=>{calls.push({sql,values});return {rowCount:1,rows:[{id:'7'}]}}};
 await addBeneficiary(pool,'2',{walletId:'5',nickname:'Friend'});
 await listBeneficiaries(pool,'2');
 assert.equal(await deleteBeneficiary(pool,'2','7'),true);
 assert.deepEqual(calls.map(c=>c.values),[['2','5','Friend'],['2'],['7','2']]);
 assert.match(calls[1].sql,/b.customer_id=\$1/);
 assert.match(calls[2].sql,/customer_id=\$2/);
});
test('handles invalid and unavailable beneficiary',async()=>{
 const pool={query:async()=>({rowCount:0,rows:[]})};
 await assert.rejects(addBeneficiary(pool,'1',{walletId:'3',nickname:'x'}),/unavailable/);
 assert.equal(await deleteBeneficiary(pool,'1','3'),false);
 await assert.rejects(deleteBeneficiary(pool,'1','1 OR 1=1'),/Invalid beneficiary/);
});
