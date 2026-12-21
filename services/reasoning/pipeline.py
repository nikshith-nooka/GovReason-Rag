"""
Master GovReasonRAG Pipeline.
Implements the 14-stage Evidence-Contracted Policy Reasoning (ECPR) workflow.
"""

import json
import re
from typing import Dict, Any, List, Optional, Tuple

from packages.shared_types.models import (
    CitizenContext,
    IntentType,
    DecisionState,
    DecisionStatus,
    ExplainableResponse,
    PolicyRule,
    PolicyEvaluationResult,
    Citation,
    AuthorityTier
)
from services.reasoning.contract_builder import EvidenceContractBuilder, scheme_rules
from services.reasoning.coverage_engine import EvidenceCoverageEngine
from services.reasoning.rule_engine import PolicyRuleEngine
from services.reasoning.version_validator import PolicyVersionValidator
from services.reasoning.conflict_resolver import ConflictResolver
from services.reasoning.decision_engine import DecisionEngine, criteria_encoded
from services.reasoning.dead_link_recovery import DeadLinkRecoveryEngine
from services.retrieval.hybrid_retriever import HybridRetriever
from services.policy_graph.graph_engine import PolicyGraphEngine
from packages.config.llm_provider import DeterministicPolicyLLM, get_llm_provider


class GovReasonRAGPipeline:
    def __init__(self, schemes_data_path: Optional[str] = None):
        if schemes_data_path:
            with open(schemes_data_path, "r", encoding="utf-8") as f:
                raw = json.load(f)
                self.schemes = raw.get("schemes", [])
            # Most citations link to a myScheme summary page but were titled "Government Gazette".
            # Say what they are.
            for s in self.schemes:
                for c in s.get("citations", []):
                    if "myscheme.gov.in" in c.get("url", ""):
                        c["title"] = f"myScheme summary page: {s['name']}"
                    elif c.get("url", "").rstrip("/") == "https://www.india.gov.in":
                        c["title"] = f"National Portal home page (not a scheme document): {s['name']}"
        else:
            self.schemes = []

        # Initialize Sub-Engines
        self.contract_builder = EvidenceContractBuilder(self.schemes)
        self.coverage_engine = EvidenceCoverageEngine()
        self.rule_engine = PolicyRuleEngine()
        self.version_validator = PolicyVersionValidator(self.schemes)
        self.conflict_resolver = ConflictResolver(self.schemes)
        self.decision_engine = DecisionEngine()
        self.link_recovery = DeadLinkRecoveryEngine()
        self.graph_engine = PolicyGraphEngine(self.schemes)
        self.llm = get_llm_provider()

        # State names used by the catalogue, for reading "from <state>" in a query
        areas = {re.sub(r"\s*\(.*", "", s.get("jurisdiction") or "").strip() for s in self.schemes}
        self.state_names = {a.lower(): a for a in areas if a and "States" not in a and not a.startswith("All India")}
        # Any mention of a state, longest name first (for ranking only; see _retrieve)
        self.state_mention_re = re.compile(
            r"\b(" + "|".join(re.escape(n) for n in sorted(self.state_names, key=len, reverse=True)) + r")\b"
        ) if self.state_names else None

        # Build corpus for hybrid retrieval
        corpus = []
        for s in self.schemes:
            corpus.append({
                "id": s["id"],
                "title": s["name"],
                "text": f"{s['name']}. Department: {s['department']}. Target: {s['target_group']}. Benefits: {s['benefits']}. Jurisdiction: {s['jurisdiction']}."
            })
        self.retriever = HybridRetriever(corpus)
        self.area_of = {s["id"]: re.sub(r"\s*\(.*", "", s.get("jurisdiction") or "", flags=re.S).strip() for s in self.schemes}

    def extract_context_and_intent(self, query: str, provided_context: Optional[CitizenContext] = None) -> Tuple[IntentType, CitizenContext]:
        # Details given in the structured context always win over words in the query.
        ctx = provided_context.model_copy(deep=True) if provided_context else CitizenContext(raw_query=query)
        q_lower = query.lower()

        if ctx.state and ctx.state.strip().lower() in ("all india", "all", "india"):
            ctx.state = None

        # Extract Age ("5 years of experience" is not an age)
        age_match = re.search(
            r"\b(\d{1,3})[- ]*(?:years?|yrs?)[- ]*old\b|\b(\d{1,3})\s*yo\b|\bage[d]?(?: is| of|:)?\s*(\d{1,3})\b"
            r"|\b(?:i am|i'm|he is|she is|(?:father|mother) is)\s+(?:now |a )?(\d{1,3})\b(?![\d,.]*\s*(?:lakh|lac|k\b|acre|%))",
            q_lower
        )
        if age_match and ctx.age is None:
            age = int(next(g for g in age_match.groups() if g))
            if age <= 125:
                ctx.age = age

        if ctx.annual_family_income is None:
            ctx.annual_family_income = self._extract_annual_income(q_lower)

        # Extract land holding
        acres_match = re.search(r"(\d+(?:\.\d+)?)\s*(acre|hectare)s?\b", q_lower)
        if acres_match and ctx.land_holding_acres is None:
            ctx.land_holding_acres = float(acres_match.group(1)) * (2.471 if acres_match.group(2) == "hectare" else 1)

        # Extract Category. Whole words only: "sc" is inside "scheme" and "st" inside "state".
        if ctx.social_category is None:
            for category, pattern in (
                ("EWS", r"\bews\b|economically weaker"),
                ("SC", r"\bsc\b(?!\s*/\s*st)|scheduled caste"),
                ("ST", r"(?<!sc/)(?<!sc / )\bst\b|scheduled tribe"),
                ("OBC", r"\bobc\b"),
            ):
                if re.search(pattern, q_lower):
                    ctx.social_category = category
                    break

        # Extract Location
        if ctx.location_type is None:
            if re.search(r"\b(?:rural|village|gram panchayat)\b", q_lower):
                ctx.location_type = "rural"
            elif re.search(r"\b(?:urban|city|town)\b", q_lower):
                ctx.location_type = "urban"

        # Extract Pucca House
        if ctx.pucca_house_owned is None:
            if re.search(r"\b(?:no|without)\s+(?:a\s+)?(?:pucca\s+)?house\b|\bno pucca\b|(?:don't|do not|doesn't|does not)\s+(?:own|have)\s+(?:a|any)?\s*(?:\w+\s+)?(?:house|home|dwelling)\b|\brented (?:house|home|flat|room)\b", q_lower):
                ctx.pucca_house_owned = False
            elif re.search(r"\bown(?:s)?\s+(?:a|one)?\s*(?:\w+\s+)?(?:pucca|concrete)\b|\bown(?:s)? a (?:\w+\s+)?house\b", q_lower):
                ctx.pucca_house_owned = True

        # Extract Taxpayer status (rule parameter: income_tax_payee)
        if "income_tax_payee" not in ctx.custom_attributes:
            if re.search(r"(?:don't|do not|doesn't|does not|never|not)\s+(?:pay|paid|an?)\s*(?:any )?income[- ]tax", q_lower):
                ctx.custom_attributes["income_tax_payee"] = False
            elif re.search(r"\b(?:pay|pays|paid|paying)\s+(?:\w+\s+)?income[- ]tax\b|\bincome[- ]tax[- ]pay(?:er|ee)\b", q_lower):
                ctx.custom_attributes["income_tax_payee"] = True

        # Extract eKYC status (rule parameter: ekyc_completed)
        if "ekyc_completed" not in ctx.custom_attributes and "kyc" in q_lower:
            if re.search(r"(?:not|n't|never|yet to)\b[^.,;]{0,20}\be-?kyc\b|\be-?kyc\b[^.,;]{0,12}\b(?:not|pending|incomplete)\b", q_lower):
                ctx.custom_attributes["ekyc_completed"] = False
            elif re.search(r"\b(?:completed|done|finished)\s+(?:my\s+)?e-?kyc\b|(?<!is )(?<!if )\be-?kyc\s+(?:is\s+|has been\s+)?(?:completed|done)\b", q_lower):
                ctx.custom_attributes["ekyc_completed"] = True

        # Extract State / Domicile
        if ctx.state is None:
            if "hyderabad" in q_lower:
                ctx.state = "Telangana"
            else:
                # "in/from <state>" only: a state inside a scheme name is not a residence.
                state_match = re.search(
                    r"\b(?:in|from|of)\s+(?:urban\s+|rural\s+|coastal\s+)?(" + "|".join(map(re.escape, self.state_names)) + r")\b", q_lower
                ) if self.state_names else None
                if state_match:
                    ctx.state = self.state_names[state_match.group(1)]

        # Extract Education ("student" alone says nothing about the level)
        if ctx.education_level is None:
            if re.search(r"\b(?:engineering|b\.?tech)\b", q_lower):
                ctx.education_level = "Engineering"
            elif re.search(r"\bcollege\b", q_lower):
                ctx.education_level = "Graduation"

        # Determine Intent
        if "compare" in q_lower or "difference" in q_lower or re.search(r"\bvs\b", q_lower):
            intent = IntentType.POLICY_COMPARISON
        elif "document" in q_lower or "certificate" in q_lower:
            intent = IntentType.DOCUMENT_REQUIREMENT
        elif "timeline" in q_lower or "changed" in q_lower or "version" in q_lower or "amend" in q_lower:
            intent = IntentType.POLICY_TIMELINE_EVOLUTION
        elif "both" in q_lower or "simultaneously" in q_lower or "conflict" in q_lower:
            intent = IntentType.CONFLICT_VERIFICATION
        elif "what if" in q_lower or "increase" in q_lower:
            intent = IntentType.COUNTERFACTUAL_CHECK
        else:
            open_question = re.search(r"\b(?:which|what)\b.{0,40}\b(?:schemes|scholarships|benefits)\b|\boverall eligibility\b", q_lower)
            intent = IntentType.MULTI_POLICY_ELIGIBILITY if open_question else IntentType.ELIGIBILITY_CHECK

        return intent, ctx

    @staticmethod
    def _extract_annual_income(q_lower: str) -> Optional[float]:
        """Annual income in rupees, or None. Only amounts tied to an income word count: a loan amount is not income."""
        amount = r"(?:₹|\brs\.?|\binr)?\s*(\d[\d,]*(?:\.\d+)?)\s*(crores?|cr|lakhs?|lacs?|l|thousand|k)?\b"
        word = r"(?:income|earn(?:s|ing|ings)?|salary)\b(?!\s*tax)"
        match = re.search(word + r"[^\d]{0,40}?" + amount, q_lower) or re.search(amount + r"[^\d]{0,25}?" + word, q_lower)
        if not match:
            return None
        number, unit = match.group(1), match.group(2) or ""
        factor = 1e7 if unit.startswith("cr") else 1e5 if unit.startswith("l") else 1e3 if unit else 1
        value = float(number.replace(",", "")) * factor
        if value < 1000:  # an age or a count, not an income
            return None
        nearby = q_lower[max(0, match.start() - 12):match.end() + 15]
        return value * 12 if re.search(r"month|\bpm\b", nearby) else value

    def matching_policy_ids(self, context: CitizenContext, limit: int = 8) -> List[str]:
        """Schemes whose encoded rules the profile meets, best-encoded first. Checks the whole catalogue."""
        matches = []
        for s in self.schemes:
            rules = [PolicyRule(**r) for r in scheme_rules(s)]
            if self.rule_engine.evaluate_scheme_rules(s["id"], rules, context)["is_eligible"]:
                matches.append(s)
        matches.sort(key=lambda s: (not criteria_encoded(s), -len(s["rules"])))
        return [s["id"] for s in matches[:limit]]

    def ranking_state(self, query: str, context: CitizenContext) -> Optional[str]:
        """The state the answer is for: the citizen's state, else the first state named anywhere in the query."""
        if context.state:
            return self.state_names.get(context.state.strip().lower())
        m = self.state_mention_re.search(query.lower()) if self.state_mention_re else None
        return self.state_names[m.group(1)] if m else None

    def _retrieve(self, query: str, context: CitizenContext, top_k: int = 4) -> List[str]:
        """BM25 top 4, after dropping schemes of a different single state when the state is known.
        All-India and multi-state schemes are kept. A Karnataka question no longer gets a Chandigarh scheme first."""
        state = self.ranking_state(query, context)
        if not state:
            return [item["doc"]["id"] for item in self.retriever.retrieve_hybrid(query, top_k=top_k)]
        # ponytail: fixed pool of 50; a state with no match in the top 50 falls back to All-India schemes only
        pool = self.retriever.retrieve_hybrid(query, top_k=50)
        keep = []
        for item in pool:
            area = self.area_of.get(item["doc"]["id"], "")
            if area.lower() not in self.state_names or area == state:
                keep.append(item["doc"]["id"])
        return keep[:top_k]

    def run(
        self,
        query: str,
        provided_context: Optional[CitizenContext] = None,
        policy_ids: Optional[List[str]] = None
    ) -> ExplainableResponse:
        """Answer a query. `policy_ids` skips retrieval and evaluates exactly those schemes."""
        # Stage 1 & 2: Intent & Context Extraction
        intent, context = self.extract_context_and_intent(query, provided_context)

        # Stage 3: Target Policy Identification & Hybrid Retrieval
        target_policy_ids = [] if policy_ids else self._retrieve(query, context)

        # A scheme named in the query goes first, because the first result carries the verdict.
        # Topic words only add candidates at the end.
        q_lower = query.lower()
        named = [pid for pid, pattern in (
            ("PMAY_G", r"\bpmay[- ]?g\b|\bpmay gramin\b|awas yojana gramin"),
            ("PMAY_U", r"\bpmay\b(?![- ]?g(?:ramin)?\b)|\bawas yojana\b(?! gramin)"),
            ("TS_EPASS_POSTMETRIC", r"\bepass\b"),
            ("PM_KISAN", r"\bpm[- ]?kisan\b|kisan samman"),
            ("PM_JAY", r"\bayushman bharat\b|\bpm[- ]?jay\b"),
        ) if re.search(pattern, q_lower)]
        topical = [pid for pid, pattern in (
            ("PMAY_U", r"\bhousing\b"),
            ("TS_EPASS_POSTMETRIC", r"\bscholarships?\b|\bstudents?\b"),
            ("NSP_CSSS", r"\bscholarships?\b|\bstudents?\b"),
            ("PM_KISAN", r"\bfarmers?\b"),
            ("PM_JAY", r"\bhealth\b"),
        ) if re.search(pattern, q_lower)]
        known_ids = {s["id"] for s in self.schemes}
        target_policy_ids = policy_ids or [
            pid for pid in dict.fromkeys(named + target_policy_ids + topical) if pid in known_ids
        ]

        # Stage 4: Build Evidence Contract
        contract = self.contract_builder.build_contract(query, intent, target_policy_ids, context)

        # Stage 5 & 6: Source & Version Validation
        version_validations = {}
        for pid in target_policy_ids:
            active_ver = self.version_validator.get_active_version(pid)
            version_validations[pid] = active_ver

        # Stage 7 & 8: Evidence Coverage Assessment
        coverage = self.coverage_engine.calculate_coverage(contract)

        # Stage 9: Policy Rule Reasoning
        rule_evaluations = []
        for pid in target_policy_ids:
            scheme = next((s for s in self.schemes if s["id"] == pid), None)
            if scheme:
                rules = []
                for r in scheme_rules(scheme):
                    rules.append(PolicyRule(**r))
                eval_res = self.rule_engine.evaluate_scheme_rules(pid, rules, context)
                rule_evaluations.append(eval_res)

        # Stage 10: Conflict Resolution
        conflict_state = self.conflict_resolver.detect_and_resolve(target_policy_ids, context)

        # Stage 11: Deterministic Decision Engine
        decision_state = self.decision_engine.evaluate_decision(
            intent=intent,
            coverage=coverage,
            rule_evaluations=rule_evaluations,
            conflict_state=conflict_state,
            schemes_meta=self.schemes,
            context=context
        )

        # Stage 12, 13, 14: Explainable Response Synthesis
        why_factors = []
        missing_factors = []
        citations: List[Citation] = []
        required_docs = set()
        next_steps = []

        for p_res in decision_state.results_by_policy:
            why_factors.extend([f"[{p_res.scheme_name}] {c}" for c in p_res.satisfied_conditions])
            if p_res.failed_conditions:
                why_factors.extend([f"[{p_res.scheme_name} Disqualification] {c}" for c in p_res.failed_conditions])
            missing_factors.extend([f"[{p_res.scheme_name}] {m}" for m in p_res.missing_information])
            citations.extend(p_res.citations)
            required_docs.update(p_res.required_documents)
            if p_res.official_application_url:
                next_steps.append(f"Apply directly on official portal: {p_res.official_application_url}")

        if conflict_state.conflict_detected:
            why_factors.append(f"Statutory Note: {conflict_state.explanation}")

        # The summary is built from the decision state only. An LLM may add wording, never a verdict.
        summary = self._summarise(intent, decision_state, version_validations)

        # Optional LLM wording
        sat_str = ", ".join(why_factors[:3]) if why_factors else "None"
        mis_str = ", ".join(missing_factors[:3]) if missing_factors else "None"
        llm_prompt = f"Citizen Query: {query}\nStatutory Verdict: {decision_state.primary_status.value}\nSatisfied Factors: {sat_str}\nMissing Factors: {mis_str}\n\nWrite a helpful 2-sentence explanation to the citizen strictly based on the verified facts."
        try:
            verbalization = self.llm.generate(
                prompt=llm_prompt,
                system_prompt="You are GovReasonRAG, an Indian civic information assistant. Provide a concise, polite citizen explanation strictly conforming to the verified facts."
            ).strip()
        except Exception:
            verbalization = None
        if verbalization and not isinstance(self.llm, DeterministicPolicyLLM):
            # Drop wording that claims eligibility the rules did not establish.
            claims_eligible = re.search(r"\b(?:you|he|she|they) (?:are|is|do|does|would|will|may)? ?(?:be )?(?:fully |likely |indeed )?(?:eligible|qualify|qualifies)\b", verbalization, re.I)
            if decision_state.primary_status == DecisionStatus.ELIGIBLE or not claims_eligible:
                summary += f"\n{verbalization}"

        return ExplainableResponse(
            query=query,
            intent=intent,
            decision_summary=summary,
            results=decision_state.results_by_policy,
            why_factors=why_factors,
            missing_factors=missing_factors,
            policy_versions_used=[{"policy_id": k, "version": v.get("version_tag", "active")} for k, v in version_validations.items() if v],
            citations=citations,
            next_steps=list(set(next_steps)),
            required_documents=list(required_docs),
            research_trace={
                "contract_id": contract.contract_id,
                "total_obligations": coverage.total_obligations,
                "covered_obligations": coverage.covered_obligations,
                "critical_coverage_pct": coverage.critical_coverage_percentage,
                "decision_authorized": decision_state.primary_status in (DecisionStatus.ELIGIBLE, DecisionStatus.INELIGIBLE),
                "conflict_detected": conflict_state.conflict_detected,
                "resolution_strategy": conflict_state.resolution_strategy,
                "overall_confidence": decision_state.overall_confidence,
                "llm_provider": type(self.llm).__name__,
                "dense_retrieval": self.retriever.dense,
                "llm_verbalization": verbalization
            }
        )

    @staticmethod
    def _summarise(intent: IntentType, decision_state: DecisionState, versions: Dict[str, Any]) -> str:
        if not decision_state.results_by_policy:
            return "No scheme in the catalogue matches this question, so no eligibility decision was made. Try naming a scheme, a state or the kind of help you need."

        top = decision_state.results_by_policy[0]
        if intent == IntentType.DOCUMENT_REQUIREMENT and top.required_documents:
            return f"Documents listed for {top.scheme_name}: {'; '.join(top.required_documents)}. Check the official portal before applying."
        if intent in (IntentType.POLICY_COMPARISON, IntentType.POLICY_TIMELINE_EVOLUTION):
            version = versions.get(top.policy_id) or {}
            return (
                f"The version of {top.scheme_name} in force in this catalogue is {version.get('version_tag', 'unknown')}, "
                f"effective from {version.get('effective_from', 'an unrecorded date')}. "
                "The catalogue does not hold the full text of each version, so a clause-by-clause comparison is not available here."
            )

        status = decision_state.primary_status
        same_verdict = [r for r in decision_state.results_by_policy if r.decision == status]
        top, names = same_verdict[0], ", ".join(r.scheme_name for r in same_verdict)
        if status == DecisionStatus.ELIGIBLE:
            return f"The details you gave meet every rule encoded for: {names}. The administering department makes the final decision."
        if status == DecisionStatus.CONDITIONALLY_ELIGIBLE:
            return f"You may be eligible for: {names}. Some conditions could not be checked here, so confirm the full criteria on the official portal before applying."
        if status == DecisionStatus.INSUFFICIENT_INFORMATION:
            needed = ", ".join(m.replace("_", " ") for m in sorted(set(top.missing_information)))
            return f"Not enough information to decide on {top.scheme_name}. Please provide: {needed}."
        return f"The details you gave do not meet a mandatory rule of {top.scheme_name}: {'; '.join(top.failed_conditions)}."
