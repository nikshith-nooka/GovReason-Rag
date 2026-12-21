"use client";

import { useEffect, useRef, useState } from "react";
import { Briefcase, Baby, Sprout, Armchair, Accessibility, GraduationCap, HeartCrack, Home, Store, Stethoscope, Heart, ArrowRight, Loader2, ExternalLink, Info } from "lucide-react";
import { checkLifeEvent, DECISION_LABEL, STATES, type CitizenProfile, type LifeEventAnswer, type SchemeResult } from "@/lib/api";
import { classify, loadLifeEventModel, MIN_CONFIDENCE, type EventId } from "@/lib/lifeEvent";
import { detailLabel } from "@/lib/plain";
import { ErrorText } from "@/components/ErrorText";
import { SourceLabel } from "@/components/SourceLabel";
import { MicButton } from "@/components/MicButton";
import { TranslationNotice, useT } from "@/lib/i18n";
import { DocumentPlan } from "@/components/DocumentPlan";
import { WhenNo } from "@/components/WhenNo";

const EVENTS: { id: EventId; label: string; icon: typeof Briefcase }[] = [ // English labels; the page shows t[`ev_${id}`]
  { id: "job_loss", label: "I lost my job", icon: Briefcase },
  { id: "new_baby", label: "We are having a baby", icon: Baby },
  { id: "farming", label: "I started farming", icon: Sprout },
  { id: "senior", label: "I or my parent turned 60", icon: Armchair },
  { id: "disability", label: "I have a disability", icon: Accessibility },
  { id: "student", label: "I am going to college", icon: GraduationCap },
  { id: "widow", label: "My husband died", icon: HeartCrack },
  { id: "housing", label: "We need a house", icon: Home },
  { id: "business", label: "I want to start a business", icon: Store },
  { id: "illness", label: "Someone is very ill", icon: Stethoscope },
  { id: "marriage", label: "A marriage in the family", icon: Heart },
];


const BADGE: Record<SchemeResult["decision"], string> = {
  ELIGIBLE: "badge-success", CONDITIONALLY_ELIGIBLE: "badge-saffron", INSUFFICIENT_INFORMATION: "badge-neutral", INELIGIBLE: "badge-error",
};
const ORDER: SchemeResult["decision"][] = ["ELIGIBLE", "CONDITIONALLY_ELIGIBLE", "INSUFFICIENT_INFORMATION", "INELIGIBLE"];
const num = (v: string) => (v.trim() === "" ? undefined : Number(v));

export default function LifeEventsPage() {
  const t = useT();
  const labelOf = (id: EventId) => t[`ev_${id}`];
  const [text, setText] = useState("");
  const [guess, setGuess] = useState<{ event: EventId; confidence: number } | null>(null);
  const [unsure, setUnsure] = useState(false);
  const [event, setEvent] = useState<EventId | null>(null);
  const [form, setForm] = useState({ state: "", age: "", income: "", gender: "", citizen: "", disability: "" });
  const [answer, setAnswer] = useState<LifeEventAnswer | null>(null);
  const [extra, setExtra] = useState<SchemeResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const detailsRef = useRef<HTMLHeadingElement>(null);
  const resultsRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => { if (event) detailsRef.current?.focus(); }, [event]);
  useEffect(() => { if (answer) resultsRef.current?.focus(); }, [answer]);

  const pick = (id: EventId, fromModel = false) => {
    if (!fromModel) setGuess(null);
    setUnsure(false);
    setEvent(id);
    setAnswer(null);
    setExtra([]);
  };

  const understand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setError(null);
    try {
      const g = classify(await loadLifeEventModel(), text);
      if (g.confidence < MIN_CONFIDENCE) { setGuess(g); setUnsure(true); setEvent(null); return; }
      setGuess(g);
      pick(g.event, true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The event model could not be loaded.");
    }
  };

  const profile = (): CitizenProfile => {
    const custom: Record<string, unknown> = {};
    if (form.citizen) custom.indian_citizen_status = form.citizen === "yes";
    if (form.disability) custom.disability_percentage = Number(form.disability);
    return {
      state: form.state || undefined, age: num(form.age), annual_family_income: num(form.income), gender: form.gender || undefined,
      custom_attributes: custom,
    };
  };

  const show = async (offset = 0) => {
    if (!event) return;
    setBusy(true);
    setError(null);
    try {
      const a = await checkLifeEvent(event, profile(), offset);
      if (offset === 0) { setAnswer(a); setExtra([]); } else setExtra((x) => [...x, ...(a.answer?.results ?? [])]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The API could not be reached.");
    } finally {
      setBusy(false);
    }
  };

  const results = [...(answer?.answer?.results ?? []), ...extra];
  const sorted = [...results].sort((a, b) => ORDER.indexOf(a.decision) - ORDER.indexOf(b.decision));
  const shown = results.length;
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <TranslationNotice />
        <h1 className="mt-2 text-[clamp(1.9rem,4.5vw,2.75rem)] font-semibold leading-tight tracking-[-0.03em]">{t.leTitle}</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-slate-700">{t.leIntro}</p>
      </div>

      <form onSubmit={understand} className="wash-blush space-y-3 rounded-[28px] border border-slate-200 p-5 sm:p-6">
        <label htmlFor="event-text" className="block text-[15px] font-semibold">{t.leSay}</label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input id="event-text" value={text} onChange={(e) => setText(e.target.value)} maxLength={300}
            placeholder={t.lePlaceholder} className="field-input min-h-12 flex-1 rounded-full px-5 text-[15px]" />
          <button type="submit" className="btn-primary min-h-12 justify-center text-[15px]" disabled={!text.trim()}>
            {t.leFind} <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <p className="text-xs text-slate-600">{t.leLocal}</p>
        <MicButton onText={(x) => setText(x)} />
        <div aria-live="polite">
          {guess && !unsure && (
            <div className="rounded-2xl border border-blue-200 bg-white/80 p-3.5 text-sm" data-testid="event-guess">
              {t.leThink} <strong>{labelOf(guess.event)}</strong>.{" "}
              <span className="text-slate-700">{t.leNotRight}</span>
              <SourceLabel className="mt-2" retrieval={false} model={{ name: "life-event classifier (ours)", confidence: guess.confidence }} />
            </div>
          )}
          {unsure && guess && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900" data-testid="event-unsure">
              {t.leUnsure} ({labelOf(guess.event)}: <span className="num">{Math.round(guess.confidence * 100)}%</span>)
            </div>
          )}
        </div>
      </form>

      <fieldset className="space-y-2">
        <legend className="mb-2 text-[15px] font-semibold">{t.lePick}</legend>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {EVENTS.map(({ id, icon: Icon }, i) => (
            <button key={id} type="button" onClick={() => pick(id)} aria-pressed={event === id}
              className={`flex min-h-14 items-center gap-3 rounded-2xl border px-3 py-2.5 text-left text-[15px] font-medium transition-colors ${event === id ? "border-blue-600 bg-blue-50 text-blue-800" : "border-slate-200 bg-white text-slate-900 hover:border-blue-300"}`}>
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-blue-700 ${["bg-lavender", "bg-blush", "bg-peach", "bg-lilac"][i % 4]}`}><Icon className="h-[18px] w-[18px]" aria-hidden="true" /></span>{labelOf(id)}
            </button>
          ))}
        </div>
      </fieldset>

      {event && (
        <section className="card space-y-4 p-5 sm:p-6" aria-labelledby="details-h">
          <h2 id="details-h" ref={detailsRef} tabIndex={-1} className="text-lg">{t.leDetails}</h2>
          <p className="text-sm text-slate-700">{t.leDetailsWhy}</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div><label htmlFor="le-state" className="field-label">{t.state}</label>
              <select id="le-state" value={form.state} onChange={set("state")} className="field-input min-h-11"><option value="">{t.notSaying}</option>{STATES.map((s) => <option key={s}>{s}</option>)}</select></div>
            <div><label htmlFor="le-age" className="field-label">{t.age}</label>
              <input id="le-age" type="number" inputMode="numeric" min={0} max={125} value={form.age} onChange={set("age")} className="field-input min-h-11" /></div>
            <div><label htmlFor="le-income" className="field-label">{t.income}</label>
              <input id="le-income" type="number" inputMode="numeric" min={0} step={1000} value={form.income} onChange={set("income")} placeholder="for example 150000" className="field-input min-h-11" /></div>
            <div><label htmlFor="le-gender" className="field-label">{t.gender}</label>
              <select id="le-gender" value={form.gender} onChange={set("gender")} className="field-input min-h-11"><option value="">{t.notSaying}</option><option value="female">{t.woman}</option><option value="male">{t.man}</option><option value="other">{t.other}</option></select></div>
            <div><label htmlFor="le-citizen" className="field-label">{t.citizen}</label>
              <select id="le-citizen" value={form.citizen} onChange={set("citizen")} className="field-input min-h-11"><option value="">{t.notSaying}</option><option value="yes">{t.yes}</option><option value="no">{t.no}</option></select></div>
            {event === "disability" && (
              <div><label htmlFor="le-dis" className="field-label">Disability % on your certificate</label>
                <input id="le-dis" type="number" inputMode="numeric" min={0} max={100} value={form.disability} onChange={set("disability")} className="field-input min-h-11" /></div>
            )}
          </div>
          <button type="button" onClick={() => show(0)} disabled={busy} className="btn-primary min-h-11 w-full justify-center text-[15px] sm:w-auto">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null} {t.leShow} {labelOf(event)}
          </button>
        </section>
      )}

      {error && <ErrorText title="Could not check" onRetry={event ? () => show(0) : undefined}>{error}</ErrorText>}

      {answer && (
        <section aria-labelledby="results-h" className="space-y-3">
          <h2 id="results-h" ref={resultsRef} tabIndex={-1} className="text-lg" data-testid="event-total">
            <span className="num">{answer.total}</span> {t.leMatch} {labelOf(answer.event as EventId)}
          </h2>
          <SourceLabel retrieval="Finding schemes: written rules over the catalogue" model={guess && guess.event === answer.event ? { name: "life-event classifier (ours)", confidence: guess.confidence } : undefined} />
          {answer.assumed.length > 0 && (
            <p className="flex items-start gap-2 rounded-md border border-slate-200 bg-white p-3 text-sm">
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>From the event you chose we took: {answer.assumed.map((a) => `${detailLabel(a.detail)} = ${a.value === true ? "yes" : String(a.value)}`).join("; ")}. Tell us if that is wrong on the Ask page.</span>
            </p>
          )}
          <p className="text-xs text-slate-600">{t.disclaimer}</p>
          {answer.total === 0 && <p className="text-sm">No scheme in the catalogue matches this event{form.state ? " in your state" : ""}. Try another event, or ask in your own words on the Ask page.</p>}
          <ul className="space-y-2">
            {sorted.map((r) => (
              <li key={r.policy_id} className="card p-5" data-testid="event-scheme">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="text-[15px] font-semibold">{r.scheme_name}</h3>
                  <span className={`badge ${BADGE[r.decision]}`}>{DECISION_LABEL[r.decision]}</span>
                </div>
                {r.benefits_summary && <p className="mt-1 line-clamp-3 text-sm text-slate-700">{r.benefits_summary}</p>}
                {r.decision === "INSUFFICIENT_INFORMATION" && (r.missing_information?.length ?? 0) > 0 && (
                  <p className="mt-2 text-sm">To decide, we need: {[...new Set(r.missing_information)].map(detailLabel).join(", ")}.</p>
                )}
                {r.failed_conditions.length > 0 && <WhenNo result={r} />}
                {r.official_application_url && (
                  <a href={r.official_application_url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-blue-700 underline">
                    Official page <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /><span className="sr-only">(opens in a new tab)</span>
                  </a>
                )}
              </li>
            ))}
          </ul>
          {shown < answer.total && (
            <button type="button" onClick={() => show(shown)} disabled={busy} className="btn-ghost min-h-11 w-full justify-center">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null} Show <span className="num">{Math.min(answer.page_size, answer.total - shown)}</span> more (of <span className="num">{answer.total - shown}</span> left)
            </button>
          )}
          <DocumentPlan results={sorted.filter((r) => r.decision !== "INELIGIBLE")} />
        </section>
      )}
    </div>
  );
}
