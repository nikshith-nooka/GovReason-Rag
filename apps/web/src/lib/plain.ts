// Plain words for the catalogue's detail names (rule parameters), for people, not programmers.
export const DETAIL_LABEL: Record<string, string> = {
  age: "your age",
  annual_family_income: "your family's income in a year",
  state: "your state",
  residence_in_scheme_area: "whether you live in the scheme's area",
  social_category: "your category (SC, ST, OBC, EWS)",
  gender: "your gender",
  location_type: "village or town",
  pucca_house_owned: "whether you own a pucca house",
  land_holding_acres: "how much land you own",
  indian_citizen_status: "whether you are an Indian citizen",
  enrolled_student_status: "whether you are studying now",
  engaged_in_farming_or_cultivation: "whether you farm",
  disability_percentage: "your disability percentage (on the certificate)",
  income_tax_payee: "whether you pay income tax",
  ekyc_completed: "whether your eKYC is done",
  education_level: "your education",
  eligibility_rules: "the scheme's rules (none are stored)",
};

/** "annual_family_income" -> "your family's income in a year"; unknown names lose their underscores. */
export const detailLabel = (p: string) => DETAIL_LABEL[p] ?? p.replace(/_/g, " ");

/** Label for each API verdict. ELIGIBLE only means that the rules stored here are met. */
export const DECISION_LABEL: Record<"ELIGIBLE" | "INELIGIBLE" | "CONDITIONALLY_ELIGIBLE" | "INSUFFICIENT_INFORMATION", string> = {
  ELIGIBLE: "Meets encoded rules",
  CONDITIONALLY_ELIGIBLE: "May be eligible",
  INELIGIBLE: "Not eligible",
  INSUFFICIENT_INFORMATION: "More information needed",
};

/** The steps of the eligibility check (its page and the home page use the same names). */
export const ELIGIBILITY_STEPS = ["About you", "Money", "Home", "Results"] as const;

/** "Section 3.1 - Income: annual_family_income (250000.0) <= threshold (900000)" -> the clause, and what was compared
 *  in plain words. Nothing is added to what the API returned. */
export function splitRule(raw: string): { name: string; detail: string } {
  const text = raw.replace(/^\[.*?\]\s*/, "");
  const cut = text.lastIndexOf(": ");
  if (cut === -1) return { name: text, detail: "" };
  const detail = text.slice(cut + 2)
    .replace(/(\d+)\.0\b/g, "$1")
    .replace(/\s*\((.+?)\) <= threshold \((.+?)\)/, ": $1, limit $2")
    .replace(/\s*\((.+?)\) >= threshold \((.+?)\)/, ": $1, minimum $2")
    .replace(/ matches '(.+?)'/, (_m, v) => `: ${v === "False" ? "no" : v === "True" ? "yes" : v}`)
    .replace(/\b\d{4,}\b/g, (n) => Number(n).toLocaleString("en-IN"))
    .replace(/_/g, " ");
  return { name: text.slice(0, cut), detail };
}
