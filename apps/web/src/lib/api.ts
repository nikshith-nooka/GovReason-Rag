"use client";

import { useEffect, useState } from "react";

export interface CitizenProfile {
  age?: number;
  state?: string;
  district?: string;
  annual_family_income?: number;
  occupation?: string;
  education_level?: string;
  social_category?: string;
  gender?: string;
  disability_status?: boolean;
  land_holding_acres?: number;
  location_type?: string;
  pucca_house_owned?: boolean;
  raw_query?: string;
  [key: string]: any;
}

export interface PolicyVersion {
  policy_id: string;
  version: string;
  effective_date?: string;
}

export interface Citation {
  citation_id?: string;
  title: string;
  clause_text: string;
  version_tag: string;
  section?: string;
  url?: string;
  authority?: string;
}

export interface PolicyVersionRecord {
  version_tag: string;
  published_date?: string;
  effective_from?: string;
  effective_to?: string | null;
  status?: string;
  supersedes?: string;
  source_url?: string;
  income_limit_ews?: number;
  income_limit_lig?: number;
  income_limit_mig?: number;
}

export interface PolicyRecord {
  id: string;
  name: string;
  department: string;
  benefits: string;
  versions: PolicyVersionRecord[];
  citations: Citation[];
}

export interface ApiHealth {
  indexed_schemes: number;
  graph_nodes: number;
  indexed_versions: number;
  encoded_rules: number;
  schemes_with_full_verdict: number;
  dense_retrieval: boolean;
  llm_provider: string;
}

/** The bulk import gave every scheme without a known date this version and date. */
export function isPlaceholderVersion(v: PolicyVersionRecord): boolean {
  return v.version_tag === "v1.0_2023" && v.published_date === "2023-01-01";
}

export const OFFLINE = "You are offline. This part needs the internet: reconnect, then press Retry. Pages you already opened still work.";

/** fetch, with a network failure turned into words. The pages work offline; the API needs the internet. */
export async function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(path, init);
  } catch {
    throw new Error(typeof navigator !== "undefined" && navigator.onLine === false ? OFFLINE : "The API could not be reached. Check your connection, then press Retry.");
  }
}

/** GET JSON from the API. Pass null to skip the request. retry() asks again. */
export function useApi<T>(path: string | null): { data: T | null; error: string | null; retry: () => void } {
  const [state, setState] = useState<{ data: T | null; error: string | null }>({ data: null, error: null });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!path) return;
    let active = true;
    setState({ data: null, error: null });
    apiFetch(path)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`The API answered with status ${res.status}.`))))
      .then((data) => active && setState({ data, error: null }))
      .catch((err) => active && setState({ data: null, error: err.message }));
    return () => {
      active = false;
    };
  }, [path, attempt]);
  return { ...state, retry: () => setAttempt((n) => n + 1) };
}

/** State and union territory names as spelled in the catalogue. */
export const STATES = [
  "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh",
  "Chhattisgarh", "Dadra & Nagar Haveli and Daman & Diu", "Delhi", "Goa", "Gujarat", "Haryana",
  "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep",
  "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Puducherry",
  "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand",
  "West Bengal",
];

/** Label for each API verdict. ELIGIBLE only means that the rules stored here are met. */
export const DECISION_LABEL: Record<SchemeResult["decision"], string> = {
  ELIGIBLE: "Meets encoded rules",
  CONDITIONALLY_ELIGIBLE: "May be eligible",
  INELIGIBLE: "Not eligible",
  INSUFFICIENT_INFORMATION: "More information needed",
};

export interface SchemeResult {
  policy_id: string;
  scheme_name: string;
  decision: "ELIGIBLE" | "INELIGIBLE" | "CONDITIONALLY_ELIGIBLE" | "INSUFFICIENT_INFORMATION";
  target_group?: string;
  benefits_summary?: string;
  satisfied_conditions: string[];
  failed_conditions: string[];
  missing_information?: string[];
  official_application_url?: string;
  citations?: Citation[];
  required_documents?: string[];
}

export interface ResearchTrace {
  [key: string]: any;
  contract_id?: string;
  total_obligations?: number;
  covered_obligations?: number;
  critical_coverage_pct?: number;
  decision_authorized?: boolean;
  conflict_detected?: boolean;
  resolution_strategy?: string;
  overall_confidence?: number;
  llm_provider?: string;
  dense_retrieval?: boolean;
  llm_verbalization?: string;
}

export interface ExplainableResponse {
  query: string;
  /** Set when a Hindi/Telugu question was rewritten into English words by the glossary (cloudflare/indic.js). */
  understood_as?: string;
  intent?: string;
  decision_summary: string;
  results: SchemeResult[];
  why_factors: string[];
  missing_factors?: string[];
  citations: Citation[];
  required_documents: string[];
  next_steps?: string[];
  policy_versions_used: PolicyVersion[];
  research_trace?: ResearchTrace;
}

// Turns an API error body into a sentence. FastAPI sends { detail: string } or { detail: [{ loc, msg }] }.
async function errorText(res: Response): Promise<string> {
  const detail = await res.json().then((b) => b.detail, () => null);
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail.map((d) => `${String(d.loc?.at(-1) ?? "input").replace(/_/g, " ")}: ${d.msg}`).join("; ");
  }
  return `The API answered with status ${res.status}.`;
}

export async function chatWithAssistant(
  query: string,
  profile: CitizenProfile = {}
): Promise<ExplainableResponse> {
  const res = await apiFetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      query,
      citizen_context: {
        raw_query: query,
        ...profile,
      },
    }),
  });
  if (!res.ok) throw new Error(await errorText(res));
  return res.json();
}

export async function checkStructuredEligibility(
  profile: CitizenProfile
): Promise<ExplainableResponse> {
  const query = `Evaluate overall scheme eligibility for citizen in ${profile.state || 'India'}, age ${profile.age || 'unspecified'}, income ₹${profile.annual_family_income || 'unspecified'}, occupation ${profile.occupation || 'unspecified'}.`;
  const res = await apiFetch("/api/eligibility/check", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      raw_query: query,
      ...profile,
    }),
  });
  if (!res.ok) throw new Error(await errorText(res));
  return res.json();
}

export interface LifeEventAnswer {
  event: string;
  event_label: string;
  assumed: { detail: string; value: unknown }[];
  total: number;
  offset: number;
  page_size: number;
  answer: ExplainableResponse | null;
  how: string;
}

/** Schemes a life event opens (written rules over catalogue fields), each checked by the stored rules. */
export async function checkLifeEvent(event: string, profile: CitizenProfile, offset = 0): Promise<LifeEventAnswer> {
  const res = await apiFetch("/api/life-event", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ event, citizen_context: profile, offset }),
  });
  if (!res.ok) throw new Error(await errorText(res));
  return res.json();
}

export interface WhatIfAnswer {
  changed: string;
  value: unknown;
  before: number;
  after: number;
  opened_total: number;
  closed_total: number;
  opened: { policy_id: string; scheme_name: string; jurisdiction: string }[];
  closed: { policy_id: string; scheme_name: string; jurisdiction: string }[];
}

/** The same person with one detail changed: which schemes open and which close (same rules as everywhere). */
export async function whatIf(profile: CitizenProfile, detail: string, value: unknown): Promise<WhatIfAnswer> {
  const res = await apiFetch("/api/what-if", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ citizen_context: profile, detail, value }),
  });
  if (!res.ok) throw new Error(await errorText(res));
  return res.json();
}
