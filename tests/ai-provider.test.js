'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {explainFeature} = require('../services/aiProvider');
test('AI disabled safely without making provider requests', async () => {
  const old = process.env.FINCORE_AI_ENABLED;
  process.env.FINCORE_AI_ENABLED = 'false';
  try {
    const result = await explainFeature('transfers', () => { throw new Error('unexpected network call'); });
    assert.equal(result.available, false);
  } finally {
    if (old === undefined) delete process.env.FINCORE_AI_ENABLED; else process.env.FINCORE_AI_ENABLED = old;
  }
});
test('AI rejects unsupported topics', async () => {
  await assert.rejects(explainFeature('untrusted input'), /Unsupported topic/);
});

test('configured AI returns an explanation without sending account data', async () => {
 const previous = {...process.env};
 process.env.FINCORE_AI_ENABLED='true'; process.env.OPENAI_API_KEY='test-only'; process.env.FINCORE_AI_MODEL='test-model';
 try {
   let payload;
   const result = await explainFeature('statements', async (_url, options) => {
     payload=JSON.parse(options.body);
     return {ok:true,json:async()=>({output:[{content:[{type:'output_text',text:'Demo statement explanation'}]}]})};
   });
   assert.equal(result.available,true);
   assert.equal(result.answer,'Demo statement explanation');
   assert.equal(payload.store,false);
   assert.equal(payload.input,'Explain how to read a simulated transaction statement in simple terms.');
 } finally { for (const key of ['FINCORE_AI_ENABLED','OPENAI_API_KEY','FINCORE_AI_MODEL']) { if (previous[key] === undefined) delete process.env[key]; else process.env[key]=previous[key]; } }
});
test('configured AI safely handles provider failure', async () => {
 const previous = {...process.env};
 process.env.FINCORE_AI_ENABLED='true'; process.env.OPENAI_API_KEY='test-only'; process.env.FINCORE_AI_MODEL='test-model';
 try { const result=await explainFeature('disputes',async()=>{throw new Error('provider failure')}); assert.equal(result.available,false); }
 finally { for (const key of ['FINCORE_AI_ENABLED','OPENAI_API_KEY','FINCORE_AI_MODEL']) { if (previous[key] === undefined) delete process.env[key]; else process.env[key]=previous[key]; } }
});
