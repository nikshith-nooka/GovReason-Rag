"use client";

import { ErrorText } from "@/components/ErrorText";

import Link from "next/link";
import {
  Bot,
  CheckSquare,
  Compass,
  History,
  GraduationCap,
  Home,
  HeartPulse,
  BookOpen,
  ArrowUpRight,
  TrendingUp,
  Sparkles,
  ShieldCheck,
  FileCheck,
  ArrowRight,
  Clock,
  Layers,
  CheckCircle2
} from "lucide-react";
import { ApiHealth, PolicyRecord, useApi } from "@/lib/api";

export default function DashboardPage() {
  const { data: health, error, retry } = useApi<ApiHealth>("/api/health");
  const { data: history } = useApi<{ schemes: PolicyRecord[] }>("/api/policies?min_versions=2");
  const show = (value?: number) => (value === undefined ? (error ? "—" : "…") : value.toLocaleString("en-IN"));

  const metricCards = [
    {
      title: "Schemes Indexed",
      value: show(health?.indexed_schemes),
      change: "Records in the catalogue",
      icon: Layers
    },
    {
      title: "Version Records",
      value: show(health?.indexed_versions),
      change: `${show(history?.schemes.length)} schemes with a version history`,
      icon: Clock
    },
    {
      title: "Encoded Rules",
      value: show(health?.encoded_rules),
      change: "Checked by code, not by a model",
      icon: ShieldCheck
    },
    {
      title: "Full Verdict Possible",
      value: show(health?.schemes_with_full_verdict),
      change: "Other schemes get “may be eligible” at most",
      icon: FileCheck
    },
  ];

  const quickActions = [
    {
      title: "Ask a question",
      desc: "Ask about a scheme in your own words",
      icon: Bot,
      href: "/assistant",
      accent: "#123C35"
    },
    {
      title: "Eligibility Wizard",
      desc: "Step-by-step structured citizen verification",
      icon: CheckSquare,
      href: "/eligibility",
      accent: "#2F6B5F"
    },
    {
      title: "Explore Schemes",
      desc: "Filter by field, profile & benefits",
      icon: Compass,
      href: "/schemes",
      accent: "#123C35"
    },
    {
      title: "Policy Timeline",
      desc: "See recorded versions and dates",
      icon: History,
      href: "/timeline",
      accent: "#2F6B5F"
    },
  ];

  const ICONS = [Home, GraduationCap, HeartPulse, BookOpen];
  const recentUpdates = (history?.schemes ?? [])
    .map((s) => ({ ...s, current: s.versions.find((v) => v.status === "active") }))
    .filter((s) => s.current?.published_date)
    .sort((a, b) => b.current!.published_date!.localeCompare(a.current!.published_date!))
    .slice(0, 4)
    .map((s, i) => ({
      title: s.name,
      desc: s.benefits,
      time: s.current!.published_date!,
      icon: ICONS[i],
      tag: s.current!.version_tag,
      href: "/timeline"
    }));

  return (
    <div className="space-y-7 max-w-7xl mx-auto">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-600 bg-blue-50 px-2.5 py-0.5 rounded-md border border-blue-200">
              <Sparkles className="w-3 h-3 text-blue-600" />
              Catalogue
            </span>
            <span className="text-xs text-slate-600 font-medium hidden sm:inline">
              Understand. Verify. Decide.
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight mt-1">
            Policy Overview & Dashboard
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/assistant"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors"
          >
            <Bot className="w-4 h-4 text-amber-600" />
            <span>Launch Assistant</span>
          </Link>
        </div>
      </div>

      {/* 4 Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {metricCards.map((card, i) => {
          const Icon = card.icon;
          return (
            <div
              key={i}
              className="bg-white border border-slate-200 rounded-lg p-5 shadow-xs hover:shadow-sm transition-all space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                  {card.title}
                </span>
                <div className="w-7 h-7 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center text-blue-600">
                  <Icon className="w-4 h-4" />
                </div>
              </div>

              <div className="text-3xl font-extrabold text-slate-900 tracking-tight font-serif">
                {card.value}
              </div>

              <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-600/20">
                <span>{card.change}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick Actions & Recent Gazette Updates */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Quick Actions (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight">
              Tools
            </h2>
            <span className="text-xs text-slate-600">Choose a tool to begin</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {quickActions.map((action, i) => {
              const Icon = action.icon;
              return (
                <Link
                  key={i}
                  href={action.href}
                  className="group bg-white border border-slate-200 rounded-lg p-5 shadow-xs hover:border-blue-600 hover:shadow-sm transition-all space-y-3 block"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center group-hover:scale-105 transition-transform">
                      <Icon className="w-5 h-5 text-blue-600" />
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-slate-600 group-hover:text-blue-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                  </div>

                  <div>
                    <h3 className="font-bold text-sm text-slate-900 group-hover:text-blue-600 transition-colors">
                      {action.title}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed mt-1">
                      {action.desc}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>

          {/* Evidence Contract highlight banner */}
          <div className="bg-slate-50 border-2 border-blue-600 rounded-lg p-5 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md">
                <ShieldCheck className="w-3 h-3 text-emerald-600" />
                Rules Before Wording
              </div>
              <h3 className="font-bold text-sm text-slate-900">
                Deterministic Rule Check
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed max-w-lg">
                Every verdict comes from written rules (run in the Cloudflare Worker; the Python code is the reference). When a needed detail is missing, the assistant asks for it instead of guessing.
              </p>
            </div>

            <Link
              href="/about"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-slate-200 text-xs font-bold text-blue-600 hover:border-blue-600 hover:bg-blue-50/30 transition-colors shrink-0"
            >
              <span>Measured results</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Right: Recent Policy & Gazette Updates (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight">
              Latest Versions in the Catalogue
            </h2>
            <Link href="/timeline" className="text-xs font-bold text-blue-600 hover:underline">
              View All →
            </Link>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-xs divide-y divide-slate-200">
            {recentUpdates.length === 0 && (error ? <ErrorText onRetry={retry}>The API is not reachable: {error}</ErrorText> : <p className="text-xs text-slate-600 p-2">Loading…</p>)}
            {recentUpdates.map((item, i) => {
              const Icon = item.icon;
              return (
                <Link
                  key={i}
                  href={item.href}
                  className="py-3.5 first:pt-1 last:pb-1 flex items-start gap-3 group hover:bg-slate-50 rounded-lg px-2.5 transition-colors block"
                >
                  <div className="w-8 h-8 rounded-lg bg-slate-50 border border-slate-200 text-blue-600 flex items-center justify-center shrink-0 mt-0.5 group-hover:border-blue-600">
                    <Icon className="w-4 h-4" />
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold text-slate-900 truncate group-hover:text-blue-600">
                        {item.title}
                      </span>
                      <span className="text-[10px] text-slate-600 shrink-0 font-mono">
                        {item.time}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-relaxed line-clamp-2">
                      {item.desc}
                    </p>
                    <span className="inline-block text-[9px] font-bold uppercase tracking-wider text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                      {item.tag}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
