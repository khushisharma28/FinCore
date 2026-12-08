'use client';
import { FormEvent, useRef, useState } from 'react';

const API = process.env.NEXT_PUBLIC_API_URL || '';
function displayValue(key: string, value: unknown) {
  if ((key === 'balance_minor' || key === 'amount_minor') && /^-?\\d+$/.test(String(value))) {
    const amount = BigInt(String(value));
    const abs = amount < 0n ? -amount : amount;
    return `${amount < 0n ? '-' : ''}₹${abs / 100n}.${String(abs % 100n).padStart(2, '0')} (demo)`;
  }
  return String(value ?? '');
}
export default function Dashboard() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [registering, setRegistering] = useState(false);
  const [token, setToken] = useState('');
  const [wallets, setWallets] = useState<unknown>(null);
  const [message, setMessage] = useState('');
  const [section, setSection] = useState('wallets');
  const [sourceId, setSourceId] = useState('');
  const [destinationId, setDestinationId] = useState('');
  const [amountMinor, setAmountMinor] = useState('');
  const transferKey = useRef<string | null>(null);
  const [transferring, setTransferring] = useState(false);
  const [transferMessage, setTransferMessage] = useState('');
  const [question, setQuestion] = useState('');
  const [assistantReply, setAssistantReply] = useState('');
  const [aiTopic, setAiTopic] = useState('transfers');
  const [aiExplanation, setAiExplanation] = useState('');
  async function explainTopic() {
    setAiExplanation('');
    try {
      const response = await fetch(`${API}/api/ai/explain`, { method:'POST', headers:{ 'Content-Type':'application/json', Authorization:`Bearer ${token}` }, body:JSON.stringify({topic:aiTopic}) });
      const data = await response.json();
      setAiExplanation(response.ok ? data.answer : (data.message || data.error || 'AI unavailable.'));
    } catch { setAiExplanation('AI unavailable.'); }
  }
  const [beneficiaryId, setBeneficiaryId] = useState('');
  const [nickname, setNickname] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [reason, setReason] = useState('');
  const [intentAmount, setIntentAmount] = useState('');
  const intentKey = useRef<string | null>(null);
  const [creatingIntent, setCreatingIntent] = useState(false);
  async function createPaymentIntent(event: FormEvent) {
    event.preventDefault(); if (creatingIntent) return;
    setMessage(''); setCreatingIntent(true); intentKey.current ||= crypto.randomUUID();
    try {
      const response = await fetch(`${API}/api/payment-intents`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, 'Idempotency-Key': intentKey.current }, body: JSON.stringify({ amountMinor: intentAmount }) });
      if (!response.ok) { const data = await response.json().catch(() => ({})); throw new Error(data.error || 'Unable to create payment intent.'); }
      intentKey.current = null; setIntentAmount(''); await loadSection('payment-intents'); setMessage('Simulated payment intent created.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not connect.'); }
    finally { setCreatingIntent(false); }
  }
  async function downloadStatement() {
    setMessage('');
    try {
      const response = await fetch(`${API}/api/statements.csv`, { headers: { Authorization: `Bearer ${token}` } });
      if (!response.ok) throw new Error('Statement unavailable.');
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a'); link.href = url; link.download = 'fincore-statement.csv'; link.click(); URL.revokeObjectURL(url);
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not connect.'); }
  }
  async function createRecord(path: string, body: object) {
    setMessage('');
    try {
      const response = await fetch(`${API}/api/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
      if (!response.ok) { const data = await response.json().catch(() => ({})); throw new Error(data.error || 'Unable to save.'); }
      await loadSection(path);
      setMessage('Saved successfully.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not connect.'); }
  }
  async function askAssistant(event: FormEvent) {
    event.preventDefault(); setMessage(''); setAssistantReply('');
    try {
      const response = await fetch(`${API}/api/assistant`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ message: question }) });
      if (!response.ok) throw new Error('Assistant unavailable.');
      const data = await response.json();
      setAssistantReply(`${data.answer}${data.wallets ? `\n${JSON.stringify(data.wallets, null, 2)}` : ''}`);
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not connect.'); }
  }
  async function loadSection(name: string, session = token) {
    setSection(name); setMessage('');
    try {
      const response = await fetch(`${API}/api/${name}`, { headers: { Authorization: `Bearer ${session}` } });
      if (!response.ok) throw new Error(`Could not load ${name}.`);
      const data = await response.json();
      setWallets(name === 'reports/summary' ? data.summary : name === 'reports/monthly' ? data.months : data);
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not connect.'); }
  }
  async function transfer(event: FormEvent) {
    event.preventDefault();
    if (transferring) return;
    setTransferMessage(''); setTransferring(true);
    transferKey.current ||= crypto.randomUUID();
    try {
      const response = await fetch(`${API}/api/transfers`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, 'Idempotency-Key': transferKey.current }, body: JSON.stringify({ sourceId, destinationId, amountMinor }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Transfer failed.');
      setTransferMessage('Transfer successful. This is simulated money. Select Wallets or Transactions above to see your updated details.'); setAmountMinor(''); transferKey.current = null;
    } catch (error) { setTransferMessage(error instanceof Error ? error.message : 'Could not connect.'); }
    finally { setTransferring(false); }
  }
  async function logout() {
    try { await fetch(`${API}/api/logout`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } }); }
    finally { setToken(''); setWallets(null); setSection('wallets'); }
  }
  async function login(event: FormEvent) {
    event.preventDefault(); setMessage('');
    try {
      if (registering) {
        const registration = await fetch(`${API}/api/register`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password, displayName }) });
        if (!registration.ok) throw new Error(registration.status === 409 ? 'This email is already registered. Please sign in.' : 'Registration failed. Use a password of at least 12 characters.');
      }
      const response = await fetch(`${API}/api/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
      const data = await response.json();
      if (!response.ok || !data.token) throw new Error('Login failed. Check your details.');
      setToken(data.token); setPassword('');
      const result = await fetch(`${API}/api/wallets`, { headers: { Authorization: `Bearer ${data.token}` } });
      if (!result.ok) throw new Error('Could not load wallets.');
      setWallets(await result.json());
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not connect.'); }
  }
  return <main style={{ maxWidth: 920, margin: 'auto', padding: '3rem 1.5rem' }}>
    <header><strong style={{ color: '#3159ca' }}>FINCORE</strong><h1>Digital wallet dashboard</h1><p>Simulated funds only. Do not use real banking details.</p></header>
    {!token ? <form onSubmit={login} style={{ background: 'white', padding: 24, borderRadius: 16, display: 'grid', gap: 12, maxWidth: 400 }}>
      <h2>{registering ? 'Create demo account' : 'Sign in'}</h2>{registering && <label>Name<input style={{ display:'block', width:'100%', padding:8, boxSizing:'border-box' }} value={displayName} onChange={e => setDisplayName(e.target.value)} maxLength={100} required /></label>}<label>Email<input style={{ display:'block', width:'100%', padding:8, boxSizing:'border-box' }} type="email" value={email} onChange={e => setEmail(e.target.value)} required /></label>
      <label>Password<input style={{ display:'block', width:'100%', padding:8, boxSizing:'border-box' }} type="password" value={password} onChange={e => setPassword(e.target.value)} minLength={registering ? 12 : undefined} required /></label>
      <button type="submit" style={{ padding: 12, background: '#3159ca', color:'white', border:0, borderRadius:8 }}>{registering ? 'Create account' : 'Sign in'}</button>
      <button type="button" onClick={() => { setRegistering(!registering); setMessage(''); }}>{registering ? 'Already registered? Sign in' : 'Create demo account'}</button>
    </form> : <section style={{ background:'white', padding:24, borderRadius:16 }}>
      <nav aria-label="Dashboard sections" style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
        {['wallets','transactions','beneficiaries','disputes','payment-intents'].map(name => <button key={name} type="button" onClick={() => loadSection(name)}>{name.replace('-', ' ')}</button>)}
        <button type="button" onClick={() => loadSection('reports/summary')}>Summary report</button>
        <button type="button" onClick={() => loadSection('reports/monthly')}>Monthly report</button>
        <button type="button" onClick={logout}>Sign out</button>
        <button type="button" onClick={downloadStatement}>Download statement</button>
      </nav>
      <h2 style={{ textTransform: 'capitalize' }}>{section.replace('reports/', '').replace('-', ' ')}</h2>
      {Array.isArray(wallets) ? wallets.length === 0 ? <p>No records yet.</p> : <div style={{ overflowX:'auto' }}><table><thead><tr>{Object.keys(wallets[0]).map(key => <th key={key} style={{ textAlign:'left', padding:8 }}>{key.replaceAll('_', ' ')}</th>)}</tr></thead><tbody>{wallets.map((row, index) => <tr key={index}>{Object.entries(row).map(([key, value]) => <td key={key} style={{ padding:8 }}>{displayValue(key, value)}</td>)}</tr>)}</tbody></table></div> : <p>Choose a section to view your records.</p>}
      <p>All balances and transactions shown here are simulated.</p>
      <form onSubmit={transfer} style={{ display:'grid', gap:10, maxWidth:400 }}>
        <h2>Simulated transfer</h2>
        <label>Source wallet ID<input value={sourceId} onChange={e => { setSourceId(e.target.value); transferKey.current = null; }} inputMode="numeric" required /></label>
        <label>Destination wallet ID<input value={destinationId} onChange={e => { setDestinationId(e.target.value); transferKey.current = null; }} inputMode="numeric" required /></label>
        <label>Amount in paise<input value={amountMinor} onChange={e => { setAmountMinor(e.target.value); transferKey.current = null; }} inputMode="numeric" required /></label>
        <button type="submit" disabled={transferring}>{transferring ? 'Transferring…' : 'Transfer simulated funds'}</button>
        {transferMessage && <p role="status" style={{ padding:12, borderRadius:8, background:'#e9f4ff', color:'#102b50' }}>{transferMessage}</p>}
      </form>
      <form onSubmit={event => { event.preventDefault(); void createRecord('beneficiaries', { walletId: beneficiaryId, nickname }); }} style={{ display:'grid', gap:10, maxWidth:400 }}>
        <h2>Add beneficiary</h2>
        <label>Wallet ID<input value={beneficiaryId} onChange={e => setBeneficiaryId(e.target.value)} inputMode="numeric" required /></label>
        <label>Nickname<input value={nickname} onChange={e => setNickname(e.target.value)} maxLength={80} required /></label>
        <button type="submit">Add beneficiary</button>
      </form>
      <form onSubmit={event => { event.preventDefault(); void createRecord('disputes', { transactionId, reason }); }} style={{ display:'grid', gap:10, maxWidth:400 }}>
        <h2>Open dispute</h2>
        <label>Transaction ID<input value={transactionId} onChange={e => setTransactionId(e.target.value)} inputMode="numeric" required /></label>
        <label>Reason<textarea value={reason} onChange={e => setReason(e.target.value)} minLength={10} maxLength={500} required /></label>
        <button type="submit">Open dispute</button>
      </form>
      <form onSubmit={createPaymentIntent} style={{ display:'grid', gap:10, maxWidth:400 }}>
        <h2>Simulated payment</h2><label>Amount in paise<input inputMode="numeric" value={intentAmount} onChange={e => {setIntentAmount(e.target.value); intentKey.current = null;}} required /></label>
        <button type="submit" disabled={creatingIntent}>{creatingIntent ? 'Creating…' : 'Create payment intent'}</button>
      </form>
      <form onSubmit={askAssistant} style={{ display:'grid', gap:10, maxWidth:400 }}>
        <h2>Balance helper</h2><p>This simulated helper answers balance questions and does not give financial advice.</p>
        <label>Question<input value={question} maxLength={500} onChange={e => setQuestion(e.target.value)} required /></label>
        <button type="submit">Ask</button>
        {assistantReply && <pre style={{ whiteSpace:'pre-wrap' }}>{assistantReply}</pre>}
      </form>
      <section style={{ display:'grid', gap:10, maxWidth:400 }}>
        <h2>Learn about FinCore</h2><p>Optional AI-generated explanations. Do not enter personal information.</p>
        <label>Topic<select value={aiTopic} onChange={e => setAiTopic(e.target.value)}><option value="transfers">Transfers</option><option value="statements">Statements</option><option value="disputes">Disputes</option></select></label>
        <button type="button" onClick={explainTopic}>Explain topic</button>
        {aiExplanation && <p role="status">{aiExplanation}</p>}
      </section>
    </section>}
    {message && <p role="alert">{message}</p>}
  </main>;
}
