# GovReason: find the right Indian welfare scheme

**Live:** https://govreason.nikshith.cv

GovReason is a final-year B.Tech (CSE, AI/ML) research project. You ask about an Indian welfare scheme and give a few
details about yourself. Keyword search finds the scheme in a catalogue of 4,986 Central and State
schemes, written rules check your details, and if a detail the rules need is missing the app asks for it instead of
guessing. Every answer shows the stored source and says which part of the system produced it.

> **Not an official eligibility decision.** Most rules in the catalogue were extracted by scripts and have not been
> checked by any government body. Always confirm on the official scheme portal.

## How an answer is made (and where each part comes from)

No language model (LLM) and no trained model is used on the live site. Each answer carries these labels in the UI.

| Part | Source | How |
|---|---|---|
| Finding schemes | **Retrieval** | BM25 keyword search over name, department, target group and the myScheme summary. A few named schemes (PMAY, PM-KISAN, PM-JAY, TS ePASS) are put first by a written pattern. |
| Reading details from your text | **Rules** | Regular expressions for age, income, land, state, category, house, income tax, eKYC. |
| Verdict | **Rules** | Each stored rule compares one detail with one threshold. Missing detail: "More information needed". |
| Summary sentence | **Rules (templates)** | Fixed sentences filled from the rule results. |
| Conflict notes | **Rules (hand-written)** | Five notes for named scheme pairs; their clause numbers were not checked against source documents. |
| `/schemes` page | **Rules in the browser** | 23 well-known schemes with simplified, hand-written criteria; separate from the API catalogue. |

The Python code can add wording from an LLM (Ollama, or a Gemini/OpenAI key) and dense retrieval with the pretrained
`BAAI/bge-small-en-v1.5` encoder. **Neither is deployed**: the live API runs rules + BM25 only, which is the
"retrieval-only" mode. Dense retrieval was measured (below) and did not beat BM25, so it was left out.

| Verdict | Meaning |
|---|---|
| `ELIGIBLE` | Meets every rule encoded for the scheme. Shown as "Meets encoded rules". Only schemes with 2+ rules and a source other than a myScheme page can get it. |
| `CONDITIONALLY_ELIGIBLE` | Meets the encoded rules, but the catalogue does not hold the full criteria. |
| `INELIGIBLE` | Fails a mandatory rule; the rule is shown. |
| `INSUFFICIENT_INFORMATION` | A required detail is missing, or nothing matched. |

## Measured results

`eval/questions.json` holds 44 questions. Each was written from one scheme record drawn at random (seed
`20261220`) in a citizen's words, by the AI coding assistant used for the December 2026 audit, on 20 December 2026,
and committed before any retriever was scored (commit `7efc632`). They have not yet been reviewed by the owner.
`eval/score.py` writes `eval/metrics.json`; `/about` shows the same numbers (a test checks this README and the page
against the file). A question is found at k if its record is in the top k (one gold record, so recall@k = hit@k).

| id | Retriever | Hit@1 | Recall@4 | Hit@10 | MRR@10 |
|---|---|---|---|---|---|
| keyword | Keyword overlap: counts query words found in a record (baseline) | 68.2% | 84.1% | 90.9% | 0.748 |
| bm25 | BM25 alone (shipped until 21 Dec 2026) | 65.9% | 88.6% | 95.5% | 0.753 |
| bm25_state | BM25, then schemes of another state dropped when the state is known, **shipped** | 75.0% | 90.9% | 97.7% | 0.829 |
| dense | BGE-small pretrained encoder alone (not shipped) | 63.6% | 79.5% | 86.4% | 0.721 |
| hybrid | BM25 + BGE-small, reciprocal rank fusion (not shipped) | 68.2% | 86.4% | 90.9% | 0.760 |

`bm25_state`: the state is the citizen's state, else a state named anywhere in the question. Before it, a
"Karnataka widows pension" question got a Chandigarh scheme first. Most of the 44 questions name the state of the
record they were written from, so this set favours the filter; the questions are still not reviewed by the owner.

Full answers from the shipped pipeline (BM25 + state filter + rules), 44 questions. Before the state filter
(commit `ce482c8`) in brackets:

| Measure | Value | How it is judged |
|---|---|---|
| Asked-about scheme is the first result | 75.0% (65.9%) | as above |
| Asked-about scheme is among the answer's schemes | 90.9% (88.6%) | as above |
| Citation correct (186 citations) | 91.9% (93.5%) | Stored on a scheme the answer is about, links to that scheme's own source URL, quotes that scheme's stored text exactly (script check). The failures are records whose citation is the National Portal home page. Says the citation is not invented, not that it supports the verdict. |
| Faithful summaries | 100.0% | Every scheme name in the summary was evaluated and every number appears in the question or those records (script check, **no LLM judge, no human rating**). Summaries are templates, so this mainly guards against template bugs. |

What this does **not** measure: whether verdicts are right. The 100 older scenarios in
`data/evaluation/benchmark_scenarios.json` were written together with the rules, and the figures in `docs/paper/`
(for example 92.8% accuracy) were written as fixed values by `scripts/run_rigorous_evaluation_real.py`, not measured.
They are not shown on the site.

## Architecture

- `apps/web`: Next.js 16 (static export), Tailwind, the Ledger theme (IBM Plex, light/dark/auto).
- `apps/web/cloudflare`: the Cloudflare Worker `nikshith-govreason`. It serves the static pages and answers `/api/*`
  with `api.js`, a JavaScript port of the Python API. The catalogue is bundled with the Worker and parsed once when
  an instance starts. `tests/parity.test.ts` runs the port and the Python pipeline (`eval/parity.json`, written by
  `eval/parity_dump.py`) on 64 fixed inputs and fails if any answer differs.
- `apps/api`, `services`, `packages`: the Python reference (FastAPI). Used for the evaluation and tests; not deployed.
  Free Docker hosting was tried: Hugging Face now needs a paid plan for Docker Spaces, so the API was ported instead.
- Nothing is stored about you. There are no accounts. The browser keeps only your theme choice (`/your-data` deletes it).

API (same origin, no CORS for other sites): `GET /api/health`, `POST /api/chat` (`query` up to 2,000 characters,
optional `citizen_context`), `POST /api/eligibility/check`, `GET /api/policies` (schemes with 2+ versions),
`GET /api/policies/{id}`, `GET /api/policies/{id}/versions`, `POST /api/policy/compare` (up to 10 ids),
`GET /api/evidence/{citation_id}?live=true`. Inputs are type- and size-checked; bad input gets 400/413/422.

## Run it locally

Node 22+ and Python 3.11.

```bash
cd apps/web
npm ci
npm run preview          # builds, then runs the real Worker (pages + API) at http://127.0.0.1:8787
# or, for live reload: `npm run preview` in one terminal and `npm run dev` in another (http://localhost:3000)
```

Python reference API and evaluation:

```bash
python3.11 -m venv .venv && source .venv/bin/activate
pip install -r apps/api/requirements.txt
pytest                                          # Python tests
python eval/score.py                            # writes eval/metrics.json (add sentence-transformers for the encoder rows)
python eval/parity_dump.py                      # after changing the Python pipeline, then update cloudflare/api.js
CORS_ORIGINS=http://localhost:3000 python apps/api/main.py   # FastAPI on http://127.0.0.1:8080
```

## Tests

```bash
cd apps/web
npm run typecheck && npm test                     # parity, routes/sitemap sync, contrast, About numbers
npm run build && npm run cf:prepare && npx playwright test   # e2e on the real Worker, desktop + Pixel 7, no retries
python3 scripts/ledger_contrast.py                # Ledger colour checks (from the repo root)
```

## Deploy

```bash
cd apps/web && npm run deploy     # next build, cloudflare/prepare.mjs, wrangler deploy --message "commit <sha>"
npx wrangler@4 deployments list --name nikshith-govreason
```

Free tier only: Cloudflare Workers (static assets + one Worker). No secrets are needed.

## Data and limits

- Catalogue: `data/processed/schemes.json`, built by the scripts in `scripts/`, mostly from myScheme summaries. Most
  schemes have one rule chosen by keywords; 4,868 versions carry the
  placeholder date 2023-01-01; 134 records cite the National Portal home page.
- Detail reading is pattern based: "I am a farmer" does not set the farming rule, so the app asks again.
- English only. Some rules on well-known schemes miss conditions (PM SVANidhi does not check that the person is a
  street vendor; PM-KISAN checks income tax but not the other excluded groups).
- The scripts in `scripts/` overwrite files in `data/` and `docs/paper/`. Run them on a copy.
- `docs/AUDIT.md` lists what changed in December 2026 and what is still not verified.

## License

The repository has no `LICENSE` file yet.
