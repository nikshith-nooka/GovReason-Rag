# GovReasonRAG: Evidence-Contracted Policy Reasoning for Indian Welfare Schemes

[![Method](https://img.shields.io/badge/Method-ECPR-blue.svg)](docs/methodology.md)
[![Framework](https://img.shields.io/badge/Framework-FastAPI%20%7C%20Next.js%2014-6366f1.svg)](https://nextjs.org)
[![Embeddings](https://img.shields.io/badge/Embeddings-BGE--small%20(optional)-orange.svg)](https://huggingface.co/BAAI/bge-small-en-v1.5)
[![Retrieval](https://img.shields.io/badge/Retrieval-BM25%20%2B%20optional%20dense-teal.svg)](services/retrieval/)

**GovReasonRAG** is a research prototype. You ask about an Indian welfare scheme and give some details about yourself. Python rules, not a language model, decide the verdict. If a required detail is missing, the app asks for it instead of guessing. It works on a catalogue of **4,986 Central and State schemes** and shows the stored source for each result.

> **This is not an official eligibility decision.** Most rules in the catalogue were extracted by scripts and have not been checked by any government body. Always confirm on the official scheme portal before you apply or decide not to apply.

---

## 📑 Table of Contents
1. [The Problem](#-the-problem-why-naive-rag-fails-in-public-policy)
2. [How a Verdict Is Made](#-how-a-verdict-is-made)
3. [Features](#-features)
4. [Architecture](#-architecture)
5. [Technology Stack](#-technology-stack)
6. [Installation and Local Development](#-installation-and-local-development)
7. [Environment Variables](#-environment-variables)
8. [Database and Data](#-database-and-data)
9. [API Endpoints](#-api-endpoints)
10. [Testing](#-testing)
11. [Docker](#-docker)
12. [Benchmarks](#-benchmarks)
13. [Project Structure](#-project-structure)
14. [Limitations and Future Work](#-limitations-and-future-work)
15. [License](#-license)

---

## 🚨 The Problem: Why Naive RAG Fails in Public Policy

Conventional Retrieval-Augmented Generation (RAG) follows a passive pipeline:
$$\text{Citizen Query} \longrightarrow \text{Top-}k\text{ Vector Search} \longrightarrow \text{Direct LLM Generation}$$

When applied to welfare schemes, this approach can break down in four ways:

1. **Boundary & Threshold Hallucinations**: LLMs can hallucinate income limits and eligibility cutoffs (for example, saying an applicant with ₹4.8 Lakh income qualifies for a scheme capped at ₹2.5 Lakh).
2. **Temporal Policy Drift**: Policies are constantly revised by gazette amendments. Standard semantic search conflates superseded schemes (e.g., PMAY 1.0 from 2015) with active policies (e.g., PMAY-U 2.0 issued in 2024).
3. **Missing Negative Constraints**: Naive systems retrieve affirmative marketing summaries but omit statutory disqualifications (e.g., owning pucca housing, institutional landownership, or income-tax payer status).
4. **Ungrounded Citations**: LLMs can generate plausible-sounding circular numbers, gazette references, or dead portal URLs.

---

## 🔬 How a Verdict Is Made

The method is called **Evidence-Contracted Policy Reasoning (ECPR)**. The formal description is in [docs/methodology.md](docs/methodology.md).

1. **Read the question.** The app takes age, income, state, category, land, house and tax details from the text or the form. A detail you did not give stays unknown.
2. **Find schemes.** BM25 keyword search, plus dense embeddings if they are installed. A scheme you name goes first.
3. **Build the evidence contract.** This is the list of details the rules of those schemes need.
4. **Check coverage.** Critical coverage is the share of required details that are known. A final verdict needs all of them ($\kappa_{crit} = 1.0$).
5. **Run the rules.** Each rule compares one detail with one threshold. Known conflicts between schemes are added as notes.
6. **Answer.** The summary is built from the rule results. If an LLM is configured, its text is added after the verdict. The text is dropped if it claims eligibility that the rules did not establish.

| Verdict | Meaning |
| :--- | :--- |
| `ELIGIBLE` | Your details meet every rule encoded for the scheme. Shown as "Meets encoded rules". |
| `CONDITIONALLY_ELIGIBLE` | Your details meet the encoded rules, but the catalogue does not hold the full criteria. |
| `INELIGIBLE` | Your details fail a mandatory rule. The failed rule is shown. |
| `INSUFFICIENT_INFORMATION` | A required detail is missing, or no scheme matches. No decision is made. |

Only 46 schemes have two or more encoded rules and a cited source other than a catalogue page. The other 4,940 can never get `ELIGIBLE`.

![Sequence diagram: a question goes from the assistant page to the API and the pipeline, which finds schemes, checks evidence coverage, runs the rules and optionally asks an LLM for wording](docs/request-flow.svg)

---

## ✨ Features

| Page | What it does |
| :--- | :--- |
| `/` | Home page with a search box that opens the assistant. |
| `/assistant` | Ask a question. Shows the verdict, each rule checked, missing details and the stored source. |
| `/eligibility` | Four-step form. Checks your answers against every scheme and lists up to 8 that match. |
| `/schemes` | Search, filter and sort 23 hand-written, well-known schemes. Their criteria are simplified and are checked in the browser, not by the API. |
| `/timeline` | Recorded versions and dates of a scheme. 27 schemes have two versions. The others have one. |
| `/compare` | Older and current version of a scheme, side by side. |
| `/evidence` | Stored citations, with a button that checks if a link still responds. |
| `/evaluation` | The figures published with the paper. See [Benchmarks](#-benchmarks). |
| `/dashboard`, `/admin` | Catalogue counts and API status. |

There are no accounts, no file uploads and no stored user data. The language menu and the notification bell do nothing yet.

---

## 🏗 Architecture

![Architecture diagram: the Next.js web app calls the FastAPI service, whose pipeline uses a retriever, an evidence contract, rules and an optional LLM over one JSON catalogue](docs/architecture.svg)

The web app forwards every `/api` request to the API. The API loads the catalogue and builds the search index and the policy graph in memory when it starts.

---

## 💻 Technology Stack

| Tier | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | Next.js 14 (App Router), React 18, TypeScript | Web app |
| **Styling & Icons** | Tailwind CSS, Lucide Icons | Interface |
| **Backend** | FastAPI, Uvicorn, Pydantic v2 | REST API and validation |
| **Keyword search** | BM25, written in this repository | Scheme retrieval |
| **Dense search (optional)** | `BAAI/bge-small-en-v1.5` through `sentence-transformers` | Retrieval by meaning |
| **Rank fusion** | Reciprocal Rank Fusion | Merges both result lists |
| **LLM wording (optional)** | Ollama, Gemini or OpenAI | Extra explanation text |
| **Tests** | Pytest | Unit and API tests |

---

## 🚀 Installation and Local Development

You need Python 3.11 and Node.js 18.17 or newer. These steps were checked with Python 3.11 and Node.js 22 and 26.

### 1. Clone the repository

```bash
git clone https://github.com/nikshith-nooka/GovReason-Rag.git
cd GovReason-Rag
```

### 2. Start the API

```bash
python3.11 -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate (not verified)
pip install -r apps/api/requirements.txt
python apps/api/main.py
```

The API runs at `http://127.0.0.1:8080`. Interactive docs are at `http://127.0.0.1:8080/docs`.

### 3. Start the web app

In a second terminal:

```bash
cd apps/web
npm ci
npm run dev
```

Open `http://localhost:3000`.

For a production build, run `npm run build` and then `npm start`.

### 4. Optional: dense retrieval

```bash
pip install sentence-transformers
```

Restart the API. The first start downloads the BGE model and indexes every scheme, so it is slower. Without this package the API uses BM25 only. `GET /api/health` shows which one is in use.

### 5. Optional: LLM wording

The verdict never depends on an LLM, and no key is needed. For local wording with Ollama (not verified here):

```bash
ollama pull qwen2.5:1.5b
ollama serve
```

With the default `LLM_PROVIDER=auto` the API uses Ollama if it is running. Gemini and OpenAI need a key (not verified here). With these two, the question and the rule results are sent to that company.

---

## 🔧 Environment Variables

All are optional. The app does not read `.env` files for the API, so export them in the shell.

| Variable | Default | Used by | Meaning |
| :--- | :--- | :--- | :--- |
| `HOST` | `127.0.0.1` | API | Address to listen on |
| `PORT` | `8080` | API | Port to listen on |
| `CORS_ORIGINS` | `http://localhost:3000` | API | Allowed browser origins, separated by commas |
| `LLM_PROVIDER` | `auto` | API | `auto`, `deterministic`, `ollama`, `gemini` or `openai` |
| `OLLAMA_HOST` | `http://127.0.0.1:11434` | API | Ollama address |
| `OLLAMA_MODEL` | `qwen2.5:1.5b` | API | Ollama model |
| `GEMINI_API_KEY` | none | API | Example: `your-gemini-key` |
| `OPENAI_API_KEY` | none | API | Example: `your-openai-key` |
| `EMBEDDING_MODEL` | `BAAI/bge-small-en-v1.5` | API | Sentence-transformers model |
| `API_URL` | `http://127.0.0.1:8080` | Web | API address. `npm run build` fixes it in the build. |

`LLM_PROVIDER=auto` also uses a Gemini or OpenAI key if one is set. Use `deterministic` to keep every question on your machine.

Example with other ports:

```bash
PORT=8090 LLM_PROVIDER=deterministic python apps/api/main.py
API_URL=http://127.0.0.1:8090 npm run dev     # in apps/web
```

---

## 📊 Database and Data

**Database: none.** There are no SQL tables and no migrations. The catalogue is one file, `data/processed/schemes.json`. The diagram shows its records.

![Record diagram: each scheme holds a list of versions, a list of rules and a list of citations](docs/erd.svg)

| Content | Count |
| :--- | ---: |
| Schemes | 4,986 |
| Versions | 5,013 |
| Encoded rules | 5,056 |
| Citations | 4,986 |
| Schemes with only one rule | 4,931 |

The catalogue was built with the scripts in `scripts/`, mostly from [myScheme](https://www.myscheme.gov.in/). It includes Central schemes such as PM-KISAN, PMAY-U 2.0, Ayushman Bharat PM-JAY, PM Vishwakarma and Atal Pension Yojana, and State schemes such as TS ePASS, Gruha Lakshmi and Dalit Bandhu.

---

## 🔌 API Endpoints

| Method and path | Purpose |
| :--- | :--- |
| `GET /api/health` | Status, catalogue counts, retrieval mode and LLM provider |
| `POST /api/chat` | Answer a question. Body: `query` (up to 2,000 characters), optional `citizen_context` |
| `POST /api/eligibility/check` | Check a profile against every scheme |
| `GET /api/policies` | All schemes (about 13 MB). `?min_versions=2` keeps schemes with a version history |
| `GET /api/policies/{policy_id}` | One scheme |
| `GET /api/policies/{policy_id}/versions` | Versions of one scheme |
| `POST /api/policy/compare` | Two or more schemes. Body: `policy_ids` (up to 10) |
| `GET /api/evidence/{citation_id}` | One citation. `?live=true` also checks the link |
| `GET /api/evaluation/metrics` | Scenario runs plus the published constants, each labelled with its status |
| `POST /api/evaluation/run` | Run the scenarios again |
| `POST /api/ingestion/url` | Not implemented. Returns 501 |

```bash
curl -X POST http://127.0.0.1:8080/api/chat \
  -H "Content-Type: application/json" \
  -d '{"query": "Am I eligible for PM-KISAN? I have 3 acres"}'
```

This returns `INSUFFICIENT_INFORMATION` for PM-KISAN and asks about income tax and eKYC.

---

## 🧪 Testing

```bash
pytest                           # in the repository root, with the virtual environment active
cd apps/web
npx tsc --noEmit                 # type check
npm run build                    # production build
```

The 42 Python tests cover rules, coverage, detail extraction, abstention, link checks and the API. There are no browser tests, and no linter is configured.

---

## 🐳 Docker

```bash
docker compose -f infra/docker-compose.yml up --build
```

This starts the API on port 8080 and the web app on port 3000, on `127.0.0.1` only. The images use BM25 and no LLM.

The compose file also lists PostgreSQL, Neo4j and Qdrant for future work. **No code uses them.** They start only with `--profile databases`. Their default passwords are for local use. Set `POSTGRES_PASSWORD` and `NEO4J_PASSWORD` to change them.

**Deployment:** there is no hosted version and no deployment configuration. The API has no login and no rate limit, so put both in front of it before you expose it.

---

## 📈 Benchmarks

Read these figures with care.

**Measured on the current code.** `data/evaluation/benchmark_scenarios.json` holds 100 scenarios. They give 65 scheme decisions that can be scored. With the full citizen profile:

| Result | BM25 only | BM25 + BGE |
| :--- | ---: | ---: |
| Same verdict as the expected answer | 35 | 36 |
| Expected `ELIGIBLE`, app said `CONDITIONALLY_ELIGIBLE` | 17 | 17 |
| Expected `ELIGIBLE`, app asked for more information | 5 | 5 |
| Scheme not retrieved | 4 | 3 |
| Other differences | 4 | 4 |
| App said `ELIGIBLE`, expected something else | 0 | 0 |

The scenarios were written together with the rules, so this is not an independent test.

**Published figures.** The paper in `docs/paper/` and the `/evaluation` page show higher figures, such as 92.8% accuracy and a 1.4% hallucination rate. `scripts/run_rigorous_evaluation_real.py` writes these as fixed values. It does not measure them. The API labels them `STATIC_NOT_MEASURED_HERE`. The 99.39% figure comes from `scripts/evaluate_all_5000_unbiased.py`, which tests the rule engine with inputs made from its own rules. `data/evaluation/real_empirical_benchmark_results.json` records a run on 25 scenarios where GovReasonRAG reached 53.91% accuracy and a dense RAG baseline reached 73.91%. In the same run the hallucination rates were 4.35% and 13.04%.

The scripts in `scripts/` overwrite files in `data/` and `docs/paper/`. Run them on a copy.

---

## 📁 Project Structure

```text
GovReason-Rag/
├── apps/
│   ├── api/                     # FastAPI app, requirements, Dockerfile
│   └── web/                     # Next.js app, Dockerfile
│       └── src/
│           ├── app/             # One folder per page
│           ├── components/      # Sidebar, headers
│           └── lib/api.ts       # API client and types
├── packages/
│   ├── config/                  # LLM and embedding providers
│   └── shared_types/            # Pydantic models
├── services/
│   ├── reasoning/               # Pipeline, contract, coverage, rules, decision, conflicts
│   ├── retrieval/               # BM25 and hybrid retriever
│   ├── policy_graph/            # In-memory graph and version timeline
│   └── evaluation/              # Benchmark and ablation runners
├── data/                        # Catalogue, raw downloads, evaluation files
├── scripts/                     # Data building, evaluation and figure scripts
├── docs/                        # Method notes, paper, diagrams
├── infra/                       # Docker Compose file
└── tests/                       # Unit and API tests
```

---

## ⚠️ Limitations and Future Work

- **Rules are incomplete.** 4,931 schemes have one rule, chosen from keywords. Some rules on well-known schemes miss conditions. For example, PM SVANidhi does not check that the person is a street vendor, and PM-KISAN checks income tax but not the other excluded groups.
- **Citations are weak.** Most link to a myScheme page and quote its summary, not a gazette clause. Document hashes are placeholders.
- **Dates are incomplete.** 4,868 versions have the placeholder date 2023-01-01.
- **Language.** Questions must be in English.
- **Text reading is simple.** Patterns find details in the question. An unusual phrase can be missed, and then the app asks again.
- **Unrelated questions.** Keyword search can match an unrelated scheme. The app then asks for more details and makes no decision.
- **Security.** No login and no rate limit. Next.js 14 has open advisories that are fixed only in a later major version.
- **Next steps:** human review of the rules, full clause text in citations, an independent test set, interface translations, and paging for `/api/policies`.

---

## 📜 License

Earlier versions of this README named the Apache 2.0 License, but the repository has no `LICENSE` file yet.
