-- Read-only reports for educational simulated wallets; amounts in minor units.
CREATE OR REPLACE VIEW daily_ledger_activity AS
SELECT (t.created_at AT TIME ZONE 'UTC')::date AS activity_date,w.currency,count(DISTINCT t.id) AS transaction_count,sum(CASE WHEN e.amount_minor>0 THEN e.amount_minor ELSE 0 END) AS credited_minor,sum(CASE WHEN e.amount_minor<0 THEN -e.amount_minor ELSE 0 END) AS debited_minor
FROM ledger_transactions t JOIN ledger_entries e ON e.transaction_id=t.id JOIN wallets w ON w.id=e.wallet_id GROUP BY 1,2;
CREATE OR REPLACE VIEW ledger_integrity_report AS
SELECT t.id AS transaction_id,w.currency,count(*) AS entry_count,sum(e.amount_minor) AS net_minor FROM ledger_transactions t JOIN ledger_entries e ON e.transaction_id=t.id JOIN wallets w ON w.id=e.wallet_id GROUP BY 1,2;
