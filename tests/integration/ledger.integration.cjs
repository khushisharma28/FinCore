'use strict';
// Runs only against an explicitly supplied disposable database initialized from schema.sql.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {Pool}=require('pg');
const {transfer}=require('../../services/transfer');

test('Postgres: concurrent transfers preserve balance and idempotency', {skip:!process.env.TEST_DATABASE_URL}, async()=>{
 const pool=new Pool({connectionString:process.env.TEST_DATABASE_URL});
 try {
  const check=await pool.query("SELECT current_database() AS name");
  if(!/^fincore_test_/.test(check.rows[0].name)) throw new Error('Refusing to use a database without the fincore_test_ prefix');
  await pool.query(fs.readFileSync('database/schema.sql','utf8'));
  await pool.query(fs.readFileSync('database/migrations/004_reversals.sql','utf8'));
  const customerRows=await pool.query("INSERT INTO customers(email,display_name,password_hash) VALUES ('test-treasury@example.invalid','Treasury','disabled'),('test-alice@example.invalid','Alice','disabled'),('test-bob@example.invalid','Bob','disabled') RETURNING id,email");
  const ids=Object.fromEntries(customerRows.rows.map(x=>[x.email,String(x.id)]));
  const wallets=await pool.query("INSERT INTO wallets(customer_id) SELECT id FROM customers WHERE email IN ('test-treasury@example.invalid','test-alice@example.invalid','test-bob@example.invalid') RETURNING id,customer_id");
  const wallet=Object.fromEntries(wallets.rows.map(x=>[String(x.customer_id),String(x.id)]));
  const treasury=ids['test-treasury@example.invalid'],alice=ids['test-alice@example.invalid'],bob=ids['test-bob@example.invalid'];
  const client=await pool.connect();
  try{
   await client.query('BEGIN');
   const tx=await client.query("INSERT INTO ledger_transactions(customer_id,idempotency_key,description) VALUES($1,'opening-seed-001','Synthetic opening') RETURNING id",[alice]);
   await client.query('INSERT INTO ledger_entries(transaction_id,wallet_id,amount_minor) VALUES($1,$2,-10000),($1,$3,10000)',[tx.rows[0].id,wallet[treasury],wallet[alice]]);
   await client.query('COMMIT');
  }catch(e){await client.query('ROLLBACK');throw e}finally{client.release()}
  const request={customerId:alice,sourceId:wallet[alice],destinationId:wallet[bob],amountMinor:'3000',key:'concurrent-transfer-001'};
  const responses=await Promise.all([transfer(pool,request),transfer(pool,request)]);
  assert.deepEqual(responses.map(r=>r.replayed).sort(),[false,true]);
  assert.equal(String(responses[0].id),String(responses[1].id));
  const balances=await pool.query('SELECT wallet_id,balance_minor::text FROM wallet_balances WHERE wallet_id=ANY($1::bigint[])',[Object.values(wallet)]);
  const byId=Object.fromEntries(balances.rows.map(r=>[String(r.wallet_id),r.balance_minor]));
  assert.equal(byId[wallet[alice]],'7000');assert.equal(byId[wallet[bob]],'3000');
  await assert.rejects(transfer(pool,{...request,amountMinor:'4000'}),/Idempotency conflict/);
  await assert.rejects(transfer(pool,{...request,amountMinor:'8000',key:'insufficient-001'}),/Insufficient simulated balance/);
  await assert.rejects(transfer(pool,{...request,customerId:bob,key:'unauthorized-001'}),/Transfer not permitted/);
  const {reverseTransfer}=require('../../services/reversal');
  const rev=await reverseTransfer(pool,alice,String(responses[0].id),'reversal-test-001');
  assert.equal(rev.replayed,false);
  const replay=await reverseTransfer(pool,alice,String(responses[0].id),'reversal-test-001');
  assert.equal(replay.replayed,true);
  await assert.rejects(reverseTransfer(pool,alice,String(responses[0].id),'reversal-test-002'),/Already reversed/);
  await assert.rejects(reverseTransfer(pool,bob,String(responses[0].id),'reversal-test-003'),/Transfer unavailable/);
  const after=await pool.query('SELECT wallet_id,balance_minor::text FROM wallet_balances WHERE wallet_id=ANY($1::bigint[])',[[wallet[alice],wallet[bob]]]);
  const a=Object.fromEntries(after.rows.map(r=>[String(r.wallet_id),r.balance_minor]));
  assert.equal(a[wallet[alice]],'10000');assert.equal(a[wallet[bob]],'0');
  const imbalance=await pool.query('SELECT transaction_id FROM ledger_entries GROUP BY transaction_id HAVING sum(amount_minor)<>0');
  assert.equal(imbalance.rowCount,0);
  assert.equal((await pool.query('SELECT count(*)::int AS n FROM ledger_transactions WHERE customer_id=$1 AND idempotency_key=$2',[alice,request.key])).rows[0].n,1);
 } finally { await pool.end(); }
});

test('Postgres and HTTP: customer isolation for beneficiaries and disputes', {skip:!process.env.TEST_DATABASE_URL}, async()=>{
 process.env.DATABASE_URL=process.env.TEST_DATABASE_URL;
 const {app,pool}=require('../../server');
 let server;
 try{
  const check=await pool.query('SELECT current_database() AS name');
  if(!/^fincore_test_/.test(check.rows[0].name)) throw new Error('Requires a disposable test database');
  await pool.query(fs.readFileSync('database/migrations/001_beneficiaries.sql','utf8'));
  await pool.query(fs.readFileSync('database/migrations/002_disputes.sql','utf8'));
  await pool.query(fs.readFileSync('database/migrations/003_payment_intents.sql','utf8'));
  server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s))});
  const base=`http://127.0.0.1:${server.address().port}`;
  async function call(path,method='GET',body,token,key){
   const response=await fetch(base+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(key?{'Idempotency-Key':key}:{})},...(body?{body:JSON.stringify(body)}:{})});
   const text=await response.text();return {status:response.status,body:text?JSON.parse(text):null};
  }
  const pass='integration-test-password';
  for(const [email,name] of [['http-alice@example.invalid','HTTP Alice'],['http-bob@example.invalid','HTTP Bob']]) assert.equal((await call('/api/register','POST',{email,displayName:name,password:pass})).status,201);
  const a=await call('/api/login','POST',{email:'http-alice@example.invalid',password:pass});
  const b=await call('/api/login','POST',{email:'http-bob@example.invalid',password:pass});
  assert.equal(a.status,200);assert.equal(b.status,200);
  const aw=(await call('/api/wallets','GET',null,a.body.token)).body[0];
  const bw=(await call('/api/wallets','GET',null,b.body.token)).body[0];
  assert.equal((await call('/api/beneficiaries','GET')).status,401);
  assert.equal((await call('/api/beneficiaries','POST',{walletId:String(bw.wallet_id),nickname:'Bob'},a.body.token)).status,201);
  assert.equal((await call('/api/beneficiaries','GET',null,a.body.token)).body.length,1);
  assert.equal((await call('/api/beneficiaries','GET',null,b.body.token)).body.length,0);
  const c=await pool.connect();let txid;
  try{
   await c.query('BEGIN');
   const result=await c.query("INSERT INTO ledger_transactions(customer_id,idempotency_key,description) VALUES($1,'http-seed-001','Synthetic HTTP test') RETURNING id",[aw.customer_id]);txid=String(result.rows[0].id);
   await c.query('INSERT INTO ledger_entries(transaction_id,wallet_id,amount_minor) VALUES($1,$2,100),($1,$3,-100)',[txid,aw.wallet_id,bw.wallet_id]);
   await c.query('COMMIT');
  }catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}
  assert.equal((await call('/api/disputes','POST',{transactionId:txid,reason:'Synthetic test dispute'},a.body.token)).status,201);
  assert.equal((await call('/api/disputes','GET',null,a.body.token)).body.length,1);
  assert.equal((await call('/api/disputes','GET',null,b.body.token)).body.length,0);
  assert.equal((await call('/api/disputes','POST',{transactionId:txid,reason:'Synthetic test dispute'},a.body.token)).status,409);
  const intent=()=>call('/api/payment-intents','POST',{amountMinor:'123'},a.body.token,'payment-key-001');
  const simultaneous=await Promise.all([intent(),intent()]);
  assert.deepEqual(simultaneous.map(x=>x.status).sort(),[200,201]);
  assert.equal(String(simultaneous[0].body.id),String(simultaneous[1].body.id));
  assert.equal((await call('/api/payment-intents','POST',{amountMinor:'124'},a.body.token,'payment-key-001')).status,409);
  assert.equal((await call('/api/payment-intents','GET',null,b.body.token)).body.length,0);
  assert.equal((await call('/api/assistant','POST',{message:'balance'})).status,401);
  const help=await call('/api/assistant','POST',{message:'my wallet balance'},a.body.token);
  assert.equal(help.status,200);assert.equal(help.body.mode,'deterministic-demo');
  assert.equal(help.body.wallets.length,1);assert.equal(help.body.wallets[0].walletId,String(aw.wallet_id));
  const csv=await fetch(base+'/api/statements.csv',{headers:{Authorization:'Bearer '+a.body.token}});
  assert.equal(csv.status,200);assert.match(await csv.text(),/amount_minor/);
 } finally {if(server) await new Promise(resolve=>server.close(resolve));await pool.end();}
});
