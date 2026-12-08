# Beneficiaries: implementation and limits

The branch adds customer-scoped listing, creation, and removal of simulated wallet beneficiaries through authenticated API endpoints. Input validation and customer scoping have unit tests using a query stub. Apply `database/migrations/001_beneficiaries.sql` after `database/schema.sql`; fresh Compose volumes apply both automatically. Existing volumes must receive the migration separately. `node --test tests/beneficiaries.test.js` runs the unit tests.

The migration was applied on an isolated Neon development branch, and synthetic rows confirmed one owner-scoped record and zero records for another customer. This does not test HTTP routes, concurrent requests, database constraint failures, or the deployed service. The UI, transfer-to-beneficiary workflow, authorization integration tests and complete acceptance evidence remain outstanding. The migration must not be applied to a live database without verification and a rollback plan.


Verification (isolated development database): migration created the table and index; synthetic customers and wallets were inserted, a beneficiary was created, and a customer-scoped SQL query returned owner_count=1 and other_customer_count=0. The deployed production database was not modified. Automated service unit tests use a query stub and do not substitute for end-to-end authorization tests.
