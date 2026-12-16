"""
Deterministic Decision Engine for GovReasonRAG.
Evaluates the structured output of the Evidence Coverage, Rule Engine, and Conflict Resolver
to assign the authoritative decision state before natural language explanation synthesis.
"""

from typing import List, Dict, Any
from packages.shared_types.models import (
    DecisionStatus,
    DecisionState,
    PolicyEvaluationResult,
    EvidenceCoverage,
    ConflictState,
    Citation,
    IntentType,
    PolicyRule,
    CitizenContext
)


CRITERIA_INCOMPLETE = "Full eligibility criteria are not encoded for this scheme: confirm them on the official portal"


def criteria_encoded(scheme: Dict[str, Any]) -> bool:
    """
    True only when a scheme carries at least two encoded rules and cites something
    other than its one-paragraph myScheme catalogue summary. The bulk import gives
    each scheme one keyword-derived rule (for example "is a student"), which is not
    enough to tell anyone they are eligible.
    """
    cites_source = any(
        "myscheme.gov.in/schemes/" not in c.get("url", "") for c in scheme.get("citations", [])
    )
    return cites_source and len(scheme.get("rules", [])) >= 2


class DecisionEngine:
    def evaluate_decision(
        self,
        intent: IntentType,
        coverage: EvidenceCoverage,
        rule_evaluations: List[Dict[str, Any]],
        conflict_state: ConflictState,
        schemes_meta: List[Dict[str, Any]],
        context: CitizenContext
    ) -> DecisionState:
        # We populate results_by_policy regardless so citizens can view
        # policy-by-policy compliance breakdown even when some fields require clarification.

        policy_results: List[PolicyEvaluationResult] = []
        statuses: List[DecisionStatus] = []

        for eval_res in rule_evaluations:
            pid = eval_res["policy_id"]
            scheme = next((s for s in schemes_meta if s["id"] == pid), {})
            
            # Formulate citations
            citations = []
            for c in scheme.get("citations", []):
                citations.append(Citation(**c))

            # Determine Policy Decision Status
            missing = list(eval_res.get("missing_fields", []))
            if eval_res["has_missing_info"]:
                status = DecisionStatus.INSUFFICIENT_INFORMATION
                conf = 0.5
            elif eval_res["is_eligible"]:
                # If there is a mutual exclusion conflict affecting this scheme
                if conflict_state.conflict_detected and pid in conflict_state.conflicting_policy_ids:
                    status = DecisionStatus.CONDITIONALLY_ELIGIBLE
                    conf = 0.85
                elif not criteria_encoded(scheme):
                    status = DecisionStatus.CONDITIONALLY_ELIGIBLE
                    conf = 0.5
                    missing.append(CRITERIA_INCOMPLETE)
                else:
                    status = DecisionStatus.ELIGIBLE
                    conf = 0.95
            else:
                status = DecisionStatus.INELIGIBLE
                conf = 0.95

            statuses.append(status)
            policy_results.append(
                PolicyEvaluationResult(
                    policy_id=pid,
                    scheme_name=scheme.get("name", pid),
                    decision=status,
                    confidence_score=conf,
                    satisfied_conditions=eval_res.get("satisfied_conditions", []),
                    failed_conditions=eval_res.get("failed_conditions", []),
                    missing_information=missing,
                    required_documents=scheme.get("required_documents", []),
                    target_group=scheme.get("target_group"),
                    benefits_summary=scheme.get("benefits", ""),
                    citations=citations,
                    official_application_url=scheme.get("official_portal")
                )
            )

        # Primary Aggregate Status: the verdict of the best-matching scheme. A pass on
        # another retrieved scheme must not read as a pass on the one asked about.
        # Open questions ("which schemes ...") take the best verdict in the list.
        if not statuses:
            primary = DecisionStatus.INSUFFICIENT_INFORMATION
        elif intent == IntentType.MULTI_POLICY_ELIGIBILITY:
            primary = next(s for s in (
                DecisionStatus.ELIGIBLE,
                DecisionStatus.CONDITIONALLY_ELIGIBLE,
                DecisionStatus.INSUFFICIENT_INFORMATION,
                DecisionStatus.INELIGIBLE
            ) if s in statuses)
        else:
            primary = statuses[0]

        return DecisionState(
            primary_status=primary,
            intent=intent,
            overall_confidence=round(sum(p.confidence_score for p in policy_results) / len(policy_results), 2) if policy_results else 0.0,
            results_by_policy=policy_results,
            coverage=coverage,
            conflict_state=conflict_state,
            missing_citizen_fields=coverage.unmet_critical_parameters
        )
