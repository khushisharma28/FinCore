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
Run npm test locally or review the GitHub Actions CI workflow. The SQL schema enforces balanced entries and rejects ledger updates/deletes. End-to-end deployment, JWT authentication and production security are not verified. The repository includes both an HTML prototype and a Next.js frontend in `frontend/`. The frontend build runs in CI. Successful CI does not prove that all assessments or live workflows are complete.

## Deployment
A Render configuration is included. Configure the database connection as a protected environment variable and verify the health endpoint after deployment. Do not expose database credentials or demo passwords in documentation.

## Next.js frontend
Start the Node backend on port 3000, then in `frontend/` install dependencies and run `npm run dev -- -p 3001`. Set `FINCORE_BACKEND_URL` to the backend origin before building the frontend; the Next.js server proxies `/api` requests to it. The account creation screen creates a simulated customer and wallet, initially with zero balance.

## Python service
The `python-service/` directory contains a separate FastAPI service for decimal fee and interest calculations, statements, reconciliation and synthetic transaction-velocity checks. These APIs require a service key and are not a replacement for customer authorization. See its README for setup; the service is not currently deployed as part of the web app.

## AI explanations
Optional, fixed-topic explanations use a server-side API adapter. Set `FINCORE_AI_ENABLED=true`, `FINCORE_AI_MODEL`, and `OPENAI_API_KEY` in the backend environment only when an approved provider account is available. Without configuration the endpoint returns an unavailable response, while the core app remains usable. No API key should be committed. This adapter is a limited feature and does not establish completion of the agentic assessments.
