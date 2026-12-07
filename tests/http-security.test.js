const {test}=require('node:test');
const assert=require('node:assert/strict');
const {app,pool}=require('../server');
test('protected API routes reject anonymous requests and disable caching',async()=>{
 const server=app.listen(0,'127.0.0.1');
 try{
 await new Promise((resolve,reject)=>{if(server.listening)resolve();else {server.once('listening',resolve);server.once('error',reject);}});
 const base='http://127.0.0.1:'+server.address().port;
 for(const [path,method] of [['wallets','GET'],['transactions','GET'],['reports/summary','GET'],['transfers','POST'],['risk/preview','POST'],['logout','POST']]){
 const r=await fetch(base+'/api/'+path,{method});
 assert.equal(r.status,401,path);
 assert.equal(r.headers.get('cache-control'),'no-store');
 assert.equal(r.headers.get('x-content-type-options'),'nosniff');
 assert.equal(r.headers.get('x-frame-options'),'DENY');
 assert.equal(r.headers.get('x-powered-by'),null);
 }
 }finally{await new Promise(resolve=>server.close(resolve));await pool.end();}
});
