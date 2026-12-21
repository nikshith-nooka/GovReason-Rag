"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, Loader2, Plus, Minus } from "lucide-react";
import { STATES, whatIf, type CitizenProfile, type WhatIfAnswer } from "@/lib/api";
import { detailLabel } from "@/lib/plain";
import { ErrorText } from "@/components/ErrorText";
import { SourceLabel } from "@/components/SourceLabel";

// The details a what-if can change, how to ask for each, and quick examples.
const CHANGES = [
  { id: "annual_family_income", label: "Family income in a year (₹)", kind: "number" },
  { id: "age", label: "Age (years)", kind: "number" },
  { id: "state", label: "State", kind: "state" },
  { id: "gender", label: "Gender", kind: "gender" },
  { id: "indian_citizen_status", label: "Indian citizen", kind: "yesno" },
  { id: "enrolled_student_status", label: "Studying now", kind: "yesno" },
  { id: "engaged_in_farming_or_cultivation", label: "Farming", kind: "yesno" },
] as const;
type ChangeId = (typeof CHANGES)[number]["id"];
const QUICK: { label: string; detail: ChangeId; value: string }[] = [
  { label: "Income below ₹2.5 lakh", detail: "annual_family_income", value: "249000" },
  { label: "I turn 60", detail: "age", value: "60" },
  { label: "I move to another state", detail: "state", value: "" },
];
const num = (v: string) => (v.trim() === "" ? undefined : Number(v));

export default function WhatIfPage() {
  const [form, setForm] = useState({ state: "", age: "", income: "", gender: "", citizen: "" });
  const [detail, setDetail] = useState<ChangeId>("annual_family_income");
  const [value, setValue] = useState("");
  const [answer, setAnswer] = useState<WhatIfAnswer | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const resultRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (answer) resultRef.current?.focus(); }, [answer]);

  const kind = CHANGES.find((c) => c.id === detail)!.kind;
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });
  const parsed = (): unknown => (kind === "number" ? num(value) : kind === "yesno" ? (value === "" ? undefined : value === "yes") : value || undefined);

  const run = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const v = parsed();
    if (v === undefined) { setError("Choose the new value first."); return; }
    setBusy(true);
    setError(null);
    const profile: CitizenProfile = {
      state: form.state || undefined, age: num(form.age), annual_family_income: num(form.income), gender: form.gender || undefined,
      custom_attributes: form.citizen ? { indian_citizen_status: form.citizen === "yes" } : {},
    };
    try {
      setAnswer(await whatIf(profile, detail, v));
    } catch (err) {
      setError(err instanceof Error ? err.message : "The API could not be reached.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">What if something changes?</h1>
        <p className="mt-1 text-[15px] text-slate-700">Give your details as they are now. Then change one thing, and see which schemes open or close. The same rules as the rest of the site decide.</p>
      </div>

      <form onSubmit={run} className="space-y-5">
        <fieldset className="card space-y-3 p-4 sm:p-5">
          <legend className="px-1 text-lg font-semibold">1. You now (skip what you like)</legend>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div><label htmlFor="wi-state" className="field-label">State</label>
              <select id="wi-state" value={form.state} onChange={set("state")} className="field-input min-h-11"><option value="">Not saying</option>{STATES.map((s) => <option key={s}>{s}</option>)}</select></div>
            <div><label htmlFor="wi-age" className="field-label">Age (years)</label>
              <input id="wi-age" type="number" inputMode="numeric" min={0} max={125} value={form.age} onChange={set("age")} className="field-input min-h-11" /></div>
            <div><label htmlFor="wi-income" className="field-label">Family income in a year (₹)</label>
              <input id="wi-income" type="number" inputMode="numeric" min={0} step={1000} value={form.income} onChange={set("income")} className="field-input min-h-11" /></div>
            <div><label htmlFor="wi-gender" className="field-label">Gender</label>
              <select id="wi-gender" value={form.gender} onChange={set("gender")} className="field-input min-h-11"><option value="">Not saying</option><option value="female">Woman</option><option value="male">Man</option><option value="other">Other</option></select></div>
            <div><label htmlFor="wi-citizen" className="field-label">Indian citizen?</label>
              <select id="wi-citizen" value={form.citizen} onChange={set("citizen")} className="field-input min-h-11"><option value="">Not saying</option><option value="yes">Yes</option><option value="no">No</option></select></div>
          </div>
        </fieldset>

        <fieldset className="card space-y-3 p-4 sm:p-5">
          <legend className="px-1 text-lg font-semibold">2. Change one thing</legend>
          <div className="flex flex-wrap gap-2">
            {QUICK.map((q) => (
              <button key={q.label} type="button" onClick={() => { setDetail(q.detail); setValue(q.value); setAnswer(null); }} className="btn-ghost min-h-11">{q.label}</button>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div><label htmlFor="wi-detail" className="field-label">What changes</label>
              <select id="wi-detail" value={detail} onChange={(e) => { setDetail(e.target.value as ChangeId); setValue(""); setAnswer(null); }} className="field-input min-h-11">
                {CHANGES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select></div>
            <div><label htmlFor="wi-value" className="field-label">New value</label>
              {kind === "number" ? <input id="wi-value" type="number" inputMode="numeric" min={0} value={value} onChange={(e) => setValue(e.target.value)} className="field-input min-h-11" />
                : kind === "state" ? <select id="wi-value" value={value} onChange={(e) => setValue(e.target.value)} className="field-input min-h-11"><option value="">Choose</option>{STATES.map((s) => <option key={s}>{s}</option>)}</select>
                : kind === "gender" ? <select id="wi-value" value={value} onChange={(e) => setValue(e.target.value)} className="field-input min-h-11"><option value="">Choose</option><option value="female">Woman</option><option value="male">Man</option><option value="other">Other</option></select>
                : <select id="wi-value" value={value} onChange={(e) => setValue(e.target.value)} className="field-input min-h-11"><option value="">Choose</option><option value="yes">Yes</option><option value="no">No</option></select>}
            </div>
          </div>
          <button type="submit" disabled={busy} className="btn-primary min-h-11 w-full justify-center text-[15px] sm:w-auto">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ArrowRight className="h-4 w-4" aria-hidden="true" />} See what changes
          </button>
        </fieldset>
      </form>

      {error && <ErrorText title="Could not check" onRetry={() => run()}>{error}</ErrorText>}

      {answer && (
        <section aria-labelledby="wi-result" className="space-y-3">
          <h2 id="wi-result" ref={resultRef} tabIndex={-1} className="text-lg" data-testid="what-if-summary">
            If {detailLabel(answer.changed)} becomes {answer.value === true ? "yes" : answer.value === false ? "no" : String(answer.value)}: <span className="num">{answer.before}</span> → <span className="num">{answer.after}</span> schemes whose stored rules you meet
          </h2>
          <SourceLabel retrieval={false} />
          <p className="text-xs text-slate-600">Counts only schemes where every stored rule is met and nothing is missing. Not an official eligibility decision.</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {([["Open", answer.opened, answer.opened_total, Plus, "text-emerald-700"], ["Close", answer.closed, answer.closed_total, Minus, "text-red-700"]] as const).map(([title, list, total, Icon, color]) => (
              <div key={title} className="card p-4" data-testid={`what-if-${title.toLowerCase()}`}>
                <h3 className={`flex items-center gap-1.5 text-[15px] font-semibold ${color}`}><Icon className="h-4 w-4" aria-hidden="true" />{title}: <span className="num">{total}</span></h3>
                {list.length === 0 ? <p className="mt-1 text-sm text-slate-600">None.</p> : (
                  <ul className="mt-2 space-y-1 text-sm">{list.map((s) => <li key={s.policy_id}>{s.scheme_name} <span className="text-slate-600">({s.jurisdiction})</span></li>)}</ul>
                )}
                {total > list.length && <p className="mt-1 text-xs text-slate-600">and <span className="num">{total - list.length}</span> more</p>}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
