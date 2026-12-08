BEGIN;
CREATE TABLE transfer_reversals (
 original_transaction_id bigint PRIMARY KEY REFERENCES ledger_transactions(id),
 reversal_transaction_id bigint NOT NULL UNIQUE REFERENCES ledger_transactions(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK (original_transaction_id <> reversal_transaction_id)
);
COMMIT;
