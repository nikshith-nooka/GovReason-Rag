"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  ArrowRight,
  ShieldCheck,
  Building2,
  BrainCircuit,
  Clock,
  Sparkles,
  CheckCircle2,
  FileCheck,
  BookOpen,
  ArrowUpRight,
  ChevronRight,
  Layers,
  Scale
} from "lucide-react";

export default function LandingPage() {
  const [query, setQuery] = useState("");
  const router = useRouter();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      router.push(`/assistant?q=${encodeURIComponent(query)}`);
    } else {
      router.push("/assistant");
    }
  };

  const features = [
    {
      icon: ShieldCheck,
      title: "Evidence-backed answers",
      desc: "Every verdict lists the rules that were checked, the details still missing and the source stored for the scheme."
    },
    {
      icon: Building2,
      title: "Links to official portals",
      desc: "Scheme records come mainly from the myScheme catalogue and link to the portal where you can confirm the full criteria."
    },
    {
      icon: BrainCircuit,
      title: "Explainable reasoning",
      desc: "Rules are checked in code, so the same details always give the same verdict, with the reason shown."
    },
    {
      icon: Clock,
      title: "Version dates",
      desc: "Where the catalogue records them, publication and in-force dates are kept for each version of a scheme."
    }
  ];

  const popularQueries = [
    "Am I eligible for PMAY-Urban?",
    "I am a farmer in Rajasthan and want a sprinkler subsidy",
    "Ayushman Bharat PM-JAY income limit",
    "National Social Assistance Programme (NSAP)"
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 lg:py-16 space-y-16">
      {/* Hero Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        {/* Left Column: Headline, Search, Feature pills */}
        <div className="lg:col-span-7 space-y-6">
          {/* Tagline Badge */}
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-blue-50 border border-blue-200 text-blue-700 text-xs font-semibold">
            <span>Keyword search + written rules · no language model</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-semibold text-slate-900 tracking-tight leading-[1.15]">
            Clear, verifiable answers to your <span className="text-blue-600">civic policy questions</span>.
          </h1>

          <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
            Search <span className="num">4,986</span> Central and State scheme records (mostly from myScheme). Written rules check the details you give; a missing detail leads to a question, not a guess. Not an official decision.
          </p>

          {/* Search Box */}
          <form
            onSubmit={handleSearch}
            className="bg-white border border-slate-200 rounded-lg p-2 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center gap-2 focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600/15 transition-all"
          >
            <div className="flex items-center gap-2 px-3 flex-1 py-1 sm:py-0">
              <Search className="w-5 h-5 text-slate-600 shrink-0" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                maxLength={2000}
                aria-label="Ask a question"
                placeholder="Ask about any scheme, income limit, or required documents..."
                className="w-full bg-transparent text-xs sm:text-sm text-slate-900 placeholder-slate-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold transition-all shadow-sm"
            >
              <span>Ask Assistant</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Popular Search Suggestions */}
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <span className="font-bold text-slate-900">Try asking:</span>
            {popularQueries.map((item, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => router.push(`/assistant?q=${encodeURIComponent(item)}`)}
                className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-blue-600 hover:bg-blue-50/30 text-blue-600 font-medium transition-colors"
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        {/* Right Column: Illustration & Artistic Accent */}
        <div className="lg:col-span-5 relative flex flex-col items-center justify-center">
          <div className="relative w-full max-w-md aspect-square rounded-lg overflow-hidden shadow-md border-2 border-blue-600/15 bg-white p-4 flex flex-col items-center justify-center group ">

            {/* Indian Parliament Illustration */}
            <Image
              src="/parliament-840.jpg"
              alt="Drawing of the Parliament of India"
              width={420}
              height={420}
              className="object-contain rounded-lg group-hover:scale-[1.02] transition-transform duration-300"
              priority
            />

          </div>
        </div>
      </div>

      {/* Feature Grid */}
      <div className="space-y-6 pt-6 border-t border-slate-200">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
            Built for transparency, accountability, and citizen trust.
          </h2>
          <p className="text-xs sm:text-sm text-slate-600">
            Retrieval finds the scheme. Deterministic rules give the verdict. Missing details lead to a question, not a guess.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {features.map((feat, i) => {
            const Icon = feat.icon;
            return (
              <div
                key={i}
                className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm hover:shadow transition-all space-y-3"
              >
                <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                  <Icon className="w-5 h-5 text-blue-600" />
                </div>
                <h3 className="font-bold text-sm text-slate-900">{feat.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{feat.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
