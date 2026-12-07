const {test}=require('node:test');
const assert=require('node:assert/strict');
const {hashPassword,verifyPassword}=require('../services/auth');
test('password hashes use unique salts and verify only the correct password',async()=>{
 const p='demo-password-123';
 const [a,b]=await Promise.all([hashPassword(p),hashPassword(p)]);
 assert.notEqual(a,b);assert.notEqual(a,p);
 assert.equal(await verifyPassword(p,a),true);
 assert.equal(await verifyPassword('wrong-password-123',a),false);
});
test('invalid password inputs are rejected',async()=>{
 await assert.rejects(hashPassword('short'),/Invalid password length/);
 assert.equal(await verifyPassword(null,'invalid'),false);
 assert.equal(await verifyPassword('demo-password-123','invalid'),false);
});
