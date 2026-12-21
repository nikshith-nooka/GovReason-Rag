"""
Integration test for full end-to-end GovReasonRAG pipeline.
"""

import os
from services.reasoning.pipeline import GovReasonRAGPipeline
from packages.shared_types.models import CitizenContext, DecisionStatus

BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SCHEMES_FILE = os.path.join(BASE_DIR, "data", "processed", "schemes.json")


def test_full_pipeline_student_query():
    pipeline = GovReasonRAGPipeline(SCHEMES_FILE)
    query = "I'm a 21-year-old engineering student from Telangana. My annual family income is ₹2.7 lakh. Which government scholarships or schemes may I qualify for?"
    
    response = pipeline.run(query)
    
    assert response is not None
    assert len(response.results) > 0
    assert response.research_trace["contract_id"] is not None
    assert len(response.citations) > 0
    assert len(response.required_documents) > 0


def test_state_filters_ranking():
    """A Karnataka question must not get another state's scheme (it returned a Chandigarh scheme first)."""
    pipeline = GovReasonRAGPipeline(SCHEMES_FILE)
    area = lambda pid: pipeline.area_of[pid]
    for query, ctx in (
        ("Karnataka widows pension", None),
        ("I live in Karnataka and my husband died. Can I get a widow pension?", None),
        ("Widow pension", CitizenContext(state="Karnataka")),
    ):
        ids = [r.policy_id for r in pipeline.run(query, ctx).results]
        assert ids, query
        assert all(area(i) in ("Karnataka",) or area(i).lower() not in pipeline.state_names for i in ids), (query, [area(i) for i in ids])
    # No state known: unchanged BM25 order
    assert pipeline._retrieve("widow pension", CitizenContext()) == [d["id"] for d, _ in pipeline.retriever.bm25.retrieve("widow pension", top_k=4)]
