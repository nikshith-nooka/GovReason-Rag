<p align="center"><img src="docs/banner.svg" alt="GovReason: find an Indian welfare scheme, written rules check your details" width="100%"></p>

# GovReason: find the right Indian welfare scheme

[![CI](https://github.com/nikshith-nooka/GovReason-Rag/actions/workflows/ci.yml/badge.svg)](https://github.com/nikshith-nooka/GovReason-Rag/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-3a4aa8.svg)](LICENSE)
[![Live](https://img.shields.io/website?url=https%3A%2F%2Fgovreason.nikshith.cv&label=live)](https://govreason.nikshith.cv)

**Ask about an Indian welfare scheme; keyword search finds it and written rules check your details, with the source shown.**

**Live:** https://govreason.nikshith.cv

| Desktop, light | Desktop, dark | Mobile, light | Mobile, dark |
|---|---|---|---|
| ![Ask screen, desktop, light](docs/screenshots/desktop-light.png) | ![Ask screen, desktop, dark](docs/screenshots/desktop-dark.png) | ![Ask screen, mobile, light](docs/screenshots/mobile-light.png) | ![Ask screen, mobile, dark](docs/screenshots/mobile-dark.png) |

## What it does

- Finds schemes for a question in a catalogue of 4,986 Central and State schemes (BM25 keyword search; schemes of
  other states are left out when your state is known).
- Checks the details you give against the rules stored for each scheme and says which rule passed, failed or needs a
  detail you have not given.
- Shows the stored source for every answer and labels which part (retrieval, rules, templates) produced it.

| Feature | Where | Notes |
|---|---|---|
| Ask a question | `/assistant` | Answer with verdict, rules checked, missing details, documents, sources; type in English, Hindi or Telugu, or speak in English |
| Life events | `/life-events` | Say what happened ("I lost my job"); our classifier guesses the event in the browser, rules pick the schemes and check your details; one document checklist and a can-these-be-combined table |
| What if | `/what-if` | Change one detail (income, age, state...) and see which schemes open or close |
| When the answer is no | Ask, Life events | The failed rule in plain words, a grievance and an RTI draft from fixed templates, links to CPGRAMS and RTI Online (checked by fetching them) |
| Hindi and Telugu | Header menu | Life events, What if and Ask in Hindi or Telugu; machine-written translation, marked not reviewed |
| Eligibility check | `/eligibility` | Three steps; up to 8 schemes whose rules your answers meet |
| Popular schemes | `/schemes` | 23 hand-written schemes, checked in the browser |
| Versions, Compare, Sources | `/timeline`, `/compare`, `/evidence` | Recorded versions (mostly placeholder dates), side by side, citation link checks |
| Help | Header button | Questions about this site, answered offline from its own text |
| Your data | `/your-data` | Shows, exports (JSON) and deletes what the browser keeps |
| Offline | Everywhere | Pages work offline after a visit; asking needs the internet (Retry button) |

GovReason is a final-year B.Tech (CSE, AI/ML) research project. You ask about an Indian welfare scheme and give a few
details about yourself. Keyword search finds the scheme in a catalogue of 4,986 Central and State
schemes, written rules check your details, and if a detail the rules need is missing the app asks for it instead of
guessing. Every answer shows the stored source and says which part of the system produced it.

> **Not an official eligibility decision.** Most rules in the catalogue were extracted by scripts and have not been
> checked by any government body. Always confirm on the official scheme portal.

## How an answer is made (and where each part comes from)

No language model (LLM) is used on the live site. One small model we trained (the life-event classifier) and one
pretrained speech model (Whisper tiny, only when you tap Speak) run in your browser. Each answer carries these labels in the UI.

| Part | Source | How |
|---|---|---|
| Finding schemes | **Retrieval** | BM25 keyword search over name, department, target group and the myScheme summary. A few named schemes (PMAY, PM-KISAN, PM-JAY, TS ePASS) are put first by a written pattern. |
| Reading details from your text | **Rules** | Regular expressions for age, income, land, state, category, house, income tax, eKYC. |
| Verdict | **Rules** | Each stored rule compares one detail with one threshold. Missing detail: "More information needed". |
| Summary sentence | **Rules (templates)** | Fixed sentences filled from the rule results. |
| Conflict notes, combine table | **Rules (hand-written)** | Five hand-written notes (four about scheme pairs; clause numbers not checked against source documents), plus pairs whose own catalogue text says "not receiving any other..." (may not combine) or "in addition to other schemes" (can combine). Everything else: "Not verified". |
| Life event from your words | **Model** (ours), with its confidence | TF-IDF character n-grams + logistic regression, trained on 308 AI-written examples, runs in the browser (0.63 MB). Below 40% sure it asks you to pick. Written rules map the event to scheme filters. |
| Hindi/Telugu questions | **Rules** (word list) | Numbers, digits and key words turned into English before the keyword search; Ask shows how the question was read. |
| Speech to text | **Model** (pretrained Whisper tiny) | English only; runs in the browser; text goes into the box for you to check, never sent on its own. |
| `/schemes` page | **Rules in the browser** | 23 well-known schemes with simplified, hand-written criteria; separate from the API catalogue. |

Life-event classifier, scored once on 132 held-out sentences (44 each English, Hindi, Telugu) written before training.
Both sets were written by the AI coding assistant and are **not reviewed by Nikshith**:

| Method | Accuracy | English | Hindi | Telugu | Download |
|---|---|---|---|---|---|
| Majority class | 9.1% | | | | |
| Keyword baseline (written rules) | 76.5% | 77.3% | 79.5% | 72.7% | |
| TF-IDF + logistic regression, **shipped** | 82.6% | 88.6% | 79.5% | 79.5% | 0.63 MB |
| all-MiniLM-L6-v2 + logistic regression | 60.6% | 97.7% | 50.0% | 34.1% | not shipped |
| paraphrase-multilingual-MiniLM-L12-v2 + logistic regression | 84.8% | 95.5% | 81.8% | 77.3% | about 118 MB, not shipped |

The multilingual encoder is 2.2 points better but about 190 times the download, so the small model ships.

Hindi and Telugu questions (the first 20 evaluation questions, translated by the AI assistant, not reviewed; the word
list was committed before the questions were written):

| Questions | Hit@1 | Recall@4 |
|---|---|---|
| English | 70.0% | 95.0% |
| Hindi as typed | 0.0% | 0.0% |
| Hindi with word list | 10.0% | 15.0% |
| Telugu as typed | 0.0% | 0.0% |
| Telugu with word list | 10.0% | 10.0% |

The word list helps a little; Hindi and Telugu retrieval is still far behind English, and Ask says so.

Speech to text, word error rate on 5 **synthetic** clips per language (macOS text-to-speech voices, not real speakers):

| Model | Download | English | Hindi | Telugu |
|---|---|---|---|---|
| Whisper tiny (q8), **shipped** | 40.8 MB | 16.2% | 351.6% | 128.6% |
| Whisper base (q8) | 76.9 MB | 18.9% | 106.5% | 119.0% |

Over 100% means more wrong words than words said: Hindi and Telugu voice is not usable yet, so voice input is offered in English only.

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

```mermaid
flowchart LR
  B[Browser: Next.js static pages<br/>service worker, Help] -->|GET pages| W[Cloudflare Worker<br/>nikshith-govreason]
  B -->|POST /api/chat, /api/eligibility/check| W
  W --> A[api.js: JS port of the Python API]
  A --> X[Detail extraction<br/>regular expressions]
  A --> R[BM25 top 50<br/>state filter, top 4]
  R --> C[(4,986 schemes<br/>bundled JSON)]
  A --> E[Rule engine + decision engine]
  E --> T[Template summary + citations]
  P[Python reference<br/>apps/api, services] -. parity test, 68 inputs .- A
```

### AI map

| Part | Kind | Runs where |
|---|---|---|
| Scheme retrieval | Ours: BM25 + state filter (no training) | Worker |
| Detail extraction, verdicts, conflict notes | Rules (written) | Worker |
| Summary wording | Rules (templates) | Worker |
| Help assistant | Rules: keyword match over fixed help text | Browser, offline |
| Life-event classifier | Ours: TF-IDF + logistic regression, **trained** (`ml/life_events/train.py`) | Browser (offline after first use) |
| Life event → schemes, what-if, combine table, document plan | Rules (written) | Worker / browser |
| Hindi/Telugu word list | Rules (written glossary, `cloudflare/indic.js`) | Worker |
| Speech to text | Pretrained Whisper tiny (q8) via transformers.js, not fine-tuned | Browser, after first tap |
| BGE-small dense retrieval | Pretrained encoder, measured, **not shipped** | Python only |
| LLM wording (Gemini / OpenAI / Ollama) | Optional in Python, **not deployed**; no key exists | - |

### Model card (summary)

**Life-event classifier.** TF-IDF over character 2-4-grams + logistic regression (C=30, chosen by 5-fold CV on the
training set only), 11 events, English/Hindi/Telugu. Data: 308 training and 132 test sentences, AI-written, not
reviewed by Nikshith. Test accuracy [82.6%](eval/metrics.json) (keyword baseline [76.5%](eval/metrics.json), majority
[9.1%](eval/metrics.json)); Hindi and Telugu [79.5%](eval/metrics.json) each. Intended use: suggesting which life
event you mean, with its confidence; you can always pick another. Not for: anything without the person checking it.

**Retrieval.** No model is trained for it. Numbers from [`eval/metrics.json`](eval/metrics.json) (written by
[`eval/score.py`](eval/score.py)) on [`eval/questions.json`](eval/questions.json):
hit@1 [75.0%](eval/metrics.json), recall@4 [90.9%](eval/metrics.json) (BM25 alone: [65.9%](eval/metrics.json) /
[88.6%](eval/metrics.json)), citation correct [91.9%](eval/metrics.json) of 186. Intended use: pointing a citizen to
schemes worth checking. Not for: deciding eligibility. Known limits: 44 questions written by an AI assistant and not
reviewed by the owner; verdict correctness not measured; English keyword matching (Hindi/Telugu questions: hit@1 [10.0%](eval/metrics.json)).

- `apps/web`: Next.js 16 (static export), Tailwind, a pastel bento design (Geist, light/dark/auto; issue #31).
- `apps/web/cloudflare`: the Cloudflare Worker `nikshith-govreason`. It serves the static pages and answers `/api/*`
  with `api.js`, a JavaScript port of the Python API. The catalogue is bundled with the Worker and parsed once when
  an instance starts. `tests/parity.test.ts` runs the port and the Python pipeline (`eval/parity.json`, written by
  `eval/parity_dump.py`) on 68 fixed inputs and fails if any answer differs.
- `apps/api`, `services`, `packages`: the Python reference (FastAPI). Used for the evaluation and tests; not deployed.
  Free Docker hosting was tried: Hugging Face now needs a paid plan for Docker Spaces, so the API was ported instead.
- Nothing is stored about you. There are no accounts. The browser keeps your theme and language choice, offline copies of pages, the life-event model and, if you used Speak, the voice model (`/your-data` exports and deletes them).

API (same origin, no CORS for other sites): `GET /api/health`, `POST /api/chat` (`query` up to 2,000 characters,
optional `citizen_context`), `POST /api/eligibility/check`, `GET /api/policies` (schemes with 2+ versions),
`GET /api/policies/{id}`, `GET /api/policies/{id}/versions`, `POST /api/policy/compare` (up to 10 ids), `POST /api/life-event`, `POST /api/what-if`,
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

## Environment variables

None are needed for the live site. For the Python reference, see [`.env.example`](.env.example): `HOST`, `PORT`,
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
- `npm audit`, `pip-audit`, Dependabot, CodeQL. Report problems privately: [SECURITY.md](SECURITY.md).

## Offline

A service worker keeps the pages you visit. Offline, those pages and Help still work; asking, eligibility and scheme
data need the internet, and those screens say so with a Retry button. A banner shows when you are offline.

## Roadmap and future scope

Phase 1 is built and live. Phases 2 and 3 are plans: none of it is built yet. Items moved into Phase 1 in December 2026
are marked (new).

### Phase 1: built and live

- A catalogue of 4,986 Central and State schemes, searched with BM25 and filtered by your state.
- Written rules check your details and give one of four verdicts, naming each rule that passed or failed.
- When a detail is missing, the app asks for it instead of guessing.
- Every answer shows its stored source and says which part (retrieval, rules or templates) produced it.
- A three-step eligibility check, 23 popular schemes, and the version, compare and sources pages.
- Pages work offline after a visit, and the Your data page exports or deletes what the browser keeps.
- No accounts and no language model.
- (new) **Life events**: say what happened in English, Hindi or Telugu; our classifier guesses the event in the browser
  and shows how sure it is; rules pick the schemes and check your details.
- (new) **One document plan** across the matched schemes (which document unlocks the most, certificates first) and a
  **can-these-be-combined table** where each row quotes its source or says "Not verified".
- (new) **What if**: change one detail and see which schemes open or close.
- (new) **When the answer is no**: the failed rule in plain words, grievance and RTI drafts from fixed templates, and
  links to CPGRAMS and RTI Online (State schemes may need the state's own RTI portal; the page says so).
- (new) **Hindi and Telugu**: menus and main screens in Hindi and Telugu (machine-written, not reviewed), typed questions
  through a word list, and voice typing in the browser in English only (Hindi and Telugu speech failed our test).

### Phase 2: next (fits the current free setup)

- **Better Hindi and Telugu.** A reviewed word list and translations, and a speech model that works for Hindi and
  Telugu (tested on real voices, not synthetic clips).
- **Combine table from source clauses.** Most pairs are still "Not verified"; link each to the scheme's own guideline.
- **Rule change tracking.** Fetch myScheme on a schedule, store real version dates in place of the 2023-01-01
  placeholder, and tell a returning user that a rule changed since they last checked.
- **Rules as open data.** Publish the rules as a versioned, machine-readable file with the source of each rule, so
  other tools and researchers can reuse and correct them.
- Carried over:
  - Your review of the 44 evaluation questions, then a second set written by someone else.
  - Verdict correctness measured on hand-checked cases.
  - Occupation words ("farmer", "street vendor") read into the rules.
  - Scheme documents in place of the National Portal home-page citations.

### Phase 3: future scope

- **A mode for people who apply on behalf of others.** Common Service Centre operators, ASHA workers and NGO
  volunteers help many families. They would keep a case list on one device that works offline and sends nothing to a
  server.
- **Reminders.** What-if is built; an opt-in reminder ("tell me when I turn 60") is not.
- **Verified documents, with consent.** Read certificates from DigiLocker through API Setu instead of typing details.
  This needs government onboarding.
- **Coverage gaps for policy makers.** Anonymous, opt-in counts, by state, of the details that most often block
  people and of the schemes nobody matches. This would show where welfare rules leave people out.
- **More Indian languages** beyond Hindi and Telugu.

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
- English works best; Hindi and Telugu questions find the right scheme far less often (see Measured results). Some rules on well-known schemes miss conditions (PM SVANidhi does not check that the person is a
  street vendor; PM-KISAN checks income tax but not the other excluded groups).
- The scripts in `scripts/` overwrite files in `data/` and `docs/paper/`. Run them on a copy.
- `docs/AUDIT.md` lists what changed in December 2026 and what is still not verified.

## License and citation

Code: [MIT](LICENSE). Cite with [`CITATION.cff`](CITATION.cff) (Nikshith Nooka, Malla Reddy University).
`apps/web/public/parliament.jpg`: origin and licence unknown (no longer shown since the redesign, #31).
