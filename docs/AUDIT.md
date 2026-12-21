# GovReason audit, 20 December 2026

Scope: the December 2026 finish (AI path, hosting, routing, accounts, Ledger theme, security, deploy/CI, free-only).
Baseline: `main` at `4a5839e`. There was no hosted version before this audit.

## Claims vs evidence (before)

| Claim (README, `/evaluation`, paper) | Evidence | Verdict |
|---|---|---|
| 92.8% accuracy, 1.4% hallucination rate (`/evaluation`, `docs/paper/`) | Written as constants by `scripts/run_rigorous_evaluation_real.py`; the API labelled them `STATIC_NOT_MEASURED_HERE` | **Not measured.** The page showing them was removed; the paper is unchanged and flagged in the README |
| Comparison charts against published papers (`/evaluation`, `public/figures/`) | Images produced by scripts from fixed numbers | Removed from the site |
| "Grounding: Official Gazettes" (footer), citations titled "Government Gazette & Scheme Guidelines" | Most citations are myScheme summary pages; 134 cite the National Portal home page | False. Footer removed; citation titles now say what they are (Python and Worker) |
| Language menu (EN/हिन्दी/తెలుగు), notification bell, "IN Guest" avatar | No translations; bell and avatar did nothing | Fake features, removed |
| Admin page | Showed API health; no auth (none needed) | Removed (`/admin` is a 404) |
| `POST /api/ingestion/url` (501), `POST /api/evaluation/run` | Not implemented / runs ~100 pipelines per call | Removed |
| Optional LLM wording, optional BGE dense retrieval | Real code paths | Kept in Python; **not deployed** (see below) |
| 42 Python tests | `pytest`: 42 passed | True |
| Secrets | `git log --all -p` scanned for Google/OpenAI/HF/GitHub/AWS key patterns and private keys | None found |

## AI path (UI → code → output)

| Screen | Code | What produces the answer | Label shown |
|---|---|---|---|
| Ask (`/assistant`) | `chatWithAssistant` → `POST /api/chat` → `cloudflare/api.js` `run()` (port of `services/reasoning/pipeline.py`) | 1) regex detail extraction 2) BM25 top 4 + written patterns for 5 named schemes 3) rules per scheme (+ domicile rule from jurisdiction) 4) decision engine 5) template summary | "Retrieval: BM25 keyword search · Verdict: written rules · Wording: fixed templates (no LLM)" on every answer |
| Eligibility (`/eligibility`) | `POST /api/eligibility/check` → `eligibility()` | Rules over all 4,986 schemes, best-encoded first, top 8 | "Verdict: written rules · Wording: fixed templates (no LLM)" |
| Popular schemes (`/schemes`) | `src/app/schemes/page.tsx` | 23 hand-written schemes with simplified criteria, checked in the browser | Page text says hand-made and simplified; `/about` lists it |
| Conflict notes | `conflicts()` / `conflict_resolver.py` | 5 hand-written notes; clause numbers (e.g. "Rule 7.3") not verified | Listed on `/about` as hand-written, unverified |

No LLM and no trained model runs in production. Generation is template-only ("retrieval-only mode", documented in the README).
The pretrained BGE-small encoder was evaluated but not shipped (it did not beat BM25, below).

## RAG evaluation (I-1)

- Question set: `eval/questions.json`, 44 questions. Written by the AI coding assistant doing this audit, on 20 Dec 2026,
  from 44 records drawn with `random.seed(20261220)`; committed in `7efc632` **before** any scoring. Not yet reviewed by the owner.
- Scorer: `eval/score.py` → `eval/metrics.json`. `/about` and the README read from it (`tests/about.test.ts`).

| Retriever | Hit@1 | Recall@4 | Hit@10 | MRR@10 |
|---|---|---|---|---|
| keyword | 68.2% | 84.1% | 90.9% | 0.748 |
| bm25 | 65.9% | 88.6% | 95.5% | 0.753 |
| dense | 63.6% | 79.5% | 86.4% | 0.721 |
| hybrid | 68.2% | 86.4% | 90.9% | 0.760 |

`keyword` = count of query words found in the record (baseline). `bm25` = shipped. `dense` = BGE-small alone. `hybrid` = BM25 + BGE-small RRF.
Reading: BM25 beats the keyword baseline on recall@4 (88.6% vs 84.1%) and hit@10, but not on hit@1
(65.9% vs 68.2%). The encoder does not help on this set. With 44 questions, one question is 2.3 points:
these differences are small.

Shipped pipeline: asked-about scheme first 65.9%, among the answer's schemes 88.6%;
citation correct 93.5% of 186 (script check: stored on an answered scheme, its own URL, exact stored text;
failures are the National Portal home page citations); faithful summaries 100.0% (script check that every scheme
name and number in the summary comes from the question or the evaluated records; **no LLM judge, no human rating**; the summaries are
templates, so this is close to true by construction). None of this measures whether verdicts are right.

## Hosting (I-2 deploy target)

- Free Python hosting was tried first: Hugging Face answered `402 Payment Required` ("hosting Gradio and Docker Spaces on free
  cpu-basic requires a PRO subscription"). Render needs a login this session does not have.
- So the API was **ported into the Worker**: `apps/web/cloudflare/api.js` (JavaScript, same rules and BM25). Python stays as the
  reference. `tests/parity.test.ts` runs both on 64 fixed inputs (44 eval questions, 12 more questions, 4 with a profile,
  4 eligibility profiles) and compares schemes, verdicts, conditions, missing details, summaries, citations and trace numbers: all equal.
  Differences handled: Python prints `2.0` where JS prints `2` (compared without `.0`); Python `round()` is half-to-even (ported);
  Python's state-name alternation order depends on string hashing, the port uses longest-first.
- Cold start: no sleeping server. `wrangler deploy` reported **Worker startup time 255 ms** (parsing the 10.6 MB catalogue once per
  instance). Measured live API calls after deploy: see "Live evidence".
- CORS: only `https://govreason.nikshith.cv` gets `Access-Control-Allow-Origin`; cross-site preflight and cross-site POST get 403.

## Routes (I-2)

Before: Next.js server with every page at its own URL, but no hosting, no 404 status checks, no sitemap, one title for all pages.
Now: Next 16 static export; `src/lib/pages.ts` (path, title, description) = `cloudflare/routes.js` = `public/sitemap.xml`
(`tests/routes.test.ts`). The Worker returns the not-found page with **404** for unknown paths (`/admin`, `/login`, `/evaluation`,
`/no-such-page`) and a plain 404 for `/api/x` and missing files. Per-page `<title>` and meta description; `robots.txt` with `Sitemap:`.

## Accounts (I-3)

There were never accounts or stored passwords. The browser stored only the (fake) language choice. Guest-only; `/your-data` lists
what is kept (the theme choice, and the old language key if present) and deletes it after a confirm (`role=status` result).
Nothing needs cross-device sync, so no D1.

## UI (I-4)

Ledger: IBM Plex Sans (self-hosted via Fontsource), Plex Mono for numbers (`.num`), light/dark/auto toggle with no flash, accent
`#3A4AA8` / `#7F8BD3`, square-ish corners (pills squared, full rounding only for dots and avatars). Every hard-coded colour was
mapped onto the Ledger scales. `scripts/ledger_contrast.py` passes; `tests/contrast.test.ts` checks the pairs used, both modes.
Errors use `ErrorText` (icon + words, `role=alert`): Ask, Eligibility, Versions, Compare, Sources, Catalogue, link checks.
Screens reviewed desktop + Pixel 7, light + dark: `~/code/nikshith/_audit/screenshots/govreason-ledger/` and `live/`.
Fixed during review: unstyled 404 body (asset server redirected `/404.html`), a dead link to `/evaluation` on the Catalogue page,
low-contrast user avatar, invented labels ("Deterministic AST v2.0", "Civic AI Assistant", "Source Cited").

## Security (I-5)

- No secrets in code, history or bundle; the site needs none.
- API input: type, range and size checks in the Worker (422/400/413), 2,000-character question limit, 20 KB body limit,
  `min_versions` 2-20 (the 13 MB full catalogue is no longer served). Same limits in FastAPI where it had them.
- `npm audit`: 0 vulnerabilities (Next 14 had 1 critical; upgraded to Next 16.5.3 / React 19). `pip-audit -r apps/api/requirements.txt`: no known vulnerabilities.
- Headers: CSP (`script-src 'self' 'unsafe-inline'`, needed by Next's inline page data), HSTS, nosniff, `frame-ancestors 'none'`.

## Deploy and CI (I-6)

`npm run deploy` (in `apps/web`) stamps `--message "commit <sha>"`. CI (`.github/workflows/ci.yml`): Python tests + pip-audit +
contrast; typecheck + npm audit + unit tests + build; Playwright 1.66.0 e2e on the real Worker (`wrangler dev`), desktop + Pixel 7,
`retries: 0`. Dependabot (npm, pip, actions) targets `main`.

## Limits and not done

- Verdict quality is not measured. Most schemes have one keyword-chosen rule; "I am a farmer" does not set the farming rule.
- The eval questions were written by the assistant, not by users or the owner; the owner should review them.
- `docs/paper/` still contains the unmeasured figures; it was not edited (the student's paper).
- `apps/web/public/parliament.jpg`: origin and licence unknown.
- Hand-written conflict notes cite clause numbers that were not checked.
- Dependabot opened major-version PRs (Tailwind 4, TypeScript 7, @types/node 26) right after the config landed; they need manual migration and were not merged.

## Live evidence (20 December 2026)

- Status codes on https://govreason.nikshith.cv: 200 for `/`, `/assistant`, `/eligibility`, `/schemes`, `/timeline`, `/compare`,
  `/evidence`, `/dashboard`, `/about`, `/your-data`, `/sitemap.xml`, `/robots.txt`, `/api/health`; 404 for `/admin`, `/login`,
  `/evaluation`, `/no-such-page`, `/api/x`, `/missing.js`.
- Cold start: first `/api/health` right after a deploy took 0.36 s end to end (new Worker instance; wrangler reported a
  startup time of 193-255 ms); the next calls took about 0.03 s, and `/api/chat` about 0.04-0.05 s.
- Live JS chunks and CSS have the same SHA-256 as the local `out/` build. Fonts (IBM Plex Sans Variable, IBM Plex Mono) load
  with status 200; body background `rgb(247, 247, 245)` light and `rgb(17, 19, 23)` dark. The only console error across all
  screens is the 404 document itself on the not-found page.
- `npx wrangler@4 deployments list --name nikshith-govreason` message = `commit <HEAD>` (checked at report time).

## State filter in ranking (21 December 2026)

Bug: ranking ignored the user's state. "Karnataka widows pension" returned "Pension To Widows And Destitute Women-Chandigarh" first.
Fix (Python `pipeline._retrieve`, Worker `retrieve`): when the state is known (citizen's state, else the first state named in
the question), BM25's top 50 is filtered to that state's schemes plus all-India and multi-state ones, then the top 4 are kept.
Re-run of `eval/score.py` (same 44 questions, still not reviewed by the owner):

| | Before (`ce482c8`, bm25) | After (bm25_state) |
|---|---|---|
| Retrieval hit@1 | 65.9% | 75.0% |
| Retrieval recall@4 | 88.6% | 90.9% |
| Retrieval MRR@10 | 0.753 | 0.829 |
| Pipeline citation correct (186) | 93.5% | 91.9% |

Most questions name the state of their gold record, so this set favours the filter. Citation correctness fell 1.6 points
because more answers now include schemes whose only citation is the National Portal home page.
