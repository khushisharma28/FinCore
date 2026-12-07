const {test}=require('node:test');
const assert=require('node:assert/strict');
const {hashPassword,verifyPassword}=require('../services/auth');
test('salted password verification',async()=>{
 const a=await hashPassword('demo-password-123');
 const b=await hashPassword('demo-password-123');
 assert.notEqual(a,b);
 assert.equal(await verifyPassword('demo-password-123',a),true);
 assert.equal(await verifyPassword('wrong-password',a),false);
});
test('reject short password',async()=>assert.rejects(hashPassword('short')));
