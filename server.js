const express = require('express');
const {Pool} = require('pg');
const app = express();
app.disable('x-powered-by');
app.use((req,res,next)=>{
 res.set('X-Content-Type-Options','nosniff');
 res.set('X-Frame-Options','DENY');
 res.set('Referrer-Policy','no-referrer');
 if(req.path.startsWith('/api/'))res.set('Cache-Control','no-store');
 next();
});
app.use(express.json({limit:'32kb'}));
const pool = new Pool({connectionString:process.env.DATABASE_URL});
app.get('/api/health', async (req,res)=>{
 try { await pool.query('SELECT 1'); res.json({status:'ok',database:'connected'}); }
 catch { res.status(503).json({status:'unavailable'}); }
});
app.use(express.static(require('node:path').join(__dirname,'public')));
const {hashPassword,verifyPassword}=require('./services/auth');
const crypto=require('node:crypto');
const sessions=new Map();
const sessionCleanup=setInterval(()=>{const now=Date.now();for(const [token,session] of sessions){if(session.expires<=now)sessions.delete(token);}},60000);
sessionCleanup.unref();
function auth(req,res,next){
 const token=(req.headers.authorization||'').match(/^Bearer ([a-f0-9]{64})$/)?.[1];
 const session=sessions.get(token);
 if(!session||session.expires<Date.now()){if(token)sessions.delete(token);return res.status(401).json({error:'Authentication required'});}
 req.customerId=session.id;req.token=token;next();
}
// Bounded in-memory throttling for the single-instance educational demo.
const attempts=new Map();
const throttleCleanup=setInterval(()=>{const now=Date.now();for(const [key,value] of attempts){if(value.until<=now)attempts.delete(key);}},60000);
throttleCleanup.unref();
function limitAuth(req,res,next){
 const key=req.ip;const now=Date.now();let value=attempts.get(key);
 if(!value||value.until<=now){
 if(attempts.size>=10000&&!attempts.has(key))return res.status(503).json({error:'Try again later'});
 value={count:0,until:now+60000};attempts.set(key,value);
 }
 if(++value.count>15){res.set('Retry-After',String(Math.ceil((value.until-now)/1000)));return res.status(429).json({error:'Too many requests'});}
 next();
}
app.post('/api/register',limitAuth,async(req,res)=>{
 const {email,displayName,password}=req.body||{};
 if(typeof email!=='string'||email.length>254||!/^\S+@\S+\.\S+$/.test(email)||typeof displayName!=='string'||!displayName.trim()||displayName.length>100||typeof password!=='string'||password.length<12||password.length>128)return res.status(400).json({error:'Invalid registration'});
 let c;
 try{
 const hash=await hashPassword(password);c=await pool.connect();await c.query('BEGIN');
 const r=await c.query('INSERT INTO customers(email,display_name,password_hash) VALUES($1,$2,$3) RETURNING id',[email.toLowerCase(),displayName,hash]);
 await c.query('INSERT INTO wallets(customer_id) VALUES($1)',[r.rows[0].id]);await c.query('COMMIT');res.status(201).json({id:r.rows[0].id});
 }catch(e){if(c)await c.query('ROLLBACK');res.status(e.code==='23505'?409:500).json({error:'Registration failed'});}finally{if(c)c.release();}
});
app.post('/api/login',limitAuth,async(req,res)=>{
 try{const {email,password}=req.body||{};if(typeof email!=='string'||email.length>254||typeof password!=='string'||password.length>128)return res.sendStatus(400);
 const r=await pool.query('SELECT id,password_hash FROM customers WHERE email=$1',[email.toLowerCase()]);
 if(!r.rowCount||!await verifyPassword(password,r.rows[0].password_hash))return res.status(401).json({error:'Invalid credentials'});
 const token=crypto.randomBytes(32).toString('hex');sessions.set(token,{id:String(r.rows[0].id),expires:Date.now()+3600000});res.json({token,expiresIn:3600});
 }catch{res.sendStatus(500);}
});
app.post('/api/logout',auth,(req,res)=>{sessions.delete(req.token);res.sendStatus(204);});
app.get('/api/me',auth,async(req,res)=>{
 try{const r=await pool.query('SELECT id,display_name,email FROM customers WHERE id=$1',[req.customerId]);if(!r.rowCount)return res.sendStatus(404);res.json({...r.rows[0],role:'customer',simulated:true});}catch{res.status(500).json({error:'Profile unavailable'});}
});
app.get('/api/wallets',auth,async(req,res)=>{
 try{const r=await pool.query('SELECT * FROM wallet_balances WHERE customer_id=$1',[req.customerId]);res.json(r.rows);}catch{res.sendStatus(500);}
});
app.get('/api/reports/summary',auth,async(req,res)=>{
 try{
 const result=await pool.query(`SELECT w.currency, COALESCE(SUM(e.amount_minor) FILTER (WHERE e.amount_minor>0),0)::text AS credits_minor, COALESCE(-SUM(e.amount_minor) FILTER (WHERE e.amount_minor<0),0)::text AS debits_minor, COALESCE(SUM(e.amount_minor),0)::text AS balance_minor, COUNT(DISTINCT e.transaction_id)::text AS transaction_count FROM wallets w LEFT JOIN ledger_entries e ON e.wallet_id=w.id WHERE w.customer_id=$1 GROUP BY w.currency`,[req.customerId]);
 res.json({simulated:true,summary:result.rows});
 }catch{res.status(500).json({error:'Report unavailable'});}
});
app.get('/api/transactions/:id',auth,async(req,res)=>{
 if(!/^[1-9][0-9]{0,17}$/.test(req.params.id))return res.status(400).json({error:'Invalid transaction ID'});
 try{
 const result=await pool.query('SELECT t.id,t.created_at,e.wallet_id,e.amount_minor,w.currency FROM ledger_transactions t JOIN ledger_entries e ON e.transaction_id=t.id JOIN wallets w ON w.id=e.wallet_id WHERE t.id=$1 AND w.customer_id=$2 ORDER BY e.id',[req.params.id,req.customerId]);
 if(!result.rowCount)return res.status(404).json({error:'Transaction not found'});
 res.json({simulated:true,entries:result.rows});
 }catch{res.status(500).json({error:'Receipt unavailable'});}
});
app.get('/api/reports/monthly',auth,async(req,res)=>{
 try{
 const result=await pool.query(`SELECT to_char(date_trunc('month',t.created_at AT TIME ZONE 'UTC'),'YYYY-MM') AS month,w.currency, SUM(CASE WHEN e.amount_minor>0 THEN e.amount_minor ELSE 0 END)::text AS credits_minor, SUM(CASE WHEN e.amount_minor<0 THEN -e.amount_minor ELSE 0 END)::text AS debits_minor, COUNT(DISTINCT t.id)::text AS transaction_count FROM ledger_entries e JOIN ledger_transactions t ON t.id=e.transaction_id JOIN wallets w ON w.id=e.wallet_id WHERE w.customer_id=$1 AND t.created_at>=date_trunc('month',now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC' - interval '11 months' GROUP BY 1,2 ORDER BY 1,2`,[req.customerId]);
 res.json({simulated:true,timezone:'UTC',months:result.rows});
 }catch{res.status(500).json({error:'Report unavailable'});}
});
const disputes=require('./services/disputes');
app.get('/api/disputes',auth,async(req,res)=>{
 try{res.json(await disputes.listDisputes(pool,req.customerId));}catch{res.status(500).json({error:'Disputes unavailable'});}
});
app.post('/api/disputes',auth,async(req,res)=>{
 try{res.status(201).json(await disputes.createDispute(pool,req.customerId,req.body));}
 catch(e){if(e.message==='Invalid dispute')return res.status(400).json({error:e.message});
 if(e.message==='Transaction unavailable or dispute already exists')return res.status(409).json({error:e.message});
 res.status(500).json({error:'Dispute could not be submitted'});}
});
app.get('/api/statements.csv',auth,async(req,res)=>{
 try{const csv=await require('./services/statements').getStatement(pool,req.customerId);
 res.set('Content-Type','text/csv; charset=utf-8');res.set('Content-Disposition','attachment; filename=\"fincore-simulated-statement.csv\"');res.send(csv);}
 catch{res.status(500).json({error:'Statement unavailable'});}
});
app.get('/api/transactions',auth,async(req,res)=>{
 try{const r=await pool.query('SELECT t.id,t.created_at,e.wallet_id,e.amount_minor FROM ledger_entries e JOIN ledger_transactions t ON t.id=e.transaction_id JOIN wallets w ON w.id=e.wallet_id WHERE w.customer_id=$1 ORDER BY t.id DESC LIMIT 100',[req.customerId]);res.json(r.rows);}catch{res.sendStatus(500);}
});
const beneficiaries=require('./services/beneficiaries');
app.get('/api/beneficiaries',auth,async(req,res)=>{
 try{res.json(await beneficiaries.listBeneficiaries(pool,req.customerId));}
 catch{res.status(500).json({error:'Beneficiaries unavailable'});}
});
app.post('/api/beneficiaries',auth,async(req,res)=>{
 try{res.status(201).json(await beneficiaries.addBeneficiary(pool,req.customerId,req.body));}
 catch(e){if(e.message==='Invalid beneficiary')return res.status(400).json({error:e.message});
 if(e.message==='Beneficiary unavailable or already added')return res.status(409).json({error:e.message});
 res.status(500).json({error:'Beneficiary could not be added'});}
});
app.delete('/api/beneficiaries/:id',auth,async(req,res)=>{
 try{if(!await beneficiaries.deleteBeneficiary(pool,req.customerId,req.params.id))return res.status(404).json({error:'Beneficiary not found'});res.sendStatus(204);}
 catch(e){if(e.message==='Invalid beneficiary')return res.status(400).json({error:e.message});res.status(500).json({error:'Beneficiary could not be deleted'});}
});
app.post('/api/transfers',auth,async(req,res)=>{
 try{const {sourceId,destinationId,amountMinor}=req.body||{};
 const result=await require('./services/transfer').transfer(pool,{customerId:req.customerId,sourceId,destinationId,amountMinor,key:req.get('Idempotency-Key')});
 res.status(result.replayed?200:201).json(result);
 }catch(e){const allowed=['Invalid transfer','Transfer not permitted','Idempotency conflict','Insufficient simulated balance'];res.status(allowed.includes(e.message)?400:500).json({error:allowed.includes(e.message)?e.message:'Transfer failed'});}
});
app.post('/api/transfers/:id/reversal',auth,async(req,res)=>{
 try{const result=await require('./services/reversal').reverseTransfer(pool,req.customerId,req.params.id,req.get('Idempotency-Key'));res.status(result.replayed?200:201).json(result);}
 catch(e){const errors=['Invalid reversal','Transfer unavailable','Idempotency conflict','Already reversed','Insufficient simulated balance'];res.status(errors.includes(e.message)?400:500).json({error:errors.includes(e.message)?e.message:'Reversal failed'});}
});
const paymentIntents=require('./services/paymentIntents');
app.get('/api/payment-intents',auth,async(req,res)=>{
 try{res.json(await paymentIntents.listIntents(pool,req.customerId));}catch{res.status(500).json({error:'Payment intents unavailable'});}
});
app.post('/api/payment-intents',auth,async(req,res)=>{
 try{const result=await paymentIntents.createIntent(pool,req.customerId,req.body?.amountMinor,req.get('Idempotency-Key'));res.status(result.replayed?200:201).json(result);}
 catch(e){if(e.message==='Invalid payment intent')return res.status(400).json({error:e.message});if(e.message==='Idempotency conflict')return res.status(409).json({error:e.message});res.status(500).json({error:'Payment intent unavailable'});}
});
app.post('/api/assistant',auth,async(req,res)=>{
 try{res.json(await require('./services/assistant').answer(pool,req.customerId,req.body?.message));}
 catch(e){if(e.message==='Invalid message')return res.status(400).json({error:'Invalid message'});res.status(503).json({error:'Assistant unavailable'});}
});
app.post('/api/ai/explain',auth,async(req,res)=>{
 try {
  const result=await require('./services/aiProvider').explainFeature(req.body?.topic);
  res.status(result.available ? 200 : 503).json(result);
 } catch { res.status(400).json({error:'Unsupported topic'}); }
});
app.post('/api/risk/preview',auth,(req,res)=>{
 try{
 const {amountMinor}=req.body||{};
 // Preview only: historical inputs are not accepted from clients.
 const result=require('./services/risk').assessRisk({amountMinor});
 res.json({ ...result, simulated:true, scope:'amount-only preview' });
 }catch{res.status(400).json({error:'Invalid risk input'});}
});
app.use((err,req,res,next)=>{
 if(res.headersSent)return next(err);
 if(err.type==='entity.too.large')return res.status(413).json({error:'Request too large'});
 if(err.type==='entity.parse.failed')return res.status(400).json({error:'Invalid JSON'});
 res.status(500).json({error:'Unexpected error'});
});
app.use((req,res)=>res.status(404).json({error:'Not found'}));
if(require.main===module)app.listen(process.env.PORT || 3000);
module.exports={app,pool};
