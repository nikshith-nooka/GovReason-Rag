"use client";

import { useState } from "react";
import { ShieldCheck, FileText, ExternalLink } from "lucide-react";
import { ApiHealth, PolicyRecord, useApi } from "@/lib/api";

export default function EvidenceLedgerPage() {
  const { data: health } = useApi<ApiHealth>("/api/health");
  const { data, error } = useApi<{ schemes: PolicyRecord[] }>("/api/policies?min_versions=2");
  const [linkStatus, setLinkStatus] = useState<Record<string, string>>({});
  const show = (value?: number) => (value === undefined ? "—" : value.toLocaleString("en-IN"));

  const citations = (data?.schemes ?? []).flatMap((s) => s.citations.map((c) => ({ ...c, scheme: s.name })));

  const checkLink = async (id: string) => {
    setLinkStatus((prev) => ({ ...prev, [id]: "Checking…" }));
    try {
      const res = await fetch(`/api/evidence/${encodeURIComponent(id)}?live=true`);
      if (!res.ok) throw new Error();
      const { verification } = await res.json();
      setLinkStatus((prev) => ({ ...prev, [id]: verification.is_active ? "Link responded" : "Link did not respond" }));
    } catch {
      setLinkStatus((prev) => ({ ...prev, [id]: "Check failed" }));
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E5E9E6]">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#123C35] bg-[#D8F3EA] px-2.5 py-0.5 rounded-full border border-[#B2E2CE]">
              <ShieldCheck className="w-3 h-3 text-[#2F6B5F]" />
              Cited Sources
            </span>
            <span className="text-xs text-[#71807B] font-medium hidden sm:inline">
              Understand. Verify. Decide.
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#17211F] tracking-tight mt-1">
            Evidence & Citations
          </h1>
          <p className="text-xs sm:text-sm text-[#71807B] mt-0.5">
            The source text and link stored with each scheme. Shown here: schemes that have a recorded version history.
          </p>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E5E9E6] p-5 rounded-2xl shadow-xs space-y-1">
          <div className="text-xs font-bold text-[#71807B] uppercase tracking-wider">Schemes With a Citation</div>
          <div className="text-3xl font-extrabold text-[#123C35] font-serif">{show(health?.indexed_schemes)}</div>
          <div className="text-[11px] text-[#16805A] font-medium">Most cite a myScheme catalogue page</div>
        </div>

        <div className="bg-white border border-[#E5E9E6] p-5 rounded-2xl shadow-xs space-y-1">
          <div className="text-xs font-bold text-[#71807B] uppercase tracking-wider">Encoded Rules</div>
          <div className="text-3xl font-extrabold text-[#16805A] font-serif">{show(health?.encoded_rules)}</div>
          <div className="text-[11px] text-[#71807B]">Not reviewed by a government body</div>
        </div>

        <div className="bg-white border border-[#E5E9E6] p-5 rounded-2xl shadow-xs space-y-1">
          <div className="text-xs font-bold text-[#71807B] uppercase tracking-wider">Full Verdict Possible</div>
          <div className="text-3xl font-extrabold text-[#E8A317] font-serif">{show(health?.schemes_with_full_verdict)}</div>
          <div className="text-[11px] text-[#71807B]">Two or more rules and a cited source</div>
        </div>
      </div>

      {/* Contracts Ledger Table / Cards */}
      <div className="bg-white border border-[#E5E9E6] rounded-2xl shadow-xs overflow-hidden">
        <div className="p-4 border-b border-[#E5E9E6] bg-[#FAFAF7] flex items-center justify-between">
          <h2 className="font-bold text-xs text-[#17211F] uppercase tracking-wider">
            Stored Citations
          </h2>
          <span className="text-xs text-[#71807B]">{error ? "The API is not reachable" : data ? `${citations.length} citations` : "Loading…"}</span>
        </div>

        <div className="divide-y divide-[#E5E9E6]">
          {citations.map((c) => (
            <div key={c.citation_id} className="p-5 hover:bg-[#FAFAF7] transition-colors space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-[#D8F3EA] text-[#123C35] flex items-center justify-center shrink-0">
                    <FileText className="w-3.5 h-3.5" />
                  </div>
                  <span className="font-bold text-sm text-[#17211F]">{c.scheme}</span>
                </div>
                <button
                  type="button"
                  onClick={() => checkLink(c.citation_id!)}
                  className="text-[11px] font-bold text-[#16805A] bg-[#EBF7F2] px-2.5 py-1 rounded-full border border-[#16805A]/20 self-start sm:self-auto"
                >
                  {linkStatus[c.citation_id!] ?? "Check link"}
                </button>
              </div>

              <div className="text-xs text-[#17211F] leading-relaxed">
                <span className="font-bold text-[#123C35]">{c.section ? `${c.section}: ` : ""}</span>
                <span>{c.clause_text}</span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                <div className="font-mono text-[#2F6B5F]">
                  {c.title} · {c.version_tag}
                </div>
                <a
                  href={c.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[#2F6B5F] hover:text-[#123C35] font-semibold"
                >
                  <span>Open source</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
