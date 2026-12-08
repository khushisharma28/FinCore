# Database integration test

`ledger.integration.cjs` creates schema and synthetic data, then exercises concurrent replay, idempotency conflicts, insufficient funds, ownership checks, and a ledger balance invariant using PostgreSQL. It refuses to run unless the database name starts with `fincore_test_`; it is intended only for a newly created disposable database. Do not set TEST_DATABASE_URL to any real or shared database. To run, install npm dependencies and execute `node --test tests/integration/ledger.integration.cjs` with TEST_DATABASE_URL set. The test skips without that variable. CI provisions a fresh Postgres service for this purpose.

This test does not cover webhook replay, reversals, settlement, API endpoints, or every concurrency scenario. A green local unit test is not evidence that this integration test ran.
