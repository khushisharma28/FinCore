# FinCore frontend (work in progress)

This Next.js frontend connects to the FinCore Express API. It uses simulated funds only.

Set `FINCORE_BACKEND_URL` to the backend origin before starting or building the frontend. For local development, run the backend on port 3000 and run the frontend with `npm run dev -- -p 3001`. API requests are proxied through the frontend origin. Do not put credentials in this URL. This frontend is not yet deployed or verified.
