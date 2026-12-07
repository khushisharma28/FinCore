-- Read-only reconciliation for simulated funds.
SELECT t.id, count(e.id) AS entry_count, coalesce(sum(e.amount_minor),0) AS net_minor
FROM ledger_transactions t LEFT JOIN ledger_entries e ON e.transaction_id=t.id
GROUP BY t.id HAVING count(e.id)<2 OR coalesce(sum(e.amount_minor),0)<>0;
SELECT currency, sum(balance_minor) AS net_minor, count(*) AS wallet_count FROM wallet_balances GROUP BY currency;
SELECT w.currency, e.transaction_id, sum(e.amount_minor) AS net_minor FROM ledger_entries e JOIN wallets w ON w.id=e.wallet_id GROUP BY w.currency,e.transaction_id HAVING sum(e.amount_minor)<>0;
