"use client";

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
  const { data, error } = useApi<{ schemes: PolicyRecord[] }>("/api/policies?min_versions=2");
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E5E9E6]">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#123C35] bg-[#D8F3EA] px-2.5 py-0.5 rounded-full border border-[#B2E2CE]">
              <GitCompare className="w-3 h-3 text-[#2F6B5F]" />
              Policy Version Diff
            </span>
            <span className="text-xs text-[#71807B] font-medium hidden sm:inline">
              Understand. Verify. Decide.
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#17211F] tracking-tight mt-1">
            Compare Policy Versions
          </h1>
          <p className="text-xs sm:text-sm text-[#71807B] mt-0.5">
            See what this catalogue records about the older and the current version of a scheme.
          </p>
        </div>
      </div>

      {/* Selectors Bar */}
      <div className="bg-white border border-[#E5E9E6] rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex-1">
          <label htmlFor="compare-scheme" className="block text-[11px] font-bold text-[#71807B] uppercase tracking-wider mb-1.5">
            Scheme
          </label>
          <select
            id="compare-scheme"
            value={scheme?.id ?? ""}
            onChange={(e) => setSchemeId(e.target.value)}
            className="w-full bg-[#FAFAF7] border border-[#E5E9E6] rounded-xl px-3.5 py-2 text-xs font-semibold text-[#17211F] focus:outline-none focus:border-[#2F6B5F] cursor-pointer"
          >
            {!scheme && <option value="">{error ? "The API is not reachable" : "Loading…"}</option>}
            {schemes.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Comparison Table with overflow protection */}
      <div className="bg-white border border-[#E5E9E6] rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[580px]">
            <thead>
              <tr className="bg-[#FAFAF7] border-b border-[#E5E9E6] text-xs font-bold text-[#17211F]">
                <th className="py-3.5 px-5">Recorded Field</th>
                <th className="py-3.5 px-5 text-[#71807B]">{older?.version_tag ?? "Older version"}</th>
                <th className="py-3.5 px-5 text-[#123C35]">{newer?.version_tag ?? "Current version"}</th>
                <th className="py-3.5 px-5 text-right">Change</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E9E6] text-xs text-[#17211F]">
              {comparisonRows.map((row, idx) => {
                return (
                  <tr key={idx} className="hover:bg-[#FAFAF7] transition-colors">
                    <td className="py-3.5 px-5 font-semibold text-[#17211F]">
                      {row.parameter}
                    </td>
                    <td className="py-3.5 px-5 text-[#71807B]">{row.valA}</td>
                    <td className="py-3.5 px-5 font-bold text-[#123C35]">{row.valB}</td>
                    <td className="py-3.5 px-5 text-right">
                      {row.valA !== row.valB ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#EBF7F2] text-[#16805A] text-[10px] font-bold border border-[#16805A]/20">
                          <ArrowLeftRight className="w-3 h-3" />
                          Different
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FAFAF7] text-[#71807B] text-[10px] font-bold border border-[#E5E9E6]">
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

      <p className="text-[11px] text-[#71807B] px-1">
        The catalogue stores dates and links for each version, not the full text. Eligibility rules are stored for the
        current version only, so read the official notification for what changed.
      </p>
    </div>
  );
}
