"use client";

// Eligibility check (issue #31 redesign): four steps with a progress bar, rounded fields and selection cards, then the
// API's verdicts with every rule, the details still missing and the source. Every answer may be skipped: an empty
// field stays unknown and is never replaced with a sample value, and the rules then say what they still need.
import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowLeft, Loader2, ExternalLink, BookOpen, RotateCcw, CircleDashed, CheckCircle2, HelpCircle, XCircle } from "lucide-react";
import { checkStructuredEligibility, DECISION_LABEL, type ExplainableResponse, type SchemeResult, STATES } from "@/lib/api";
import { ELIGIBILITY_STEPS } from "@/lib/plain";
import { ErrorText } from "@/components/ErrorText";
import { SourceLabel } from "@/components/SourceLabel";
import { DocumentPlan } from "@/components/DocumentPlan";
import { RuleList } from "@/components/RuleList";

const num = (value: string) => (value.trim() === "" ? undefined : Number(value));
const yesNo = (v: string) => (v === "" ? undefined : v === "yes");
const SKIP = "Prefer not to say";

const EMPTY = {
  age: "", gender: "", state: "", occupation: "", category: "", annualIncome: "", rationCard: "", residentialType: "", puccaHouse: "",
  citizen: "", student: "", farming: "",
};
type Form = typeof EMPTY;

// What each step is for, in terms of the stored rules (counts from data/processed/schemes.json, 21 Dec 2026).
const WHY = [
  "Citizenship, studying and gender are among the details the stored rules check most often; age and state narrow the list.",
  "Income limits decide housing, pension and scholarship schemes. A ration card shows a priority household.",
  "Housing schemes check whether you already own a pucca house, and whether you live in a town or a village.",
];

const BADGE: Record<SchemeResult["decision"], [string, typeof CheckCircle2]> = {
  ELIGIBLE: ["badge-success", CheckCircle2], CONDITIONALLY_ELIGIBLE: ["badge-saffron", HelpCircle],
  INSUFFICIENT_INFORMATION: ["badge-neutral", HelpCircle], INELIGIBLE: ["badge-error", XCircle],
};

/** A set of selection cards (radio buttons). "Prefer not to say" leaves the detail unknown. */
function Choice({ name, legend, options, value, onChange, cols = "sm:grid-cols-3" }: {
  name: keyof Form; legend: string; options: [string, string][]; value: string; onChange: (v: string) => void; cols?: string;
}) {
  return (
    <fieldset>
      <legend className="field-label">{legend}</legend>
      <div className={`grid grid-cols-1 gap-2 ${cols}`}>
        {[...options, ["", SKIP] as [string, string]].map(([v, label]) => (
          <label key={v || "skip"} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-[14px] transition-colors has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-blue-200 ${value === v ? "border-blue-600 bg-blue-50 text-slate-900" : "border-slate-200 bg-white text-slate-700 hover:border-blue-300"}`}>
            <input type="radio" name={name} value={v} checked={value === v} onChange={() => onChange(v)} className="sr-only" />
            <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 ${value === v ? "border-blue-600" : "border-slate-300"}`} aria-hidden="true">
              {value === v && <span className="h-2 w-2 rounded-full bg-blue-600" />}
            </span>
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default function EligibilityWizardPage() {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<Form>(EMPTY);
  const [evaluating, setEvaluating] = useState(false);
  const [evalResponse, setEvalResponse] = useState<ExplainableResponse | null>(null);
  const [evalError, setEvalError] = useState<string | null>(null);
  const set = (k: keyof Form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  const field = (k: keyof Form) => ({ value: form[k], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => set(k)(e.target.value) });

  const runEvaluation = async () => {
    setEvaluating(true);
    setEvalError(null);
    try {
      const custom: Record<string, unknown> = {};
      if (form.rationCard) custom.ration_card_eligible = form.rationCard !== "None / APL";
      if (form.citizen) custom.indian_citizen_status = yesNo(form.citizen);
      if (form.student) custom.enrolled_student_status = yesNo(form.student);
      if (form.farming) custom.engaged_in_farming_or_cultivation = yesNo(form.farming);
      const res = await checkStructuredEligibility({
        age: num(form.age),
        state: form.state || undefined,
        annual_family_income: num(form.annualIncome),
        occupation: form.occupation.trim() || undefined,
        social_category: form.category || undefined,
        pucca_house_owned: form.puccaHouse ? form.puccaHouse === "Yes" : undefined,
        gender: form.gender || undefined,
        custom_attributes: Object.keys(custom).length ? custom : undefined,
        location_type: form.residentialType || undefined,
      });
      setEvalResponse(res);
    } catch (err: any) {
      setEvalError(err?.message || "The API could not be reached.");
    } finally {
      setEvaluating(false);
    }
  };

  const goTo = (s: number) => {
    setStep(s);
    if (s === 4) runEvaluation();
  };

  // The details left out, with the step to go back to (shown with the results).
  const skipped = ([
    ["age", "Age", 1], ["state", "State", 1], ["citizen", "Indian citizen", 1], ["student", "Studying now", 1], ["farming", "Farming", 1],
    ["gender", "Gender", 1], ["category", "Category", 1], ["annualIncome", "Yearly family income", 2], ["rationCard", "Ration card", 2],
    ["puccaHouse", "Pucca house", 3], ["residentialType", "Town or village", 3],
  ] as [keyof Form, string, number][]).filter(([k]) => !form[k].trim());
  const counts = (evalResponse?.results ?? []).reduce<Record<string, number>>((m, r) => ({ ...m, [r.decision]: (m[r.decision] ?? 0) + 1 }), {});

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div className="text-center">
        <h1 className="text-[clamp(1.9rem,4.5vw,2.75rem)] font-semibold leading-tight tracking-[-0.03em]">Check Eligibility</h1>
        <p className="mx-auto mt-2 max-w-xl text-[15px] text-slate-600">Answer what you like, skip the rest. The stored rules check every scheme and say what they still need.</p>
      </div>

      {/* Progress */}
      <div className="mx-auto max-w-2xl space-y-3">
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-label={`Step ${step} of 4`} aria-valuemin={1} aria-valuemax={4} aria-valuenow={step}>
          <div className={`h-full rounded-full bg-grad transition-[width] duration-500 ${["w-1/4", "w-2/4", "w-3/4", "w-full"][step - 1]}`} />
        </div>
        <ol className="grid grid-cols-4 gap-1">
          {ELIGIBILITY_STEPS.map((label, i) => {
            const s = i + 1;
            return (
              <li key={label}>
                <button type="button" onClick={() => goTo(s)} aria-current={step === s ? "step" : undefined}
                  className={`flex w-full flex-col items-center gap-1 rounded-2xl px-1 py-1.5 text-[12px] font-medium sm:flex-row sm:justify-center sm:gap-2 sm:text-[13px] ${step === s ? "text-slate-900" : "text-slate-600 hover:text-slate-900"}`}>
                  <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-semibold ${step === s ? "bg-grad text-snow" : step > s ? "bg-blue-100 text-blue-700" : "border border-slate-300 bg-white text-slate-600"}`}>{step > s ? "✓" : s}</span>
                  {label}
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="space-y-6 rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm sm:p-7 lg:col-span-8">
          {step === 1 && (
            <div className="animate-fade-up space-y-5">
              <h2 className="text-lg font-semibold">About you</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="elig-1" className="field-label">Age</label>
                  <input id="elig-1" type="number" inputMode="numeric" min={0} max={125} {...field("age")} placeholder="for example 21" className="field-input" />
                </div>
                <div>
                  <label htmlFor="elig-2" className="field-label">State</label>
                  <select id="elig-2" {...field("state")} className="field-input cursor-pointer">
                    <option value="">Not stated</option>
                    {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="elig-3" className="field-label">Occupation</label>
                <input id="elig-3" type="text" maxLength={100} {...field("occupation")} placeholder="for example student, tailor, farmer" className="field-input" />
              </div>
              <Choice name="citizen" legend="Are you an Indian citizen?" options={[["yes", "Yes"], ["no", "No"]]} value={form.citizen} onChange={set("citizen")} />
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <Choice name="student" legend="Studying now?" options={[["yes", "Yes"], ["no", "No"]]} value={form.student} onChange={set("student")} cols="" />
                <Choice name="farming" legend="Do you farm?" options={[["yes", "Yes"], ["no", "No"]]} value={form.farming} onChange={set("farming")} cols="" />
              </div>
              <Choice name="gender" legend="Gender (optional)" options={[["female", "Female"], ["male", "Male"], ["transgender", "Transgender"]]} value={form.gender} onChange={set("gender")} cols="sm:grid-cols-2" />
              <Choice name="category" legend="Category (optional)" options={[["General", "General"], ["EWS", "EWS"], ["OBC", "OBC"], ["SC", "SC"], ["ST", "ST"]]} value={form.category} onChange={set("category")} />
            </div>
          )}

          {step === 2 && (
            <div className="animate-fade-up space-y-5">
              <h2 className="text-lg font-semibold">Money</h2>
              <div>
                <label htmlFor="elig-6" className="field-label">Yearly family income (₹)</label>
                <input id="elig-6" type="number" inputMode="numeric" min={0} {...field("annualIncome")} placeholder="for example 240000" className="field-input" />
                {(num(form.annualIncome) ?? Infinity) <= 300000 && (
                  <p className="mt-1.5 text-[13px] text-slate-600">Within the PMAY-U 2.0 EWS income limit (up to ₹3,00,000).</p>
                )}
              </div>
              <Choice name="rationCard" legend="Ration card" cols="sm:grid-cols-2" value={form.rationCard} onChange={set("rationCard")}
                options={[["White / BPL", "White card / BPL (priority household)"], ["Antyodaya (AAY)", "Antyodaya Anna Yojana (AAY)"], ["None / APL", "Non-priority / above the poverty line"]]} />
            </div>
          )}

          {step === 3 && (
            <div className="animate-fade-up space-y-5">
              <h2 className="text-lg font-semibold">Home</h2>
              <Choice name="puccaHouse" legend="Do you or your family own a pucca house?" cols="sm:grid-cols-2" value={form.puccaHouse} onChange={set("puccaHouse")}
                options={[["No", "No (rented, or a kutcha house)"], ["Yes", "Yes (a concrete pucca house)"]]} />
              <Choice name="residentialType" legend="Where do you live?" cols="sm:grid-cols-2" value={form.residentialType} onChange={set("residentialType")}
                options={[["Urban", "Town (municipality or corporation)"], ["Rural", "Village (gram panchayat)"]]} />
            </div>
          )}

          {step === 4 && (
            <div className="animate-fade-up space-y-5">
              <div>
                <h2 className="text-lg font-semibold">Scheme Check Results</h2>
                <p className="mt-0.5 text-[14px] text-slate-600">Up to 8 schemes, checked by the rules stored in this catalogue.</p>
              </div>

              {evaluating ? (
                <div role="status" className="space-y-3 rounded-3xl border border-slate-200 bg-slate-50 p-6 text-center">
                  <Loader2 className="mx-auto h-7 w-7 animate-spin text-blue-600" aria-hidden="true" />
                  <p className="text-[15px] font-semibold text-slate-900">Checking your answers against every scheme...</p>
                  <p className="text-[13px] text-slate-600">Comparing your details with the rules stored in the catalogue.</p>
                </div>
              ) : evalError ? (
                <ErrorText title="The check could not be completed" onRetry={runEvaluation}><p>{evalError}</p></ErrorText>
              ) : evalResponse ? (
                <div className="space-y-4">
                  <div className="space-y-3 rounded-3xl border border-blue-200 bg-blue-50/60 p-4 sm:p-5">
                    <p className="text-[15px] leading-7 text-slate-900">{evalResponse.decision_summary}</p>
                    {Object.keys(counts).length > 0 && (
                      <ul className="flex flex-wrap gap-1.5" aria-label="Verdicts">
                        {(Object.keys(BADGE) as SchemeResult["decision"][]).filter((d) => counts[d]).map((d) => (
                          <li key={d} className={`badge ${BADGE[d][0]}`}><span className="num">{counts[d]}</span> {DECISION_LABEL[d]}</li>
                        ))}
                      </ul>
                    )}
                    <SourceLabel retrieval={false} />
                    {evalResponse.research_trace?.total_obligations !== undefined && (
                      <p className="text-[13px] text-slate-600">
                        Rule checks with the details they need: <span className="num font-semibold text-slate-900">{evalResponse.research_trace.covered_obligations} of {evalResponse.research_trace.total_obligations}</span>
                        {evalResponse.research_trace.critical_coverage_pct !== undefined && <> (<span className="num">{evalResponse.research_trace.critical_coverage_pct}%</span>)</>}
                      </p>
                    )}
                    <p className="text-[13px] font-medium text-slate-700">Not an official eligibility decision. Confirm on the official portal.</p>
                  </div>

                  {skipped.length > 0 && (
                    <div className="space-y-2 rounded-3xl border border-amber-200 bg-amber-50 p-4" data-testid="skipped">
                      <p className="flex items-center gap-2 text-[14px] font-semibold text-amber-900"><CircleDashed className="h-4 w-4" aria-hidden="true" />Details you left out ({skipped.length})</p>
                      <p className="text-[13px] text-amber-900">Schemes whose rules need these say &ldquo;More information needed&rdquo;. Add one to get a firmer answer.</p>
                      <ul className="flex flex-wrap gap-1.5">
                        {skipped.map(([k, label, s]) => (
                          <li key={k}><button type="button" onClick={() => setStep(s)} className="rounded-full border border-amber-300 bg-white px-3 py-1 text-[13px] font-medium text-amber-900 hover:bg-amber-100">{label}</button></li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <ul className="space-y-3">
                    {evalResponse.results?.map((res) => {
                      const [badge, Icon] = BADGE[res.decision];
                      const cite = res.citations?.[0];
                      return (
                        <li key={res.policy_id} className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 sm:p-5">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h3 className="text-[16px] font-semibold leading-snug">{res.scheme_name}</h3>
                              {res.target_group && <p className="mt-0.5 text-[13px] text-slate-600">Meant for: {res.target_group}</p>}
                            </div>
                            <span className={`badge ${badge}`}><Icon className="h-3.5 w-3.5" aria-hidden="true" />{DECISION_LABEL[res.decision]}</span>
                          </div>
                          <RuleList result={res} />
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px]">
                            {cite?.url && (
                              <a href={cite.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-blue-700 underline">
                                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />Source: {cite.title}<span className="sr-only">(opens in a new tab)</span>
                              </a>
                            )}
                            <Link href={`/assistant?q=${encodeURIComponent(`Explain eligibility details for ${res.scheme_name}`)}`} className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline">
                              Ask about this scheme<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </Link>
                            {res.official_application_url && (
                              <a href={res.official_application_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline">
                                Official portal<ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /><span className="sr-only">(opens in a new tab)</span>
                              </a>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                  <DocumentPlan results={evalResponse.results ?? []} />
                </div>
              ) : null}
            </div>
          )}

          <div className="flex items-center justify-between border-t border-slate-200 pt-5">
            <button type="button" onClick={() => setStep(Math.max(1, step - 1))} disabled={step === 1} className="btn-ghost disabled:cursor-not-allowed disabled:opacity-40">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />Back
            </button>
            {step < 4 ? (
              <button type="button" onClick={() => goTo(step + 1)} className="btn-grad">Next<ArrowRight className="h-4 w-4" aria-hidden="true" /></button>
            ) : (
              <button type="button" onClick={() => { setForm(EMPTY); setEvalResponse(null); setStep(1); }} className="btn-ghost"><RotateCcw className="h-4 w-4" aria-hidden="true" />Start over</button>
            )}
          </div>
        </div>

        <aside className="wash-lavender space-y-3 rounded-[28px] border border-slate-200 p-6 lg:col-span-4">
          <h2 className="text-[15px] font-semibold">Why we ask</h2>
          <p className="text-[14px] leading-relaxed text-slate-700">{step < 4 ? WHY[step - 1] : "Each verdict comes from the written rules stored for that scheme. A detail you skipped is never guessed: the scheme says what it still needs."}</p>
          <p className="text-[13px] text-slate-600">Nothing you enter is saved. It is sent once to check the rules.</p>
        </aside>
      </div>
    </div>
  );
}
