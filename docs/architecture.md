# Architecture

The request diagram, the table of how an answer is made and the stack are in the [README](../README.md#how-it-works).

## AI map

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

## Model card (summary)

**Life-event classifier.** TF-IDF over character 2-4-grams + logistic regression (C=30, chosen by 5-fold CV on the
training set only), 11 events, English/Hindi/Telugu. Data: 308 training and 132 test sentences, AI-written, not
reviewed by Nikshith. Test accuracy [82.6%](../eval/metrics.json) (keyword baseline [76.5%](../eval/metrics.json), majority
[9.1%](../eval/metrics.json)); Hindi and Telugu [79.5%](../eval/metrics.json) each. Intended use: suggesting which life
event you mean, with its confidence; you can always pick another. Not for: anything without the person checking it.

**Retrieval.** No model is trained for it. Numbers from [`eval/metrics.json`](../eval/metrics.json) (written by
[`eval/score.py`](../eval/score.py)) on [`eval/questions.json`](../eval/questions.json):
hit@1 [75.0%](../eval/metrics.json), recall@4 [90.9%](../eval/metrics.json) (BM25 alone: [65.9%](../eval/metrics.json) /
[88.6%](../eval/metrics.json)), citation correct [91.9%](../eval/metrics.json) of 186. Intended use: pointing a citizen to
schemes worth checking. Not for: deciding eligibility. Known limits: 44 questions written by an AI assistant and not
reviewed by the owner; verdict correctness not measured; English keyword matching (Hindi/Telugu questions: hit@1 [10.0%](../eval/metrics.json)).

## API

API (same origin, no CORS for other sites): `GET /api/health`, `POST /api/chat` (`query` up to 2,000 characters,
optional `citizen_context`), `POST /api/eligibility/check`, `GET /api/policies` (schemes with 2+ versions),
`GET /api/policies/{id}`, `GET /api/policies/{id}/versions`, `POST /api/policy/compare` (up to 10 ids), `POST /api/life-event`, `POST /api/what-if`,
`GET /api/evidence/{citation_id}?live=true`. Inputs are type- and size-checked; bad input gets 400/413/422.

[Back to the README](../README.md)
