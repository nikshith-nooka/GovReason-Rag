# Development

Setup commands are in the [README](../README.md#run-it-locally).

## Environment variables

None are needed for the live site. For the Python reference, see [`.env.example`](../.env.example): `HOST`, `PORT`,
`CORS_ORIGINS`, `API_URL`, `LLM_PROVIDER` (`auto`/`gemini`/`openai`/`ollama`), `GEMINI_API_KEY`, `OPENAI_API_KEY`,
`OLLAMA_HOST`, `OLLAMA_MODEL`, `EMBEDDING_MODEL`, `DATA_GOV_IN_KEY`.

## Tests

```bash
cd apps/web
npm run typecheck && npm test -- --coverage       # parity, routes/sitemap, contrast, About numbers, help, API client
npm run build && npm run cf:prepare
npx playwright test                               # 9 devices + Firefox, API integration, axe, visual; no retries
PW_BROWSER=webkit npx playwright test             # one engine only (CI runs chromium, webkit, firefox jobs)
python3 scripts/ledger_contrast.py                # Ledger colour checks (from the repo root)
pytest --cov=services --cov=apps/api              # Python (from the repo root)
docker run --rm -i grafana/k6 run - < tests/load/k6-smoke.js   # live API smoke test, capped at 2,000 requests
```

CI uploads JUnit XML (Python, unit, e2e per engine) and coverage as artifacts.

## Security

- Per-page Content-Security-Policy with script hashes (no `'unsafe-inline'`), HSTS, nosniff, Referrer-Policy,
  Permissions-Policy, `frame-ancestors 'none'`.
- API input checks (types, ranges, 2,000-character question, 20 KB body); CORS only for the site itself.
- `npm audit`, `pip-audit`, Dependabot, CodeQL. Report problems privately: [SECURITY.md](../SECURITY.md).

## Offline

A service worker keeps the pages you visit. Offline, those pages and Help still work; asking, eligibility and scheme
data need the internet, and those screens say so with a Retry button. A banner shows when you are offline.

## Deploy

```bash
cd apps/web && npm run deploy     # next build, cloudflare/prepare.mjs, wrangler deploy --message "commit <sha>"
npx wrangler@4 deployments list --name nikshith-govreason
```

Free tier only: Cloudflare Workers (static assets + one Worker). No secrets are needed.

[Back to the README](../README.md)
