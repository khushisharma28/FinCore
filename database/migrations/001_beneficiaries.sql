BEGIN;
CREATE TABLE IF NOT EXISTS beneficiaries (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 customer_id bigint NOT NULL REFERENCES customers(id),
 wallet_id bigint NOT NULL REFERENCES wallets(id),
 nickname varchar(80) NOT NULL CHECK (length(btrim(nickname)) > 0),
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE (customer_id, wallet_id)
);
CREATE INDEX IF NOT EXISTS beneficiaries_customer_id_idx ON beneficiaries(customer_id, id DESC);
COMMIT;
