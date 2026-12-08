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
  const imbalance=await pool.query('SELECT transaction_id FROM ledger_entries GROUP BY transaction_id HAVING sum(amount_minor)<>0');
  assert.equal(imbalance.rowCount,0);
  assert.equal((await pool.query('SELECT count(*)::int AS n FROM ledger_transactions WHERE customer_id=$1 AND idempotency_key=$2',[alice,request.key])).rows[0].n,1);
 } finally { await pool.end(); }
});
