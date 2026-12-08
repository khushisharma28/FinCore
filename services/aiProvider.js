'use strict';

// Optional provider adapter. Disabled unless explicitly configured. Never send
// customer records, wallet balances or credentials to this generic helper.
async function explainFeature(topic, fetchImpl = globalThis.fetch) {
  const topics = {
    transfers: 'Explain simulated wallet transfers and idempotency in simple terms.',
    statements: 'Explain how to read a simulated transaction statement in simple terms.',
    disputes: 'Explain the purpose of a simulated payment dispute in simple terms.'
  };
  if (!Object.hasOwn(topics, topic)) throw new Error('Unsupported topic');
  if (process.env.FINCORE_AI_ENABLED !== 'true' || !process.env.OPENAI_API_KEY || !process.env.FINCORE_AI_MODEL) {
    return { available: false, message: 'AI explanations are not configured.' };
  }
  try {
    const response = await fetchImpl('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: process.env.FINCORE_AI_MODEL, input: topics[topic], max_output_tokens: 250, store: false }),
      signal: AbortSignal.timeout(8000)
    });
    if (!response.ok) throw new Error('Provider unavailable');
    const result = await response.json();
    const answer = (result.output || []).flatMap(item => item.content || [])
      .filter(item => item.type === 'output_text' && typeof item.text === 'string')
      .map(item => item.text).join('\n').slice(0, 3000);
    if (!answer) throw new Error('No response');
    return { available: true, answer, simulated: true };
  } catch {
    return { available: false, message: 'AI explanations are temporarily unavailable.' };
  }
}

module.exports = { explainFeature };
