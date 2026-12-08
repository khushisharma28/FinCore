BEGIN;
CREATE TABLE IF NOT EXISTS disputes (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 customer_id bigint NOT NULL REFERENCES customers(id),
 transaction_id bigint NOT NULL REFERENCES ledger_transactions(id),
 reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 10 AND 500),
 status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','investigating','resolved','rejected')),
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(customer_id,transaction_id)
);
CREATE INDEX IF NOT EXISTS disputes_customer_id_idx ON disputes(customer_id,id DESC);
COMMIT;
