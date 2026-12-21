"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Sprout,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  ShieldCheck,
  ChevronRight,
  Loader2,
  Sparkles,
  Bot,
  ExternalLink
} from "lucide-react";
import { checkStructuredEligibility, DECISION_LABEL, ExplainableResponse, STATES } from "@/lib/api";
import { ErrorText } from "@/components/ErrorText";
import { SourceLabel } from "@/components/SourceLabel";
import { DocumentPlan } from "@/components/DocumentPlan";

// An empty field stays unknown. It is never replaced with a sample value.
const num = (value: string) => (value.trim() === "" ? undefined : Number(value));

export default function EligibilityWizardPage() {
  const [step, setStep] = useState(1);

  // Form State
  const [formData, setFormData] = useState({
    age: "",
    gender: "",
    state: "",
    occupation: "",
    category: "",
    annualIncome: "",
    rationCard: "",
    residentialType: "",
    puccaHouse: "",
  });

  const [evaluating, setEvaluating] = useState(false);
  const [evalResponse, setEvalResponse] = useState<ExplainableResponse | null>(null);
  const [evalError, setEvalError] = useState<string | null>(null);

  const runEvaluation = async () => {
    setEvaluating(true);
    setEvalError(null);
    try {
      const res = await checkStructuredEligibility({
        age: num(formData.age),
        state: formData.state || undefined,
        annual_family_income: num(formData.annualIncome),
        occupation: formData.occupation.trim() || undefined,
        social_category: formData.category || undefined,
        pucca_house_owned: formData.puccaHouse ? formData.puccaHouse === "Yes" : undefined,
        gender: formData.gender || undefined,
        custom_attributes: formData.rationCard ? { ration_card_eligible: formData.rationCard !== "None / APL" } : undefined,
        location_type: formData.residentialType || undefined,
      });
      setEvalResponse(res);
    } catch (err: any) {
      setEvalError(err?.message || "The API could not be reached.");
    } finally {
      setEvaluating(false);
    }
  };

  const handleNextStep = () => {
    if (step === 3) {
      setStep(4);
      runEvaluation();
    } else {
      setStep(step + 1);
    }
  };

  const steps = [
    { num: 1, label: "About You" },
    { num: 2, label: "Financial Info" },
    { num: 3, label: "Additional Details" },
    { num: 4, label: "Results" },
  ];

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Check Eligibility
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Answer a few questions to check your eligibility for government schemes.
        </p>
      </div>

      {/* Stepper Navigation */}
      <div className="flex items-center justify-between max-w-2xl mx-auto px-4 py-2">
        {steps.map((s, idx) => {
          const isActive = step === s.num;
          const isDone = step > s.num;
          return (
            <div key={s.num} className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setStep(s.num);
                  if (s.num === 4) runEvaluation();
                }}
                className="flex items-center gap-2 text-xs font-medium focus:outline-none"
              >
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs transition-colors ${
                    isActive
                      ? "bg-blue-600 text-white ring-2 ring-blue-600/20"
                      : isDone
                      ? "bg-emerald-600 text-white"
                      : "bg-gray-100 text-slate-600"
                  }`}
                >
                  {isDone ? "✓" : s.num}
                </div>
                <span className={isActive ? "font-bold text-slate-900" : "hidden sm:inline text-slate-600"}>
                  {s.label}
                </span>
              </button>
              {idx < steps.length - 1 && (
                <div className="w-10 sm:w-16 h-0.5 bg-gray-200 mx-1" />
              )}
            </div>
          );
        })}
      </div>

      {/* Two Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Interactive Form Card (approx 65%) */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg p-6 shadow-sm space-y-6">
          {step === 1 && (
            <div className="space-y-5 animate-fade-up">
              <div>
                <h2 className="text-base font-bold text-slate-900">About You</h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Basic information to get started.
                </p>
              </div>

              {/* Age & State Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="elig-1" className="block text-xs font-semibold text-slate-900 mb-1.5">
                    Age
                  </label>
                  <input
                    id="elig-1"
                    type="number"
                    min={0}
                    max={125}
                    value={formData.age}
                    onChange={(e) => setFormData({ ...formData, age: e.target.value })}
                    placeholder="21"
                    className="w-full bg-white border border-slate-200 rounded-lg px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/10"
                  />
                </div>

                <div>
                  <label htmlFor="elig-2" className="block text-xs font-semibold text-slate-900 mb-1.5">
                    State
                  </label>
                  <select
                    id="elig-2"
                    value={formData.state}
                    onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/10 cursor-pointer"
                  >
                    <option value="">Not stated</option>
                    {STATES.map((state) => (
                      <option key={state} value={state}>{state}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Occupation */}
              <div>
                <label htmlFor="elig-3" className="block text-xs font-semibold text-slate-900 mb-1.5">
                  Occupation
                </label>
                <input
                    id="elig-3"
                  type="text"
                  maxLength={100}
                  value={formData.occupation}
                  onChange={(e) => setFormData({ ...formData, occupation: e.target.value })}
                  placeholder="Student"
                  className="w-full bg-white border border-slate-200 rounded-lg px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/10"
                />
              </div>

              {/* Gender (Optional) */}
              <div>
                <label htmlFor="elig-4" className="block text-xs font-semibold text-slate-900 mb-1.5">
                  Gender (Optional)
                </label>
                <select
                    id="elig-4"
                  value={formData.gender}
                  onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                  className="w-full bg-white border border-slate-200 rounded-lg px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/10 cursor-pointer"
                >
                  <option value="">Not stated</option>
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                  <option value="transgender">Transgender</option>
                </select>
              </div>

              {/* Category (Optional) */}
              <div>
                <label htmlFor="elig-5" className="block text-xs font-semibold text-slate-900 mb-1.5">
                  Category (Optional)
                </label>
                <select
                    id="elig-5"
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="w-full bg-white border border-slate-200 rounded-lg px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/10 cursor-pointer"
                >
                  <option value="">Not stated</option>
                  <option value="General">General</option>
                  <option value="EWS">EWS (Economically Weaker Section)</option>
                  <option value="OBC">OBC (Other Backward Classes)</option>
                  <option value="SC">SC (Scheduled Caste)</option>
                  <option value="ST">ST (Scheduled Tribe)</option>
                </select>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5 animate-fade-up">
              <div>
                <h2 className="text-base font-bold text-slate-900">Financial Info</h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Information on household income and economic classification.
                </p>
              </div>

              <div>
                <label htmlFor="elig-6" className="block text-xs font-semibold text-slate-900 mb-1.5">
                  Annual Household Income (₹)
                </label>
                <input
                    id="elig-6"
                  type="number"
                  value={formData.annualIncome}
                  onChange={(e) => setFormData({ ...formData, annualIncome: e.target.value })}
                  placeholder="240000"
                  className="w-full bg-white border border-slate-200 rounded-lg px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-blue-600"
                />
                {(num(formData.annualIncome) ?? Infinity) <= 300000 && (
                  <span className="text-[11px] text-slate-600 mt-1 block">
                    Within the PMAY-U 2.0 EWS income limit (≤ ₹3,00,000).
                  </span>
                )}
              </div>

              <div>
                <label htmlFor="elig-7" className="block text-xs font-semibold text-slate-900 mb-1.5">
                  Ration Card Status
                </label>
                <select
                    id="elig-7"
                  value={formData.rationCard}
                  onChange={(e) => setFormData({ ...formData, rationCard: e.target.value })}
                  className="w-full bg-white border border-slate-200 rounded-lg px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-blue-600"
                >
                  <option value="">Not stated</option>
                  <option value="White / BPL">White Card / BPL (Priority Household)</option>
                  <option value="Antyodaya (AAY)">Antyodaya Anna Yojana (AAY)</option>
                  <option value="None / APL">Non-Priority / Above Poverty Line</option>
                </select>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5 animate-fade-up">
              <div>
                <h2 className="text-base font-bold text-slate-900">Additional Details</h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Housing asset and residence details for statutory matching.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="elig-8" className="block text-xs font-semibold text-slate-900 mb-1.5">
                    Do you or family own a pucca house?
                  </label>
                  <select
                    id="elig-8"
                    value={formData.puccaHouse}
                    onChange={(e) => setFormData({ ...formData, puccaHouse: e.target.value })}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-blue-600"
                  >
                    <option value="">Not stated</option>
                    <option value="No">No (Living in rent / kutcha dwelling)</option>
                    <option value="Yes">Yes (Own a concrete pucca house)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="elig-9" className="block text-xs font-semibold text-slate-900 mb-1.5">
                    Area of Residence
                  </label>
                  <select
                    id="elig-9"
                    value={formData.residentialType}
                    onChange={(e) => setFormData({ ...formData, residentialType: e.target.value })}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-blue-600"
                  >
                    <option value="">Not stated</option>
                    <option value="Urban">Urban Municipality / Corporation</option>
                    <option value="Rural">Rural Gram Panchayat</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5 animate-fade-up">
              <div>
                <h2 className="text-base font-bold text-slate-900">Scheme Check Results</h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Up to 8 schemes whose encoded rules your answers meet. This is a guide, not an official decision.
                </p>
              </div>

              {evaluating ? (
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-8 flex flex-col items-center justify-center text-center space-y-3">
                  <Loader2 className="w-7 h-7 text-blue-600 animate-spin" />
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-slate-900">Checking your answers against every scheme...</p>
                    <p className="text-xs text-slate-600">Comparing your details with the rules stored in the catalogue.</p>
                  </div>
                </div>
              ) : evalError ? (
                <ErrorText title="The check could not be completed" onRetry={runEvaluation}>
                  <p>{evalError}</p>
                </ErrorText>
              ) : evalResponse ? (
                <div className="space-y-4">
                  {/* Rule check summary */}
                  <div className="bg-slate-50 border border-blue-200 rounded-lg p-4 space-y-2.5 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-blue-600">
                        <Bot className="w-4 h-4 text-blue-600" />
                        <span>Rule Check Summary</span>
                      </div>
                      <span className="text-[10px] font-semibold text-blue-600 bg-blue-50 px-2.5 py-0.5 rounded-md border border-blue-200">
                        Deterministic rules
                      </span>
                    </div>
                    <p className="text-xs text-slate-900 leading-relaxed font-medium">
                      {evalResponse.decision_summary}
                    </p>
                    <SourceLabel retrieval={false} />
                    {evalResponse.research_trace?.critical_coverage_pct !== undefined && (
                      <div className="flex items-center gap-2 pt-1 text-[11px] text-slate-600">
                        <span className="font-semibold text-blue-600">Evidence Obligations:</span>
                        <span className="num">{evalResponse.research_trace.covered_obligations} / {evalResponse.research_trace.total_obligations}</span>
                        <span className="text-gray-300">•</span>
                        <span className="font-semibold text-blue-600">Critical Coverage:</span>
                        <span className="num">{evalResponse.research_trace.critical_coverage_pct}%</span>
                      </div>
                    )}
                  </div>

                  {/* Scheme Result Cards */}
                  <div className="space-y-3">
                    {evalResponse.results?.map((res, idx) => {
                      const isElig = res.decision === "ELIGIBLE";
                      const isCond = res.decision === "CONDITIONALLY_ELIGIBLE";
                      const isDisq = res.decision === "INELIGIBLE";
                      const badgeClass = isElig
                        ? "text-emerald-600 bg-emerald-50 border-emerald-600/20"
                        : isCond
                        ? "text-amber-600 bg-amber-50 border-amber-600/25"
                        : isDisq
                        ? "text-red-600 bg-red-50 border-red-600/20"
                        : "text-slate-900 bg-gray-100 border-gray-200";

                      return (
                        <div
                          key={idx}
                          className="p-4 rounded-lg border border-slate-200 bg-white shadow-sm space-y-2.5 hover:border-slate-200 transition-all"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <span className="font-bold text-sm text-slate-900">
                                {res.scheme_name}
                              </span>
                              {res.target_group && (
                                <p className="text-xs text-slate-600 mt-0.5">Meant for: {res.target_group}</p>
                              )}
                              <div className="mt-1 flex items-center gap-2">
                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${badgeClass}`}>


                                  {DECISION_LABEL[res.decision]}
                                </span>
                              </div>
                            </div>
                            <Link
                              href={`/assistant?q=Explain eligibility details for ${encodeURIComponent(res.scheme_name)}`}
                              className="text-xs font-bold text-blue-600 hover:underline shrink-0 flex items-center gap-1"
                            >
                              <span>Reasoning Trace</span>
                              <ArrowRight className="w-3 h-3" />
                            </Link>
                          </div>

                          {/* Satisfied / Failed Conditions */}
                          <div className="space-y-1 text-xs">
                            {res.satisfied_conditions?.map((c, i) => (
                              <div key={i} className="flex items-center gap-2 text-emerald-700">
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                <span>{c.replace(/_/g, " ")}</span>
                              </div>
                            ))}
                            {res.failed_conditions?.map((c, i) => (
                              <div key={i} className="flex items-center gap-2 text-rose-700">
                                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                <span>Disqualification: {c}</span>
                              </div>
                            ))}
                            {res.missing_information?.map((m, i) => (
                              <div key={i} className="flex items-center gap-2 text-amber-600">
                                <HelpCircle className="w-3.5 h-3.5 shrink-0" />
                                <span>{m.replace(/_/g, " ")}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <DocumentPlan results={evalResponse.results ?? []} />
                </div>
              ) : null}
            </div>
          )}

          {/* Stepper Buttons */}
          <div className="flex items-center justify-between pt-4 border-t border-gray-100">
            <button
              type="button"
              onClick={() => setStep(Math.max(1, step - 1))}
              disabled={step === 1}
              className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                step === 1
                  ? "opacity-50 cursor-not-allowed text-gray-400 bg-gray-50 border border-gray-200"
                  : "text-slate-900 bg-white border border-gray-300 hover:bg-gray-50"
              }`}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>

            {step < 4 ? (
              <button
                type="button"
                onClick={handleNextStep}
                className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-all"
              >
                <span>Next</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-all"
              >
                <span>Start Over</span>
              </button>
            )}
          </div>
        </div>

        {/* Right Column: "Why we ask this?" Card (approx 35%) */}
        <div className="lg:col-span-4 bg-slate-100 border border-slate-200 rounded-lg p-6 shadow-sm space-y-6">
          <div>
            <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center mb-3">
              <Sprout className="w-5 h-5 text-blue-600" />
            </div>

            <h3 className="font-bold text-sm text-slate-900">
              Why we ask this?
            </h3>

            <p className="text-xs text-slate-600 leading-relaxed mt-2">
              This information helps us match your profile with official eligibility criteria from government guidelines.
            </p>
          </div>

          {/* Inspirational Quote callout */}
          <div className="pt-4 border-t border-slate-200">
            <blockquote className="font-serif italic text-sm text-amber-700 leading-relaxed">
              “Empowering citizens through information.”
            </blockquote>
            <div className="w-12 h-0.5 bg-amber-600 mt-2 rounded-md" />
          </div>
        </div>
      </div>
    </div>
  );
}
