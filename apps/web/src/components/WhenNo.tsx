"use client";

import { useState } from "react";
import { Copy, Check, ExternalLink } from "lucide-react";
import type { SchemeResult } from "@/lib/api";
import { CPGRAMS_URL, RTI_ONLINE_URL, grievanceDraft, plainRule, rtiDraft, stateOfAuthority } from "@/lib/whenNo";

/** Shown under a "Not eligible" verdict: the rule in plain words, what you can do, and copyable drafts. */
export function WhenNo({ result }: { result: SchemeResult }) {
  const [open, setOpen] = useState<"grievance" | "rti" | null>(null);
  const [copied, setCopied] = useState(false);
  const rules = result.failed_conditions.map(plainRule);
  const authority = result.citations?.[0]?.authority ?? "";
  const state = stateOfAuthority(authority);
  const draft = { scheme: result.scheme_name, authority, rule: rules[0] ?? "", url: result.official_application_url };
  const text = open === "grievance" ? grievanceDraft(draft) : open === "rti" ? rtiDraft(draft) : "";
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setCopied(false); }
  };
  return (
    <div className="mt-3 space-y-2 rounded-md border border-red-200 bg-red-50/40 p-3 text-sm" data-testid="when-no">
      <p className="font-semibold">{result.decision === "INELIGIBLE" ? "Why not:" : "A rule is already not met, so more details will not change this:"}</p>
      <ul className="list-disc space-y-1 pl-5">{rules.map((r, i) => <li key={i}>{r}</li>)}</ul>
      <p className="font-semibold">What you can do:</p>
      <ol className="list-decimal space-y-1 pl-5">
        <li>Check the scheme&apos;s official page: the rule stored here may be old or wrong.</li>
        <li>Try the What-if page to see which schemes open if one detail is different.</li>
        <li>If you think the rule was applied wrongly, send a grievance. CPGRAMS reaches Central and State departments.</li>
        <li>To get the rule and the reasons in writing, send an RTI request.{" "}
          {state ? <>This looks like a State scheme ({state}): the central RTI portal does not take State requests, so use {state}&apos;s own RTI portal or send it by post to the department&apos;s Public Information Officer.</>
            : <>For a Central ministry, use RTI Online.</>}
        </li>
      </ol>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setOpen(open === "grievance" ? null : "grievance")} aria-expanded={open === "grievance"} className="btn-ghost min-h-11">Draft a grievance</button>
        <button type="button" onClick={() => setOpen(open === "rti" ? null : "rti")} aria-expanded={open === "rti"} className="btn-ghost min-h-11">Draft an RTI request</button>
      </div>
      {open && (
        <div className="space-y-2">
          <label htmlFor={`draft-${result.policy_id}`} className="field-label">{open === "grievance" ? "Grievance draft" : "RTI draft"} (fixed template; change the parts in [brackets])</label>
          <textarea id={`draft-${result.policy_id}`} readOnly value={text} rows={12} className="field-input font-mono text-xs" />
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={copy} className="btn-primary min-h-11">{copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}{copied ? "Copied" : "Copy"}</button>
            <a href={open === "grievance" ? CPGRAMS_URL : RTI_ONLINE_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1 font-semibold text-blue-700 underline">
              {open === "grievance" ? "Open CPGRAMS (pgportal.gov.in)" : "Open RTI Online (rtionline.gov.in)"}<ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /><span className="sr-only">(opens in a new tab)</span>
            </a>
          </div>
          <p role="status" className="sr-only">{copied ? "Copied to the clipboard" : ""}</p>
        </div>
      )}
    </div>
  );
}
