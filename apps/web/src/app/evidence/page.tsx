"use client";

import { ErrorText } from "@/components/ErrorText";

import { useState } from "react";
import { ShieldCheck, FileText, ExternalLink, CheckCircle2 } from "lucide-react";
import { apiFetch, ApiHealth, PolicyRecord, useApi } from "@/lib/api";

export default function EvidenceLedgerPage() {
  const { data: health } = useApi<ApiHealth>("/api/health");
  const { data, error, retry } = useApi<{ schemes: PolicyRecord[] }>("/api/policies?min_versions=2");
  const [linkStatus, setLinkStatus] = useState<Record<string, string>>({});
  const show = (value?: number) => (value === undefined ? "—" : value.toLocaleString("en-IN"));

  const citations = (data?.schemes ?? []).flatMap((s) => s.citations.map((c) => ({ ...c, scheme: s.name })));

  const checkLink = async (id: string) => {
    setLinkStatus((prev) => ({ ...prev, [id]: "checking" }));
    try {
      const res = await apiFetch(`/api/evidence/${encodeURIComponent(id)}?live=true`);
      if (!res.ok) throw new Error();
      const { verification } = await res.json();
      setLinkStatus((prev) => ({ ...prev, [id]: verification.is_active ? "ok" : "down" }));
    } catch {
      setLinkStatus((prev) => ({ ...prev, [id]: "failed" }));
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-600 bg-blue-50 px-2.5 py-0.5 rounded-md border border-blue-200">
              <ShieldCheck className="w-3 h-3 text-blue-600" />
              Cited Sources
            </span>
            <span className="text-xs text-slate-600 font-medium hidden sm:inline">
              Understand. Verify. Decide.
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight mt-1">
            Evidence & Citations
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            The source text and link stored with each scheme. Shown here: schemes that have a recorded version history.
          </p>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 p-5 rounded-lg shadow-xs space-y-1">
          <div className="text-xs font-bold text-slate-600 uppercase tracking-wider">Schemes With a Citation</div>
          <div className="text-3xl font-extrabold text-blue-600 font-serif">{show(health?.indexed_schemes)}</div>
          <div className="text-[11px] text-emerald-600 font-medium">Most cite a myScheme catalogue page</div>
        </div>

        <div className="bg-white border border-slate-200 p-5 rounded-lg shadow-xs space-y-1">
          <div className="text-xs font-bold text-slate-600 uppercase tracking-wider">Encoded Rules</div>
          <div className="text-3xl font-extrabold text-emerald-600 font-serif">{show(health?.encoded_rules)}</div>
          <div className="text-[11px] text-slate-600">Not reviewed by a government body</div>
        </div>

        <div className="bg-white border border-slate-200 p-5 rounded-lg shadow-xs space-y-1">
          <div className="text-xs font-bold text-slate-600 uppercase tracking-wider">Full Verdict Possible</div>
          <div className="text-3xl font-extrabold text-amber-600 font-serif">{show(health?.schemes_with_full_verdict)}</div>
          <div className="text-[11px] text-slate-600">Two or more rules and a cited source</div>
        </div>
      </div>

      {/* Contracts Ledger Table / Cards */}
      <div className="bg-white border border-slate-200 rounded-lg shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <h2 className="font-bold text-xs text-slate-900 uppercase tracking-wider">
            Stored Citations
          </h2>
          {error ? <ErrorText onRetry={retry}>The API is not reachable: {error}</ErrorText> : <span className="text-xs text-slate-600">{data ? `${citations.length} citations` : "Loading…"}</span>}
        </div>

        <div className="divide-y divide-slate-200">
          {citations.map((c) => (
            <div key={c.citation_id} className="p-5 hover:bg-slate-50 transition-colors space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                    <FileText className="w-3.5 h-3.5" />
                  </div>
                  <span className="font-bold text-sm text-slate-900">{c.scheme}</span>
                </div>
                <button
                  type="button"
                  onClick={() => checkLink(c.citation_id!)}
                  disabled={linkStatus[c.citation_id!] === "checking"}
                  className="btn-ghost self-start px-2.5 py-1 text-[11px] sm:self-auto"
                >
                  {linkStatus[c.citation_id!] === "checking" ? "Checking…" : "Check link"}
                </button>
              </div>
              {linkStatus[c.citation_id!] === "ok" && (
                <p role="status" className="flex items-center gap-1.5 text-xs text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />The link responded just now.</p>
              )}
              {linkStatus[c.citation_id!] === "down" && <ErrorText>The link did not respond to a check just now. Try the scheme&apos;s official portal.</ErrorText>}
              {linkStatus[c.citation_id!] === "failed" && <ErrorText>The link could not be checked: the API did not answer.</ErrorText>}

              <div className="text-xs text-slate-900 leading-relaxed">
                <span className="font-bold text-blue-600">{c.section ? `${c.section}: ` : ""}</span>
                <span>{c.clause_text}</span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                <div className="font-mono text-blue-600">
                  {c.title} · {c.version_tag}
                </div>
                <a
                  href={c.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-600 font-semibold"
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
