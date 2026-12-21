"""
Scores retrieval and answers on eval/questions.json and writes eval/metrics.json.

    EMBEDDINGS_CACHE=/tmp/govreason-emb python eval/score.py

Retrievers compared (same corpus text the API indexes):
  keyword  - counts how many query words (stopwords removed) occur in a scheme record. Simple baseline.
  bm25     - BM25 alone (services/retrieval/bm25.py). Shipped until 21 Dec 2026.
  bm25_state - BM25, then schemes of a different single state dropped when the state is known (the citizen's
             state, else a state named in the question): pipeline._retrieve. Shipped from 21 Dec 2026.
  dense    - pretrained BAAI/bge-small-en-v1.5 encoder alone, cosine similarity. Needs sentence-transformers.
  hybrid   - BM25 + dense with Reciprocal Rank Fusion: what the API ships when the encoder is installed.
Then the full pipeline (pipeline.run) is scored: which schemes the answer is about, its citations, and its summary.
No LLM is used anywhere here (LLM_PROVIDER=deterministic is forced).
"""

import datetime
import json
import os
import re
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
os.environ["LLM_PROVIDER"] = "deterministic"
os.environ["DENSE_RETRIEVAL"] = "off"  # the pipeline is scored as deployed: BM25 only

from services.reasoning.pipeline import GovReasonRAGPipeline  # noqa: E402
from services.retrieval.bm25 import STOPWORDS  # noqa: E402
from services.retrieval.hybrid_retriever import HybridRetriever  # noqa: E402

K = 4  # the pipeline keeps the top 4 retrieved schemes
DEPTH = 10


def keyword_rank(pipe, query, top_k):
    words = {w for w in re.findall(r"\w+", query.lower()) if w not in STOPWORDS}
    scored = [(sum(1 for w in words if counts[w]), i) for i, counts in enumerate(pipe.retriever.bm25.doc_counts)]
    scored = [x for x in scored if x[0] > 0]
    scored.sort(key=lambda x: (-x[0], x[1]))
    return [pipe.retriever.corpus[i]["id"] for _, i in scored[:top_k]]


def ranking_metrics(ranks):
    n = len(ranks)
    hit = lambda k: sum(1 for r in ranks if r is not None and r < k) / n
    return {
        "hit_at_1": round(hit(1), 4),
        f"recall_at_{K}": round(hit(K), 4),
        f"hit_at_{DEPTH}": round(hit(DEPTH), 4),
        f"mrr_at_{DEPTH}": round(sum(1 / (r + 1) for r in ranks if r is not None and r < DEPTH) / n, 4),
    }


def rank_of(gold, ids):
    return ids.index(gold) if gold in ids else None


def main():
    qs = json.load(open(os.path.join(ROOT, "eval", "questions.json")))["questions"]
    t0 = time.time()
    pipe = GovReasonRAGPipeline(os.path.join(ROOT, "data", "processed", "schemes.json"))
    load_s = time.time() - t0
    by_id = {s["id"]: s for s in pipe.schemes}
    r = pipe.retriever

    runs = {
        "keyword": lambda q: keyword_rank(pipe, q, DEPTH),
        "bm25": lambda q: [d["id"] for d, _ in r.bm25.retrieve(q, top_k=DEPTH)],
        "bm25_state": lambda q: pipe._retrieve(q, pipe.extract_context_and_intent(q)[1], top_k=DEPTH),
    }
    try:  # the encoder comparison runs only where sentence-transformers is installed
        from packages.config.llm_provider import SentenceTransformersEmbeddingProvider
        enc = SentenceTransformersEmbeddingProvider()
        h = HybridRetriever(r.corpus, embedding_provider=enc) if enc.available else None
    except Exception:
        h = None
    if h and h.dense:
        runs["dense"] = lambda q: [x["doc"]["id"] for x in h.retrieve_dense(q, top_k=DEPTH)]
        runs["hybrid"] = lambda q: [x["doc"]["id"] for x in h.retrieve_hybrid(q, top_k=DEPTH)]

    retrieval, per_question = {}, {q["id"]: {"gold": q["gold"]} for q in qs}
    for name, fn in runs.items():
        ranks, t = [], time.time()
        for q in qs:
            rk = rank_of(q["gold"], fn(q["q"]))
            ranks.append(rk)
            per_question[q["id"]][name] = rk
        retrieval[name] = {**ranking_metrics(ranks), "ms_per_query": round((time.time() - t) * 1000 / len(qs), 1)}

    # Full pipeline answers
    answered_ranks, cit_total, cit_ok, cites_gold, faithful = [], 0, 0, 0, 0
    unfaithful = []
    for q in qs:
        resp = pipe.run(q["q"])
        ids = [res.policy_id for res in resp.results]
        answered_ranks.append(rank_of(q["gold"], ids))
        per_question[q["id"]]["answer_schemes"] = ids
        per_question[q["id"]]["verdict"] = resp.results[0].decision.value if resp.results else None

        # Citation correctness: the citation is stored on a scheme the answer is about, its URL is that
        # scheme's own source, and its quoted text is that scheme's stored text.
        for c in resp.citations:
            cit_total += 1
            owner = next((by_id[i] for i in ids if any(sc.get("citation_id") == c.citation_id for sc in by_id[i].get("citations", []))), None)
            if owner:
                urls = {owner.get("official_portal")} | {v.get("source_url") for v in owner.get("versions", [])}
                stored = " ".join([owner.get("benefits", "")] + [sc.get("clause_text", "") for sc in owner.get("citations", [])])
                if c.url in urls and c.clause_text and c.clause_text in stored:
                    cit_ok += 1
        if any(c.citation_id in {sc.get("citation_id") for sc in by_id[q["gold"]].get("citations", [])} for c in resp.citations):
            cites_gold += 1

        # Faithfulness (string checks, no LLM, no human): every scheme name in the summary is one the
        # answer evaluated, and every number in the summary appears in the question or in those schemes' records.
        names = {res.scheme_name for res in resp.results}
        mentioned = [s["name"] for s in pipe.schemes if s["name"] in resp.decision_summary and len(s["name"]) > 12]
        source_text = q["q"] + " " + " ".join(json.dumps(by_id[i]) for i in ids)
        numbers = re.findall(r"\d[\d,.]*\d|\d", resp.decision_summary)
        bad_names = [n for n in mentioned if n not in names and not any(n in m for m in names)]
        bad_numbers = [n for n in numbers if n not in source_text]
        if not bad_names and not bad_numbers:
            faithful += 1
        else:
            unfaithful.append({"id": q["id"], "names": bad_names, "numbers": bad_numbers})

    n = len(qs)
    out = {
        "generated": datetime.date.today().isoformat(),
        "questions": n,
        "question_set": "eval/questions.json (44 questions, written 2026-12-20 before scoring; see its header)",
        "k": K,
        "load_seconds": round(load_s, 1),
        "retrievers": retrieval,
        "catalogue": {
            "schemes": len(pipe.schemes),
            "versions_with_placeholder_date": sum(v.get("published_date") == "2023-01-01" for s in pipe.schemes for v in s.get("versions", [])),
            "records_citing_portal_home": sum(any(c.get("url", "").rstrip("/") == "https://www.india.gov.in" for c in s.get("citations", [])) for s in pipe.schemes),
        },
        "parity_cases": len(json.load(open(os.path.join(ROOT, "eval", "parity.json")))["cases"]),
        "shipped_retriever": "bm25_state",
        "shipped_reason": "BM25 + BGE-small (hybrid) did not beat BM25 alone on this set (recall@4 lower, hit@1 and MRR slightly higher, within one or two questions), so the deployed API runs BM25 only: smaller image, faster cold start. Since 21 Dec 2026 it drops schemes of another state when the state is known (bm25_state), because a Karnataka widows' pension question got a Chandigarh scheme first.",
        "pipeline_before_state_filter": {"commit": "ce482c8", "answer_hit_at_1": 0.6591, "answer_recall_at_4": 0.8864, "citations_checked": 186, "citation_correct": 0.9355, "answers_citing_gold_scheme": 0.8864},
        "pipeline": {
            **{f"answer_{k}": v for k, v in ranking_metrics(answered_ranks).items() if k in ("hit_at_1", f"recall_at_{K}")},
            "citations_checked": cit_total,
            "citation_correct": round(cit_ok / cit_total, 4) if cit_total else None,
            "answers_citing_gold_scheme": round(cites_gold / n, 4),
            "faithful_summaries": round(faithful / n, 4),
            "unfaithful": unfaithful,
        },
        "how_judged": {
            "retrieval": "A question counts as found at k if the record it was written from is in the top k. One gold record per question, so recall@k equals hit@k.",
            "citation_correct": "Share of all citations returned in answers that are stored on a scheme the answer is about, link to that scheme's own source URL, and quote that scheme's stored text exactly. Checked by eval/score.py. It says the citation is not invented; it does not say the source supports the verdict.",
            "faithfulness": "Share of answer summaries where every scheme name is one the answer evaluated and every number appears in the question or in those schemes' records. String checks in eval/score.py; no LLM judge and no human rating. Summaries are built from templates over rule results, so this mainly guards against template bugs.",
        },
        "per_question": per_question,
    }
    # Sections written by other scripts (life_event: ml/life_events/train.py, indic: eval/indic_eval.mjs) are kept.
    path = os.path.join(ROOT, "eval", "metrics.json")
    if os.path.exists(path):
        for k, v in json.load(open(path)).items():
            out.setdefault(k, v) if k in ("life_event", "indic", "speech") else None
    json.dump(out, open(path, "w"), indent=1)
    print(json.dumps({k: out[k] for k in ("retrievers", "shipped_retriever", "pipeline", "load_seconds")}, indent=1))


if __name__ == "__main__":
    main()
