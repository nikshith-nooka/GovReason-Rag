"use client";

import { ErrorText } from "@/components/ErrorText";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  History,
  GitCommit,
  FileText,
  ArrowRight,
  Search,
  Building2,
  GraduationCap,
  HeartPulse,
  Sprout,
  Briefcase,
  Users,
  ShieldCheck,
  Calendar,
  ExternalLink
} from "lucide-react";
import { isPlaceholderVersion, PolicyVersionRecord, useApi } from "@/lib/api";

interface TimelineEvent {
  year: string;
  version: string;
  isCurrent: boolean;
  statusType: "current" | "amendment" | "original";
  title: string;
  description: string;
  date: string;
  sourceUrl?: string;
}

interface SchemeItem {
  id: string;
  name: string;
  department: string;
}

const CATEGORIES = [
  { id: "Housing & Urban", label: "Housing & Urban", icon: Building2, count: 117 },
  { id: "Education & Scholarships", label: "Education & Scholarships", icon: GraduationCap, count: 783 },
  { id: "Health & Medical", label: "Health & Medical", icon: HeartPulse, count: 184 },
  { id: "Agriculture & Farmers", label: "Agriculture & Farmers", icon: Sprout, count: 337 },
  { id: "Employment & MSME", label: "Employment & MSME", icon: Briefcase, count: 614 },
  { id: "Women & Child", label: "Women & Child", icon: Users, count: 330 },
  { id: "Social Welfare & Security", label: "Social Welfare & Security", icon: ShieldCheck, count: 2621 },
];

// Turns the stored version records into timeline cards. Nothing is shown that is not in the record.
function toEvents(versions: PolicyVersionRecord[]): TimelineEvent[] {
  return versions.map((v) => {
    if (isPlaceholderVersion(v)) {
      return {
        year: "—", version: v.version_tag, isCurrent: true, statusType: "current", title: "Imported record",
        description: "Bulk import from myScheme. The catalogue has no publication date or earlier version for this scheme.",
        date: "Date not recorded", sourceUrl: v.source_url
      };
    }
    const isCurrent = v.status === "active";
    return {
      year: (v.effective_from ?? "—").slice(0, 4), version: v.version_tag, isCurrent,
      statusType: isCurrent ? "current" : "original", title: v.version_tag,
      description: `In force from ${v.effective_from ?? "an unrecorded date"}${v.effective_to ? ` to ${v.effective_to}` : ""}.`,
      date: v.published_date ? `Published ${v.published_date}` : "Date not recorded", sourceUrl: v.source_url
    };
  });
}

export default function PolicyTimelinePage() {
  const [selectedCategory, setSelectedCategory] = useState("Housing & Urban");
  const [selectedSchemeId, setSelectedSchemeId] = useState("PMAY_U");
  const [searchTerm, setSearchTerm] = useState("");
  const [schemesData, setSchemesData] = useState<Record<string, SchemeItem[]>>({});
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const fetchCategorizedSchemes = async () => {
      try {
        setIsLoading(true);
        const res = await fetch("/data/schemes_summary.json");
        if (res.ok) {
          const data: Record<string, SchemeItem[]> = await res.json();
          if (isMounted && data && Object.keys(data).length > 0) {
            setSchemesData(data);
          }
        }
      } catch (err) {
        console.warn("Scheme list could not be loaded", err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };
    fetchCategorizedSchemes();
    return () => {
      isMounted = false;
    };
  }, []);

  const schemesInCurrentCategory = useMemo(() => {
    return schemesData[selectedCategory] || [];
  }, [schemesData, selectedCategory]);

  const filteredCategorySchemes = useMemo(() => {
    if (!searchTerm.trim()) return schemesInCurrentCategory;
    const term = searchTerm.toLowerCase();
    return schemesInCurrentCategory.filter(
      (s) =>
        s.name.toLowerCase().includes(term) ||
        s.id.toLowerCase().includes(term) ||
        s.department.toLowerCase().includes(term)
    );
  }, [schemesInCurrentCategory, searchTerm]);

  useEffect(() => {
    const exists = schemesInCurrentCategory.some((s) => s.id === selectedSchemeId);
    if (!exists && schemesInCurrentCategory.length > 0) {
      setSelectedSchemeId(schemesInCurrentCategory[0].id);
    }
  }, [selectedCategory, schemesInCurrentCategory, selectedSchemeId]);

  const currentScheme = useMemo(() => {
    const found = schemesInCurrentCategory.find((s) => s.id === selectedSchemeId);
    return found || schemesInCurrentCategory[0];
  }, [schemesInCurrentCategory, selectedSchemeId]);

  const { data: history, error: historyError, retry } = useApi<{ timeline: PolicyVersionRecord[] }>(
    currentScheme ? `/api/policies/${encodeURIComponent(currentScheme.id)}/versions` : null
  );
  const currentEvents = toEvents(history?.timeline ?? []);

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-emerald-600 bg-blue-50 px-2.5 py-0.5 rounded-md">
              <History className="w-3 h-3" />
              Version History
            </span>
            <span className="text-xs text-slate-600 font-medium">
              4,986 schemes
            </span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-1">
            Policy Timeline & Version Evolution
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5 leading-relaxed">
            Recorded versions and dates for each scheme. Only 27 schemes have more than one version in this catalogue.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 shrink-0 pt-1">
          <Link
            href="/compare"
            className="text-xs font-semibold text-blue-600 bg-white border border-slate-200 hover:bg-slate-50 px-3.5 py-2 rounded-lg flex items-center gap-1.5 transition-colors shadow-sm"
          >
            <GitCommit className="w-3.5 h-3.5" />
            <span>Compare Versions</span>
          </Link>
          <Link
            href="/eligibility"
            className="text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 px-3.5 py-2 rounded-lg flex items-center gap-1.5 transition-colors shadow-sm"
          >
            <span>Check Eligibility</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Category Tabs */}
      <div className="space-y-2">
        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600">
          Select Policy Category:
        </label>
        <div className="flex flex-wrap items-center gap-2">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const isSelected = selectedCategory === cat.id;
            const actualCount = schemesData[cat.id]?.length || cat.count;

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat.id);
                  setSearchTerm("");
                }}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all shadow-sm ${
                  isSelected
                    ? "bg-blue-600 text-white ring-2 ring-blue-600/20 shadow-md"
                    : "bg-white border border-slate-200 text-slate-900 hover:bg-gray-50 hover:border-gray-400"
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isSelected ? "text-emerald-300" : "text-blue-600"}`} />
                <span>{cat.label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-md font-bold ${
                    isSelected ? "border border-current text-white" : "bg-gray-100 text-slate-600"
                  }`}
                >
                  {actualCount}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Scheme Selector Bar for Current Category */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Policies Under {selectedCategory}
              </h2>
              <span className="text-[11px] font-semibold text-emerald-600 bg-emerald-50 border border-blue-200 px-2 py-0.5 rounded-md">
                {schemesInCurrentCategory.length} Total Policies
              </span>
            </div>
            <p className="text-[11px] text-slate-600">
              Select a scheme to see the versions recorded for it.
            </p>
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-600" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={`Search ${schemesInCurrentCategory.length} ${selectedCategory} schemes...`}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-900 placeholder-gray-400 focus:outline-none focus:border-blue-600 focus:bg-white transition-all"
            />
          </div>
        </div>

        {/* The Scheme Dropdown populated with ALL policies under this category */}
        <div className="space-y-1 pt-1 border-t border-gray-100">
          <label htmlFor="policy-scheme-dropdown" className="block text-[11px] font-semibold text-slate-600">
            Active Scheme in Timeline:
          </label>
          <select
            id="policy-scheme-dropdown"
            value={currentScheme?.id || ""}
            onChange={(e) => setSelectedSchemeId(e.target.value)}
            className="w-full bg-white border border-slate-200 rounded-lg px-3.5 py-2.5 text-xs font-semibold text-blue-600 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 cursor-pointer shadow-sm hover:border-blue-600 transition-colors"
          >
            {filteredCategorySchemes.length > 0 ? (
              filteredCategorySchemes.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} — [{s.department || "Government of India"}]
                </option>
              ))
            ) : (
              <option disabled>No schemes match &quot;{searchTerm}&quot; in {selectedCategory}</option>
            )}
          </select>
        </div>

        {/* Selected Scheme Info Card */}
        {currentScheme && (
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] font-bold bg-blue-600 text-white px-2 py-0.5 rounded">
                  {currentScheme.id}
                </span>
                <span className="font-bold text-xs sm:text-sm text-slate-900">
                  {currentScheme.name}
                </span>
              </div>
              <p className="text-xs text-slate-600">
                Department: <span className="font-medium text-slate-900">{currentScheme.department}</span>
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 bg-blue-50 px-2.5 py-1 rounded-md">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>In the catalogue</span>
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Timeline Visual Container */}
      <div className="relative pl-6 sm:pl-12 pt-4">
        <div className="absolute left-[3.25rem] sm:left-[4.75rem] top-6 bottom-6 w-0.5 bg-slate-200" />

        <div className="space-y-8">
          {currentEvents.length > 0 ? (
            currentEvents.map((evt, idx) => {
              const isCurrent = evt.isCurrent;
              const isAmendment = evt.statusType === "amendment";

              return (
                <div key={idx} className="relative flex items-start gap-3 sm:gap-8 group">
                  <div className="w-12 sm:w-14 shrink-0 text-right font-bold text-sm text-slate-900 pt-3">
                    {evt.year}
                  </div>

                  <div className="relative shrink-0 pt-3 z-10">
                    {isCurrent ? (
                      <div className="w-5 h-5 rounded-md bg-emerald-600 border-4 border-emerald-100 flex items-center justify-center shadow-sm ring-2 ring-emerald-600/30" />
                    ) : isAmendment ? (
                      <div className="w-4 h-4 rounded-md bg-amber-600 border-2 border-white shadow-sm mt-0.5" />
                    ) : (
                      <div className="w-4 h-4 rounded-md bg-blue-600 border-2 border-white shadow-sm mt-0.5" />
                    )}
                  </div>

                  <div
                    className={`min-w-0 flex-1 rounded-lg p-4 sm:p-5 border transition-all ${
                      isCurrent
                        ? "bg-white border-emerald-500 shadow-md ring-1 ring-emerald-500/20"
                        : "bg-white border-slate-200 shadow-sm hover:border-gray-300"
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h3 className="font-bold text-sm text-slate-900">
                          {evt.title}
                        </h3>
                        {isCurrent && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 bg-blue-50 px-2 py-0.5 rounded-md">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Current In Force</span>
                          </span>
                        )}
                        {isAmendment && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md">
                            <span>Recorded change</span>
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-semibold text-slate-600 flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        <span>{evt.date}</span>
                      </div>
                    </div>

                    <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                      {evt.description}
                    </p>

                    {evt.sourceUrl && (
                      <a
                        href={evt.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-3 pt-2.5 border-t border-gray-50 text-[11px] font-mono text-blue-600 hover:underline flex items-center gap-1 font-semibold break-all"
                      >
                        <FileText className="w-3.5 h-3.5 shrink-0" />
                        <span>{evt.sourceUrl}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-slate-600">
              {historyError ? <ErrorText onRetry={retry}>The API is not reachable: {historyError}</ErrorText> : history ? "No versions recorded for this scheme." : "Loading…"}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
