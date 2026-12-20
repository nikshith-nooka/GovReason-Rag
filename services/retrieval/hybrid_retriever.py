"""
Hybrid retrieval: BM25 (keywords) and, if sentence-transformers is installed, a pretrained
BGE-small encoder (no training here), merged with Reciprocal Rank Fusion (RRF).
"""

import hashlib
import os
from typing import List, Dict, Any
from packages.config.llm_provider import BaseEmbeddingProvider, get_embedding_provider
from services.retrieval.bm25 import BM25Retriever


class HybridRetriever:
    def __init__(self, corpus: List[Dict[str, Any]] = None, embedding_provider: BaseEmbeddingProvider = None):
        self.corpus = corpus or []
        self.embedding_provider = embedding_provider or get_embedding_provider()
        self.bm25 = BM25Retriever(self.corpus)
        self.doc_embeddings = None  # numpy array (n_docs x dim), rows L2-normalised
        self._build_vector_index()

    @property
    def dense(self) -> bool:
        return self.doc_embeddings is not None

    def _build_vector_index(self):
        if not self.corpus:
            return
        # Without a real embedding model the fallback vectors are hashes: ranking by them is random.
        if not getattr(self.embedding_provider, "available", True):
            return
        import numpy as np
        texts = [d.get("text", "") + " " + d.get("title", "") for d in self.corpus]
        # EMBEDDINGS_CACHE: a .npy file reused while the corpus and model are unchanged (the Docker
        # image builds it once, so the API does not embed 4,986 schemes at every start).
        cache = os.getenv("EMBEDDINGS_CACHE")
        key = hashlib.sha256((getattr(self.embedding_provider, "model_name", "") + "\n".join(texts)).encode()).hexdigest()[:16]
        path = f"{cache}.{key}.npy" if cache else None
        if path and os.path.exists(path):
            self.doc_embeddings = np.load(path)
            return
        self.doc_embeddings = np.asarray(self.embedding_provider.embed_documents(texts), dtype=np.float32)
        if path:
            np.save(path, self.doc_embeddings)

    def retrieve_dense(self, query: str, top_k: int = 5) -> List[Dict[str, Any]]:
        if not self.dense:
            return []
        import numpy as np
        sims = self.doc_embeddings @ np.asarray(self.embedding_provider.embed_query(query), dtype=np.float32)
        order = np.argsort(-sims)[:top_k]
        return [{"doc": self.corpus[i], "score": float(sims[i]), "method": "dense"} for i in order]

    def retrieve_sparse(self, query: str, top_k: int = 5) -> List[Dict[str, Any]]:
        bm25_res = self.bm25.retrieve(query, top_k=top_k)
        return [{"doc": d, "score": s, "method": "sparse_bm25"} for d, s in bm25_res]

    def retrieve_hybrid(self, query: str, top_k: int = 5, rrf_k: int = 60) -> List[Dict[str, Any]]:
        dense_results = self.retrieve_dense(query, top_k=top_k * 2)
        sparse_results = self.retrieve_sparse(query, top_k=top_k * 2)

        # Reciprocal Rank Fusion
        rrf_scores: Dict[str, float] = {}
        doc_map: Dict[str, Dict[str, Any]] = {}
        for results in (dense_results, sparse_results):
            for rank, item in enumerate(results):
                doc_id = item["doc"].get("id", str(rank))
                doc_map[doc_id] = item["doc"]
                rrf_scores[doc_id] = rrf_scores.get(doc_id, 0.0) + (1.0 / (rrf_k + rank + 1))

        sorted_docs = sorted(rrf_scores.items(), key=lambda x: x[1], reverse=True)
        return [
            {"doc": doc_map[doc_id], "rrf_score": round(score, 5), "strategy": "hybrid_dense_sparse_rrf" if dense_results else "bm25"}
            for doc_id, score in sorted_docs[:top_k]
        ]
