# FinCore simulated calculations service

This separate FastAPI service provides fee, simple-interest, and two-amount reconciliation calculations using Python Decimal and ROUND_HALF_UP. It is a partial implementation of Assessment 05; statement processing, AI pipelines, integration with the main API, deployment, and complete assessment evidence remain outstanding. Use synthetic values only; no real money is processed.

Install dependencies with `pip install -r requirements.txt`. Set `FINCORE_CALC_SERVICE_KEY` to a randomly generated secret of at least 32 characters and run `uvicorn app:app --port 8000`. Call POST `/v1/fee`, `/v1/interest`, and `/v1/reconcile` with header `X-Service-Key`. OpenAPI is at `/docs`. The key authenticates service-to-service calls, not individual users: do not expose this service directly to untrusted clients. A calling backend must authenticate and authorize the user, protect the key, set timeouts, and validate access. Health is `/health`.

Amounts and rates must be decimal strings; amounts have at most two decimal places and rates are decimal fractions from 0 to 1. Interest is simple annual interest using a 365-day year. Rounding is to two decimal places using half-up. Example fee request: `{"amount":"1.00","rate":"0.005"}` returns `0.01`. Test with `python -m unittest discover -s tests -v` from this directory. HTTP tests require httpx and FastAPI.
