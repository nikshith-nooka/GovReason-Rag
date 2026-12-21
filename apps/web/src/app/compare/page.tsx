"use client";

import { ErrorText } from "@/components/ErrorText";

import { useState } from "react";
import { ArrowLeftRight, Equal, GitCompare } from "lucide-react";
import { PolicyRecord, PolicyVersionRecord, useApi } from "@/lib/api";

const rupees = (v?: number) => (v === undefined ? "Not recorded" : `₹${v.toLocaleString("en-IN")} / year`);

const FIELDS: { label: string; value: (v: PolicyVersionRecord) => string }[] = [
  { label: "Published", value: (v) => v.published_date ?? "Not recorded" },
  { label: "In force from", value: (v) => v.effective_from ?? "Not recorded" },
  { label: "In force until", value: (v) => v.effective_to ?? "No end date" },
  { label: "Status", value: (v) => v.status ?? "Not recorded" },
  { label: "EWS income limit", value: (v) => rupees(v.income_limit_ews) },
  { label: "LIG income limit", value: (v) => rupees(v.income_limit_lig) },
  { label: "MIG income limit", value: (v) => rupees(v.income_limit_mig) },
];

export default function ComparePolicyVersionsPage() {
  const { data, error, retry } = useApi<{ schemes: PolicyRecord[] }>("/api/policies?min_versions=2");
  const [schemeId, setSchemeId] = useState("PMAY_U");
  const schemes = data?.schemes ?? [];
  const scheme = schemes.find((s) => s.id === schemeId) ?? schemes[0];
  // Every scheme with a history in this catalogue has exactly two versions, oldest first.
  const [older, newer] = scheme?.versions ?? [];

  const comparisonRows = older && newer
    ? FIELDS.map((f) => ({ parameter: f.label, valA: f.value(older), valB: f.value(newer) }))
        .filter((row) => row.valA !== "Not recorded" || row.valB !== "Not recorded")
    : [];

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-600 bg-blue-50 px-2.5 py-0.5 rounded-md border border-blue-200">
              <GitCompare className="w-3 h-3 text-blue-600" />
              Policy Version Diff
            </span>
            <span className="text-xs text-slate-600 font-medium hidden sm:inline">
              Understand. Verify. Decide.
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight mt-1">
            Compare Policy Versions
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            See what this catalogue records about the older and the current version of a scheme.
          </p>
        </div>
      </div>

      {/* Selectors Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-xs flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex-1">
          <label htmlFor="compare-scheme" className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1.5">
            Scheme
          </label>
          <select
            id="compare-scheme"
            value={scheme?.id ?? ""}
            onChange={(e) => setSchemeId(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-600 cursor-pointer"
          >
            {!scheme && <option value="">{error ? "The API is not reachable" : "Loading…"}</option>}
            {schemes.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          {error && <ErrorText className="mt-2" onRetry={retry}>The API is not reachable: {error}</ErrorText>}
        </div>
      </div>

      {/* Comparison Table with overflow protection */}
      <div className="bg-white border border-slate-200 rounded-lg shadow-xs overflow-hidden">
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Comparison table, scrolls sideways">
          <table className="w-full text-left border-collapse min-w-[580px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-900">
                <th className="py-3.5 px-5">Recorded Field</th>
                <th className="py-3.5 px-5 text-slate-600">{older?.version_tag ?? "Older version"}</th>
                <th className="py-3.5 px-5 text-blue-600">{newer?.version_tag ?? "Current version"}</th>
                <th className="py-3.5 px-5 text-right">Change</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs text-slate-900">
              {comparisonRows.map((row, idx) => {
                return (
                  <tr key={idx} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-5 font-semibold text-slate-900">
                      {row.parameter}
                    </td>
                    <td className="py-3.5 px-5 text-slate-600">{row.valA}</td>
                    <td className="py-3.5 px-5 font-bold text-blue-600">{row.valB}</td>
                    <td className="py-3.5 px-5 text-right">
                      {row.valA !== row.valB ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-600 text-[10px] font-bold border border-emerald-600/20">
                          <ArrowLeftRight className="w-3 h-3" />
                          Different
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-50 text-slate-600 text-[10px] font-bold border border-slate-200">
                          <Equal className="w-3 h-3" />
                          Same
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <p className="text-[11px] text-slate-600 px-1">
        The catalogue stores dates and links for each version, not the full text. Eligibility rules are stored for the
        current version only, so read the official notification for what changed.
      </p>
    </div>
  );
}
