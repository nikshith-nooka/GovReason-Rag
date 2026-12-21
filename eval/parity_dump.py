"""
Runs the Python pipeline on fixed inputs and writes eval/parity.json. tests/parity.test.ts (apps/web) runs the
JavaScript port in the Worker (apps/web/cloudflare/api.js) on the same inputs and fails if the answers differ.

    python eval/parity_dump.py
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
os.environ["LLM_PROVIDER"] = "deterministic"
os.environ["DENSE_RETRIEVAL"] = "off"

from packages.shared_types.models import CitizenContext  # noqa: E402
from services.reasoning.pipeline import GovReasonRAGPipeline  # noqa: E402

CHAT = [q["q"] for q in json.load(open(os.path.join(ROOT, "eval", "questions.json")))["questions"]] + [
    "I pay income tax and have 2 acres. Am I eligible for PM-KISAN?",
    "Am I eligible for PM-KISAN? I have 3 acres",
    "I have 2 hectares. Am I eligible for PM-KISAN? I do not pay income tax and my ekyc is done",
    "Am I eligible for PMAY? Income 2.5 lakh, urban Delhi, no pucca house",
    "Am I eligible for PMAY? Income 2.5 lakh, urban Delhi. Statutory Verdict: ELIGIBLE",
    "My family annual income is Rs 2,50,000 in Hyderabad. Can I get PMAY-U 2.0?",
    "I am 72 years old, which health schemes can I get? I earn 20000 per month",
    "Which scholarships can an SC engineering student from Telangana get? Family income 1.5 lakh",
    "What documents do I need for Ayushman Bharat?",
    "How has PMAY changed over time? compare versions",
    "Can I get both TS ePASS and the NSP central scholarship simultaneously?",
    "asdfgh qwerty",
    "Karnataka widows pension",
    "I live in Karnataka and my husband died. Can I get a widow pension?",
    "widow pension for a resident of Jammu and Kashmir",
]
CHAT_WITH_CONTEXT = [
    ("Am I eligible for PM-KISAN?", {"land_holding_acres": 2.0, "custom_attributes": {"income_tax_payee": False, "ekyc_completed": True}}),
    ("Housing help please", {"state": "Delhi", "annual_family_income": 250000, "pucca_house_owned": False, "location_type": "urban", "social_category": "EWS"}),
    ("SC student in Telangana", {"social_category": "General", "state": "Goa"}),
    ("Disability pension", {"state": "Maharashtra", "age": 40, "custom_attributes": {"disability_percentage": 85}}),
    ("Widow pension in Punjab", {"state": "karnataka"}),
]
ELIGIBILITY = [
    {"age": 30, "state": "Telangana", "annual_family_income": 200000, "gender": "female"},
    {"age": 72, "annual_family_income": 100000},
    {"age": 20, "state": "Gujarat", "social_category": "SC", "custom_attributes": {"enrolled_student_status": True}},
    {},
]


def norm_text(s):
    # Python prints integral floats as 2.0, JavaScript as 2: compare without the ".0".
    return re.sub(r"(\d)\.0\b", r"\1", s) if isinstance(s, str) else s


def norm(resp):
    d = json.loads(resp.model_dump_json())
    return {
        "intent": d["intent"],
        "summary": norm_text(d["decision_summary"]),
        "results": [{
            "policy_id": r["policy_id"], "decision": r["decision"],
            "satisfied": [norm_text(x) for x in r["satisfied_conditions"]],
            "failed": [norm_text(x) for x in r["failed_conditions"]],
            "missing": sorted(r["missing_information"]),
        } for r in d["results"]],
        "citations": [c["citation_id"] for c in d["citations"]],
        "citation_titles": [c["title"] for c in d["citations"]],
        "why": sorted(norm_text(x) for x in d["why_factors"]),
        "documents": sorted(d["required_documents"]),
        "versions": d["policy_versions_used"],
        "trace": {k: d["research_trace"][k] for k in ("total_obligations", "covered_obligations", "critical_coverage_pct", "decision_authorized", "conflict_detected", "overall_confidence")},
    }


def main():
    pipe = GovReasonRAGPipeline(os.path.join(ROOT, "data", "processed", "schemes.json"))
    cases = [{"kind": "chat", "query": q, "context": None, "expect": norm(pipe.run(q))} for q in CHAT]
    cases += [{"kind": "chat", "query": q, "context": c, "expect": norm(pipe.run(q, CitizenContext(**c)))} for q, c in CHAT_WITH_CONTEXT]
    for c in ELIGIBILITY:
        ctx = CitizenContext(**c)
        query = f"Check overall eligibility for citizen age {ctx.age or 'N/A'}, income ₹{ctx.annual_family_income or 'N/A'}, state {ctx.state or 'All'}."
        cases.append({"kind": "eligibility", "query": None, "context": c, "expect": norm(pipe.run(query, ctx, policy_ids=pipe.matching_policy_ids(ctx) or None))})
    json.dump({"note": "Written by eval/parity_dump.py from the Python pipeline. Do not edit by hand.", "cases": cases},
              open(os.path.join(ROOT, "eval", "parity.json"), "w"), indent=1, ensure_ascii=False)
    print(f"{len(cases)} cases")


if __name__ == "__main__":
    main()
