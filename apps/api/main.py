import os
import sys

# Ensure root directory is on PYTHONPATH
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT_DIR = os.path.dirname(BASE_DIR)
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

"""
FastAPI Backend Server for GovReasonRAG.
Provides REST endpoints for Policy Reasoning, Eligibility Checking,
Comparison, Evidence Citations and Evaluation Benchmarks.
"""

from typing import List, Optional
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from packages.shared_types.models import CitizenContext, ExplainableResponse
from services.reasoning.decision_engine import criteria_encoded
from services.reasoning.pipeline import GovReasonRAGPipeline
from services.policy_graph.graph_engine import PolicyGraphEngine
from services.reasoning.dead_link_recovery import DeadLinkRecoveryEngine

# Paths
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT_DIR = os.path.dirname(BASE_DIR)
SCHEMES_FILE = os.path.join(ROOT_DIR, "data", "processed", "schemes.json")

app = FastAPI(
    title="GovReasonRAG API",
    description="Evidence-Contracted Policy Reasoning API for Indian Government Schemes",
    version="1.0.0"
)

# Browsers may call this API only from the owner's sites. For local development set
# CORS_ORIGINS=http://localhost:3000 (comma separated list).
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in os.getenv("CORS_ORIGINS", "https://govreason.nikshith.cv").split(",") if o.strip()],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

# Pipeline Singleton
pipeline = GovReasonRAGPipeline(SCHEMES_FILE)
graph_engine = PolicyGraphEngine(pipeline.schemes)
link_recovery = DeadLinkRecoveryEngine()


# --- Request / Response Models ---
class ChatRequest(BaseModel):
    query: str = Field(max_length=2000)
    citizen_context: Optional[CitizenContext] = None


class CompareRequest(BaseModel):
    policy_ids: List[str] = Field(max_length=10)


# --- Endpoints ---

@app.get("/")
@app.get("/health")
@app.get("/api/health")
def health_check():
    return {
        "status": "HEALTHY",
        "service": "GovReasonRAG API",
        "indexed_schemes": len(pipeline.schemes),
        "graph_nodes": len(graph_engine.nodes),
        "indexed_versions": sum(len(s.get("versions", [])) for s in pipeline.schemes),
        "encoded_rules": sum(len(s.get("rules", [])) for s in pipeline.schemes),
        "schemes_with_full_verdict": sum(criteria_encoded(s) for s in pipeline.schemes),
        "dense_retrieval": pipeline.retriever.dense,
        "llm_provider": type(pipeline.llm).__name__,
        "retrieval": "BM25 + BGE-small (RRF)" if pipeline.retriever.dense else "BM25",
        "version": "1.0.0-research"
    }


@app.post("/api/chat", response_model=ExplainableResponse)
def chat_reasoning(req: ChatRequest):
    """
    Main GovReasonRAG reasoning endpoint.
    Executes the 14-stage ECPR state machine.
    """
    if not req.query.strip():
        raise HTTPException(status_code=400, detail="Query cannot be empty.")
    
    response = pipeline.run(req.query, req.citizen_context)
    return response


@app.post("/api/eligibility/check", response_model=ExplainableResponse)
def check_eligibility(context: CitizenContext):
    """
    Structured citizen profile evaluator. Checks the rules of every scheme in the
    catalogue and returns the ones the profile meets.
    """
    query = f"Check overall eligibility for citizen age {context.age or 'N/A'}, income ₹{context.annual_family_income or 'N/A'}, state {context.state or 'All'}."
    response = pipeline.run(query, context, policy_ids=pipeline.matching_policy_ids(context) or None)
    return response


@app.get("/api/policies")
def get_all_policies(min_versions: int = Query(2, ge=2, le=20)):
    """
    Schemes with a recorded version history (at least `min_versions` versions). The whole
    catalogue (13 MB) is not served: the web app ships its own summary file.
    """
    schemes = [s for s in pipeline.schemes if len(s.get("versions", [])) >= min_versions]
    return {
        "count": len(schemes),
        "schemes": schemes
    }


@app.get("/api/policies/{policy_id}")
def get_policy_details(policy_id: str):
    """
    Get deep details of a specific policy.
    """
    scheme = next((s for s in pipeline.schemes if s["id"] == policy_id or s.get("code") == policy_id), None)
    if not scheme:
        raise HTTPException(status_code=404, detail=f"Scheme '{policy_id}' not found.")
    return scheme


@app.get("/api/policies/{policy_id}/versions")
def get_policy_versions(policy_id: str):
    """
    Get the bi-temporal version timeline for a policy.
    """
    timeline = graph_engine.get_version_timeline(policy_id)
    if not timeline:
        raise HTTPException(status_code=404, detail=f"No versions found for policy '{policy_id}'.")
    return {
        "policy_id": policy_id,
        "timeline": timeline
    }


@app.post("/api/policy/compare")
def compare_policies(req: CompareRequest):
    """
    Side-by-side comparison of 2 or more schemes/versions.
    """
    selected = [s for s in pipeline.schemes if s["id"] in req.policy_ids]
    if len(selected) < 2:
        raise HTTPException(status_code=400, detail="Select at least 2 valid schemes for comparison.")
    return {
        "comparison": selected,
        "parameters_compared": ["target_group", "benefits", "current_version", "rules", "required_documents"]
    }


@app.get("/api/evidence/{citation_id}")
def get_citation_evidence(citation_id: str, live: bool = False):
    """
    Retrieve a clause citation. `?live=true` also requests the cited URL to see if it responds.
    """
    found_cit = None
    for s in pipeline.schemes:
        for c in s.get("citations", []):
            if c.get("citation_id") == citation_id:
                found_cit = c
                break
        if found_cit:
            break

    if not found_cit:
        raise HTTPException(status_code=404, detail=f"Citation '{citation_id}' not found.")

    # Validate URL
    url_check = link_recovery.verify_and_recover_url(found_cit["url"], perform_live_check=live)

    return {
        "citation": found_cit,
        "verification": url_check
    }


if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", "8080"))
    # The API has no authentication, so it listens on this machine only unless HOST says otherwise.
    uvicorn.run(app, host=os.getenv("HOST", "127.0.0.1"), port=port)
