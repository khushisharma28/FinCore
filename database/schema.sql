BEGIN;
CREATE TABLE customers (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 email text UNIQUE NOT NULL,
 display_name text NOT NULL,
 password_hash text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE wallets (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 customer_id bigint NOT NULL REFERENCES customers(id),
 currency char(3) NOT NULL DEFAULT 'INR',
 UNIQUE(customer_id,currency)
);
CREATE TABLE ledger_transactions (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 customer_id bigint NOT NULL REFERENCES customers(id),
 idempotency_key text NOT NULL,
 description text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(customer_id,idempotency_key)
);
CREATE TABLE ledger_entries (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 transaction_id bigint NOT NULL REFERENCES ledger_transactions(id),
 wallet_id bigint NOT NULL REFERENCES wallets(id),
 amount_minor bigint NOT NULL CHECK(amount_minor <> 0)
);
CREATE INDEX ledger_entries_wallet_idx ON ledger_entries(wallet_id);
CREATE INDEX ledger_entries_transaction_idx ON ledger_entries(transaction_id);
CREATE VIEW wallet_balances AS
 SELECT w.id AS wallet_id,w.customer_id,w.currency,COALESCE(SUM(e.amount_minor),0) AS balance_minor
 FROM wallets w LEFT JOIN ledger_entries e ON e.wallet_id=w.id GROUP BY w.id,w.customer_id,w.currency;
CREATE FUNCTION verify_balanced_transaction() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE tid bigint;
BEGIN
 IF TG_TABLE_NAME = 'ledger_transactions' THEN tid := NEW.id;
 ELSE tid := NEW.transaction_id; END IF;
 IF (SELECT count(*) FROM ledger_entries WHERE transaction_id=tid)<2
 OR EXISTS(SELECT 1 FROM ledger_entries e JOIN wallets w ON w.id=e.wallet_id WHERE e.transaction_id=tid GROUP BY w.currency HAVING sum(e.amount_minor)<>0)
 THEN RAISE EXCEPTION 'Unbalanced ledger transaction'; END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER transaction_balance AFTER INSERT ON ledger_transactions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION verify_balanced_transaction();
CREATE CONSTRAINT TRIGGER entry_balance AFTER INSERT ON ledger_entries DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION verify_balanced_transaction();
CREATE FUNCTION reject_ledger_mutation() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Ledger is append-only'; END $$;
CREATE TRIGGER immutable_entries BEFORE UPDATE OR DELETE ON ledger_entries FOR EACH ROW EXECUTE FUNCTION reject_ledger_mutation();
CREATE TRIGGER immutable_transactions BEFORE UPDATE OR DELETE ON ledger_transactions FOR EACH ROW EXECUTE FUNCTION reject_ledger_mutation();
COMMIT;
