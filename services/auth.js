const crypto=require('node:crypto');
const {promisify}=require('node:util');
const scrypt=promisify(crypto.scrypt);
async function hashPassword(password){
 if(typeof password!=='string'||password.length<12||password.length>128)throw Error('Invalid password length');
 const salt=crypto.randomBytes(16).toString('hex');
 return salt+':'+(await scrypt(password,salt,64)).toString('hex');
}
async function verifyPassword(password,stored){
 if(typeof password!=='string'||password.length>128||! /^[a-f0-9]{32}:[a-f0-9]{128}$/.test(stored))return false;
 const [salt,hash]=stored.split(':');
 return crypto.timingSafeEqual(Buffer.from(hash,'hex'),await scrypt(password,salt,64));
}
module.exports={hashPassword,verifyPassword};
