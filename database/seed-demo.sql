BEGIN;
INSERT INTO customers(email,display_name,password_hash) VALUES ('treasury@example.invalid','Simulation Treasury','disabled'),('demo@example.invalid','Demo Customer','disabled') ON CONFLICT(email) DO NOTHING;
INSERT INTO wallets(customer_id) SELECT id FROM customers WHERE email IN ('treasury@example.invalid','demo@example.invalid') ON CONFLICT DO NOTHING;
WITH t AS (
 INSERT INTO ledger_transactions(customer_id,idempotency_key,description)
 SELECT id,'demo-seed-v1','Simulated opening balance' FROM customers WHERE email='demo@example.invalid'
 ON CONFLICT DO NOTHING RETURNING id
)
INSERT INTO ledger_entries(transaction_id,wallet_id,amount_minor)
SELECT t.id,w.id,CASE WHEN c.email='demo@example.invalid' THEN 100000 ELSE -100000 END
FROM t CROSS JOIN wallets w JOIN customers c ON c.id=w.customer_id
WHERE c.email IN ('treasury@example.invalid','demo@example.invalid') AND w.currency='INR';
COMMIT;
