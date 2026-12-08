# Local container setup (simulated data only)

Prerequisites: Docker Engine and Compose. Set three environment variables before running `docker compose up --build`:

* `FINCORE_DB_PASSWORD`: a new database password. Avoid URL-sensitive characters unless URL-encoded in the next variable.
* `FINCORE_DATABASE_URL`: `postgresql://fincore:<URL-encoded-password>@postgres:5432/fincore` with the same password.
* `FINCORE_CALC_SERVICE_KEY`: a separate random secret, at least 32 characters.

Visit http://localhost:3000; the Node service health endpoint is `/api/health`. PostgreSQL has no published host port; the web port binds localhost. The calculation service is available on the Compose network only and is not yet called by the Node application. PostgreSQL executes `database/schema.sql` only when the database volume is first initialized. A persistent volume retains data after containers are stopped; removing that volume deletes its data. Do not store secrets in source control.

This Compose configuration is for local development, not a production deployment. TLS, reverse proxy, backup and restoration, database access controls, production observability, and end-to-end verification are not provided. The containers have not yet been run in this environment; Docker is unavailable here. The optional demo seed is not loaded automatically.
