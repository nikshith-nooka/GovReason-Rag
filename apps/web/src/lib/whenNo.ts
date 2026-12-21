// When the answer is no: the failed rule in plain words, and fixed drafts (no language model) for a grievance and
// an RTI request the person can copy. Portals named here were fetched and checked on 21 December 2026:
//   https://pgportal.gov.in/  "CPGRAMS-Home": "a single portal connected to all the Ministries/Departments of
//                              Government of India and States"
//   https://rtionline.gov.in/ "RTI Online": "Please do not file RTI applications through this portal for the public
//                              authorities under the State Governments, including Government of NCT Delhi."
import { detailLabel } from "./plain";

export const CPGRAMS_URL = "https://pgportal.gov.in/";
export const RTI_ONLINE_URL = "https://rtionline.gov.in/";

const MONEY = /income|amount|loan/;
function show(param: string, raw: string): string {
  const v = raw.trim().replace(/^'|'$/g, "").replace(/^₹/, "").replace(/,/g, "");
  if (v === "True") return "yes";
  if (v === "False") return "no";
  if (MONEY.test(param) && /^\d+(\.\d+)?$/.test(v)) return `₹${Math.round(Number(v)).toLocaleString("en-IN")}`;
  if (/^\d+\.0$/.test(v)) return v.slice(0, -2);
  return v;
}

/**
 * One failed rule from the API ("Clause: annual_family_income (300000.0) exceeds threshold (250000)") in plain
 * words. Text it does not recognise is returned as it came, without the clause.
 */
export function plainRule(failed: string): string {
  // The clause comes first ("Section 2 - Income: annual_family_income (...) ..."); the rule text starts at a detail name.
  const why = failed.match(/(?:^|: )([a-z][a-z0-9_]* [\s\S]*)$/)?.[1] ?? (failed.includes(": ") ? failed.slice(failed.lastIndexOf(": ") + 2) : failed);
  let m: RegExpMatchArray | null;
  if ((m = why.match(/^annual_family_income \(₹([\d,]+)\) exceeds EWS ceiling of ₹([\d,]+)/)))
    return `Your family income (${show("income", m[1])}) is above the limit for the EWS group (${show("income", m[2])}).`;
  if ((m = why.match(/^(\w+) \((.*)\) exceeds threshold \((.*)\)$/)))
    return `${cap(detailLabel(m[1]))} (${show(m[1], m[2])}) is above this scheme's limit (${show(m[1], m[3])}).`;
  if ((m = why.match(/^(\w+) \((.*)\) is below minimum requirement \((.*)\)$/)))
    return `${cap(detailLabel(m[1]))} (${show(m[1], m[2])}) is below this scheme's minimum (${show(m[1], m[3])}).`;
  if ((m = why.match(/^(\w+) \((.*)\) does not satisfy > (.*)$/)))
    return `${cap(detailLabel(m[1]))} (${show(m[1], m[2])}) must be more than ${show(m[1], m[3])}.`;
  if ((m = why.match(/^(\w+) \('(.*)'\) does not match required '(.*)'$/))) {
    if (m[1] === "state") return `This scheme is only for people living in ${m[3]}; you gave ${m[2]}.`;
    return `This scheme needs ${detailLabel(m[1])} to be "${show(m[1], m[3])}"; you gave "${show(m[1], m[2])}".`;
  }
  if ((m = why.match(/^(\w+) must not be '(.*)'$/))) return `This scheme is not for people whose ${detailLabel(m[1]).replace(/^your /, "")} is "${show(m[1], m[2])}".`;
  if ((m = why.match(/^(\w+) '(.*)' not in approved list (.*)$/))) return `${cap(detailLabel(m[1]))} ("${show(m[1], m[2])}") is not one of the groups this scheme is for: ${m[3]}.`;
  if ((m = why.match(/^(\w+) '(.*)' is excluded$/))) return `${cap(detailLabel(m[1]))} ("${show(m[1], m[2])}") is excluded by this scheme.`;
  return why;
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "Government of Telangana" -> "Telangana"; central ministries -> null. */
export function stateOfAuthority(authority?: string | null): string | null {
  const m = authority?.match(/^Government of (?!India\b)(.+)$/i);
  return m ? m[1].trim() : null;
}

export interface Draft { scheme: string; authority?: string | null; rule: string; url?: string | null }

/** A grievance to the department (CPGRAMS reaches Central and State departments). Fixed template. */
export function grievanceDraft(d: Draft): string {
  return [
    `Subject: Request to review my eligibility for ${d.scheme}`,
    "",
    `To: ${d.authority || "The department that runs this scheme"}`,
    "",
    `I want to apply for ${d.scheme}. As I understand the stated rules, I may not be eligible because of this condition:`,
    `"${d.rule}"`,
    "",
    "I request that you:",
    "1. Confirm the current eligibility rule for this scheme and where it is published.",
    "2. Tell me if any exception, relaxation or other scheme applies in my case.",
    "3. If my application was rejected, give me the written reason and the way to appeal.",
    "",
    "My details: [your name], [address], [phone], [application number, if any].",
    d.url ? `Scheme page: ${d.url}` : "",
    "",
    "Thank you.",
  ].filter((l, i, a) => !(l === "" && a[i - 1] === "")).join("\n");
}

/** An RTI request for the rule and the records behind it. Fixed template. */
export function rtiDraft(d: Draft): string {
  return [
    "To: The Public Information Officer",
    d.authority || "[the department that runs the scheme]",
    "",
    `Subject: Request for information under the Right to Information Act, 2005, about ${d.scheme}`,
    "",
    "Please provide:",
    `1. A copy of the current guidelines or government order that sets the eligibility rules for ${d.scheme}, with its date.`,
    `2. The rule about: "${d.rule}", and the document where it is written.`,
    "3. The number of applications received and approved under this scheme in the last financial year.",
    "4. If my application was rejected: the file notings and the reason recorded for the rejection.",
    "",
    "I am a citizen of India. I will pay the fee as per the rules.",
    "Name: [your name]   Address: [address]   Phone: [phone]",
  ].join("\n");
}
