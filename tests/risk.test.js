const test=require('node:test');
const assert=require('node:assert/strict');
const {assessRisk}=require('../services/risk');
test('ordinary simulated payment',()=>assert.deepEqual(assessRisk({amountMinor:100}),{level:'low',reasons:[]}));
test('large payment review',()=>assert.equal(assessRisk({amountMinor:1000000}).level,'review'));
test('combined risk flags',()=>assert.equal(assessRisk({amountMinor:1000000,recentCount:5}).level,'high'));
test('invalid amount rejected',()=>assert.throws(()=>assessRisk({amountMinor:-1})));
