// One document plan for many schemes, and which of them can be taken together. Both read only what the catalogue
// stores for the matched schemes (required_documents, benefits text, target group, citations) and five hand-written
// notes; nothing is guessed. Where nothing is stored, the answer says "not verified".
import type { SchemeResult } from "./api";

// Spellings in the catalogue -> one name, and whether it is a certificate an office issues. First match wins,
// except "Domicile / Category ..." which asks for both.
const CANON: [RegExp, string, boolean][] = [
  [/caste|category/i, "Caste or category certificate", true],
  [/income/i, "Income certificate", true],
  [/disab|widow|fisher/i, "Disability, widow or other status certificate", true],
  [/domicile|residen|\bprc\b/i, "Proof of residence (or domicile certificate)", false],
  [/npci|linked (?:with|to) (?:npci|aadhaar)|aadhaar[^,]*linked to bank/i, "Bank account linked to Aadhaar (NPCI)", false],
  [/bank|passbook|dbt/i, "Bank account passbook", false],
  [/aadhaar/i, "Aadhaar card", false],
  [/\bration\b/i, "Ration card", false],
  [/birth|age proof/i, "Age proof (birth certificate)", false],
];
const CERT = new Map(CANON.map(([, n, c]) => [n, c]));

/** The plain name(s) for one catalogue spelling. */
export function canonicalDocuments(raw: string): string[] {
  if (/domicile|residen/i.test(raw) && /caste|category/i.test(raw)) return [CANON[0][1], CANON[3][1]];
  return [CANON.find(([re]) => re.test(raw))?.[1] ?? raw.trim()];
}

export interface PlannedDocument {
  name: string;
  /** Issued by an office (a certificate): get these first, other applications ask for them. */
  certificate: boolean;
  schemes: string[];
  spellings: string[];
}

/** Documents of all the schemes, merged. Certificates first, then by how many schemes each unlocks. */
export function documentPlan(results: Pick<SchemeResult, "scheme_name" | "required_documents">[]): PlannedDocument[] {
  const by = new Map<string, PlannedDocument>();
  for (const r of results) {
    for (const raw of r.required_documents ?? []) for (const name of canonicalDocuments(raw)) {
      const d = by.get(name) ?? { name, certificate: CERT.get(name) ?? /certificate/i.test(name), schemes: [], spellings: [] };
      if (!d.schemes.includes(r.scheme_name)) d.schemes.push(r.scheme_name);
      if (!d.spellings.includes(raw)) d.spellings.push(raw);
      by.set(name, d);
    }
  }
  return [...by.values()].sort((a, b) => Number(b.certificate) - Number(a.certificate) || b.schemes.length - a.schemes.length || a.name.localeCompare(b.name));
}

/** The document that unlocks the most schemes (ties: the first by name). */
export const mostUseful = (plan: PlannedDocument[]) =>
  [...plan].sort((a, b) => b.schemes.length - a.schemes.length || a.name.localeCompare(b.name))[0] ?? null;

export type CombineStatus = "cannot" | "may-not" | "can" | "not-verified";
export interface CombineRow {
  schemes: string[];
  status: CombineStatus;
  why: string;
  source: { label: string; url?: string } | null;
}

// The pair notes among the five hand-written notes of cloudflare/api.js (conflicts()), by scheme id. The fifth
// (PMAY-U and owning a pucca house) is about one scheme and a detail, not a pair, so it is not here. Their clause
// numbers were never checked against the source documents, so they are shown as "not verified".
const NOTES: { ids: [string, string]; why: string }[] = [
  { ids: ["TS_EPASS_POSTMETRIC", "NSP_CSSS"], why: "A hand-written note says a student cannot draw both scholarships." },
  { ids: ["NSP_CSSS", "NMMSS_SCHOLARSHIP"], why: "A hand-written note says two Central merit scholarships cannot be drawn together." },
  { ids: ["TS_GRUHA_JYOTHI", "PM_SURYA_GHAR"], why: "A hand-written note says rooftop-solar net-metering bills must be settled before the Gruha Jyothi zero bill applies." },
  { ids: ["PMEGP_LOAN", "PMMY_MUDRA"], why: "A hand-written note says PMEGP subsidy is not given for a unit already financed under MUDRA." },
];

const EXCLUDES = /[^.]*(?:\bnot\s+(?:be\s+)?(?:availing|receiving|getting|drawing|in receipt of|a beneficiary)|should not have (?:availed|received)|cannot avail|\bno other (?:scholarship|pension|scheme))[^.]*\.?/i;
// "Can be combined" only when the sentence names another scheme, scholarship, subsidy or yojana as the thing added
// to. Over the catalogue this matches 2 records (CMSS, CMSRCIS); the looser pattern matched 14, most describing the
// scheme's own benefit ("an additional amount, in addition to the pension"). Those go to "Not verified", quoted.
const ADDS = /[^.]*\b(?:in addition to|along with (?:any |all )?other|over and above)\s+(?:any |the |all )?(?:other |existing )?[^.]{0,40}?(?:schemes?\b|scholarships?\b|subsid|yojana)[^.]*\.?/i;
const ADDS_LOOSE = /[^.]*\b(?:in addition to|along with (?:any|other)|over and above)\b[^.]*\.?/i;

/** Pairs that can or cannot be combined, each with its source; everything else is one "not verified" row. */
export function combineTable(results: Pick<SchemeResult, "policy_id" | "scheme_name" | "benefits_summary" | "target_group" | "citations">[]): CombineRow[] {
  const rows: CombineRow[] = [];
  const name = new Map(results.map((r) => [r.policy_id, r.scheme_name]));
  for (const n of NOTES) {
    if (n.ids.every((id) => name.has(id))) rows.push({ schemes: n.ids.map((id) => name.get(id)!), status: "cannot", why: `${n.why} Not verified against a source document.`, source: null });
  }
  for (const r of results) {
    const text = `${r.benefits_summary ?? ""} ${r.target_group ?? ""}`;
    const cite = r.citations?.[0];
    const source = cite ? { label: cite.title, url: cite.url } : { label: "Catalogue record" };
    const ex = text.match(EXCLUDES), add = text.match(ADDS), loose = text.match(ADDS_LOOSE);
    if (ex) rows.push({ schemes: [r.scheme_name], status: "may-not", why: `Its text says: "${ex[0].trim()}"`, source });
    else if (add) rows.push({ schemes: [r.scheme_name], status: "can", why: `Its text says: "${add[0].trim()}"`, source });
    else if (loose) rows.push({ schemes: [r.scheme_name], status: "not-verified", why: `Its text says: "${loose[0].trim()}" This may be about the scheme's own benefit, not about other schemes.`, source });
  }
  const covered = new Set(rows.flatMap((r) => r.schemes));
  const rest = results.map((r) => r.scheme_name).filter((n) => !covered.has(n));
  if (rest.length > 1) rows.push({ schemes: rest, status: "not-verified", why: "Nothing in the catalogue says whether these can be taken together. Ask the office, or check each scheme's official page.", source: null });
  return rows;
}
