# Run locally

For the default same-origin setup, start FastAPI on port 8000 and the Next.js
app on port 3000. The frontend proxies `/api` requests to FastAPI, so the
browser does not need cross-origin access.

If the Backend dialog is set to call FastAPI directly, the backend's
`CPJUDGE_ALLOW_ORIGINS` must contain the exact frontend origin. When unset, the
development default allows `http://localhost:3000` and
`http://127.0.0.1:3000`. Those are different origins: use the one matching the
hostname shown in the browser, and use the same hostname when entering the
backend URL if you rely on cookies.

For example, if the frontend is opened at `http://localhost:3000`:

```bash
cd backend
CPJUDGE_ALLOW_ORIGINS=http://localhost:3000 uvicorn app.main:app --reload --port 8000
```

For multiple frontend origins, separate them with commas. Production must set
an explicit list of allowed frontend origins; do not use `*` with credentialed
browser requests.
