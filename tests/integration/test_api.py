"""
HTTP-level checks for the FastAPI app.
"""

import os

os.environ["LLM_PROVIDER"] = "deterministic"

from fastapi.testclient import TestClient

from apps.api.main import app

client = TestClient(app)


def test_profile_check_searches_the_whole_catalogue():
    body = client.post("/api/eligibility/check", json={
        "age": 21, "state": "Telangana", "annual_family_income": 240000, "social_category": "General",
        "location_type": "Urban", "pucca_house_owned": False,
    }).json()
    assert "PMAY_U" in [r["policy_id"] for r in body["results"]]
    assert all(r["decision"] in ("ELIGIBLE", "CONDITIONALLY_ELIGIBLE") for r in body["results"])
    assert all(r["citations"] for r in body["results"])


def test_bad_input_is_rejected():
    assert client.post("/api/chat", json={"query": "  "}).status_code == 400
    assert client.post("/api/chat", json={"query": "x" * 2001}).status_code == 422
    assert client.post("/api/eligibility/check", json={"age": -5}).status_code == 422
    assert client.get("/api/policies/' OR 1=1 --").status_code == 404


def test_removed_endpoints_are_gone():
    assert client.post("/api/ingestion/url", json={"url": "https://x.gov.in", "department": "d"}).status_code == 404
    assert client.post("/api/evaluation/run").status_code == 404
    assert client.get("/api/policies?min_versions=0").status_code == 422


def test_cors_does_not_reflect_unknown_origins():
    headers = client.get("/api/health", headers={"Origin": "https://evil.example"}).headers
    assert "access-control-allow-origin" not in headers
