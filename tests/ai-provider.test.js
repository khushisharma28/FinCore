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
