BEGIN;
CREATE TABLE IF NOT EXISTS payment_intents (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 customer_id bigint NOT NULL REFERENCES customers(id),
 amount_minor bigint NOT NULL CHECK(amount_minor BETWEEN 1 AND 100000000),
 currency char(3) NOT NULL DEFAULT 'INR',
 status text NOT NULL DEFAULT 'created' CHECK(status IN ('created','cancelled')),
 idempotency_key varchar(80) NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(customer_id,idempotency_key)
);
CREATE INDEX IF NOT EXISTS payment_intents_customer_idx ON payment_intents(customer_id,id DESC);
COMMIT;
