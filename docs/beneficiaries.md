# Beneficiaries: implementation and limits

The branch adds customer-scoped listing, creation, and removal of simulated wallet beneficiaries through authenticated API endpoints. Input validation and customer scoping have unit tests using a query stub. Apply `database/migrations/001_beneficiaries.sql` after `database/schema.sql`; fresh Compose volumes apply both automatically. Existing volumes must receive the migration separately. `node --test tests/beneficiaries.test.js` runs the unit tests.

The migration and API have not yet been tested against PostgreSQL or the deployed service. The UI, transfer-to-beneficiary workflow, authorization integration tests and complete acceptance evidence remain outstanding. The migration must not be applied to a live database without verification and a rollback plan.
