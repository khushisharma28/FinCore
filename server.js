const express = require('express');
const {Pool} = require('pg');
const app = express();
app.use(express.json({limit:'32kb'}));
const pool = new Pool({connectionString:process.env.DATABASE_URL});
app.get('/api/health', async (req,res)=>{
 try { await pool.query('SELECT 1'); res.json({status:'ok',database:'connected'}); }
 catch { res.status(503).json({status:'unavailable'}); }
});
app.get('/', (req,res)=>res.send('<!doctype html><html lang="en"><meta charset="utf-8"><title>FinCore</title><h1>FinCore</h1><p>Educational simulated wallet platform. No real funds.</p><a href="/api/health">Service health</a></html>'));
app.use((req,res)=>res.status(404).json({error:'Not found'}));
app.listen(process.env.PORT || 3000);
