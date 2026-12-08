# FinCore

Educational financial wallet and double-entry ledger prototype. All balances and transfers are simulated; do not use for real funds.

## Local setup
1. Install Node.js 22 and PostgreSQL.
2. Create an empty development database. Apply `database/schema.sql`, followed in order by `database/migrations/001_beneficiaries.sql`, `002_disputes.sql`, and `003_payment_intents.sql`. These migrations add tables required by the corresponding API routes. The SQL initialization scripts run automatically only when creating a fresh Docker Compose database volume.
3. Set the DATABASE_URL environment variable securely; never commit credentials.
4. Run `npm install`, `npm test`, then `npm start`.
5. Open http://localhost:3000. Check `/api/health` for database connectivity.

## API
| Method | Path | Purpose |
|---|---|---|
| GET | /api/health | Database health |
| POST | /api/register | Create demo customer and wallet |
| POST | /api/login | Obtain temporary bearer token |
| POST | /api/logout | Revoke session |
| GET | /api/wallets | Own wallet balances |
| GET | /api/transactions | Own transaction history |
| POST | /api/transfers | Simulated transfer |
| GET, POST | /api/beneficiaries | List or add a beneficiary |
| DELETE | /api/beneficiaries/:id | Remove an owned beneficiary |
| GET, POST | /api/payment-intents | List or create simulated payment intents |
| POST | /api/risk/preview | Amount-only simulated risk preview |

Authenticated endpoints require Authorization: Bearer TOKEN. Transfers require an Idempotency-Key header and string fields sourceId, destinationId and amountMinor (integer minor currency units). Registration requires email, displayName and password (12–128 characters).

## Verification
Run npm test locally or review the GitHub Actions CI workflow. The SQL schema enforces balanced entries and rejects ledger updates/deletes. End-to-end deployment, JWT authentication and production security are not verified. The current frontend is an HTML prototype, not the final Next.js application.

## Deployment
A Render configuration is included. Configure the database connection as a protected environment variable and verify the health endpoint after deployment. Do not expose database credentials or demo passwords in documentation.
