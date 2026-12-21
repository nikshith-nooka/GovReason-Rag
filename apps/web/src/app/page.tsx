// The home page (issue #31): a centred hero, then an asymmetric bento of eight cards, each opening a working feature.
// Rendered when the site is built. Every number and the example answer come from the repository's data
// (src/lib/facts.ts, src/data/example-answer.json), never typed in by hand.
import Link from "next/link";
import {
  MessageSquare, ArrowUpRight, CheckCircle2, CircleDashed, HeartPulse, Briefcase, HandHeart, GraduationCap, Sprout, Home,
  Baby, Layers, ShieldCheck, BookOpen, Search, Scale, FileText, ChevronDown, ExternalLink, Sparkle,
} from "lucide-react";
import { homeFacts, EXAMPLE_ANSWER } from "@/lib/facts";
import { DECISION_LABEL, ELIGIBILITY_STEPS, splitRule } from "@/lib/plain";
import { SourceLabel } from "@/components/SourceLabel";
import { AskBox } from "@/components/home/AskBox";
import { EventChips } from "@/components/home/EventChips";

const n = (x: number) => x.toLocaleString("en-IN");
const CATEGORY_ICON: Record<string, typeof Home> = {
  "Social Welfare & Security": HandHeart, "Education & Scholarships": GraduationCap, "Employment & MSME": Briefcase,
  "Agriculture & Farmers": Sprout, "Women & Child": Baby, "Health & Medical": HeartPulse, "Housing & Urban": Home,
};
const TILE = ["bg-lavender", "bg-blush", "bg-peach", "bg-lilac"];

function CardTitle({ href, children, icon: Icon }: { href: string; children: React.ReactNode; icon: typeof Home }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <h2 className="text-[22px] font-semibold leading-tight tracking-[-0.02em]">
        <Link href={href} className="stretch focus:outline-none focus-visible:outline-none">{children}</Link>
      </h2>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/70 bg-white/70 text-blue-700 backdrop-blur dark:border-slate-200">
        <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
      </span>
    </div>
  );
}

/** Pages stacked over a glowing sphere, with thin lines between them: the catalogue, as a picture. CSS and SVG only. */
function KnowledgeVisual() {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[300px]" aria-hidden="true">
      <svg viewBox="0 0 300 300" className="absolute inset-0 h-full w-full text-blue-400" fill="none">
        <circle cx="150" cy="150" r="118" stroke="currentColor" strokeOpacity=".28" />
        <circle cx="150" cy="150" r="84" stroke="currentColor" strokeOpacity=".2" />
        <path className="dash-flow" d="M62 78 Q110 110 150 150 M242 92 Q196 118 150 150 M70 236 Q112 194 150 150 M236 224 Q192 196 150 150" stroke="currentColor" strokeOpacity=".7" strokeWidth="1.2" />
        {[[62, 78], [242, 92], [70, 236], [236, 224], [150, 32], [268, 160]].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="3.5" fill="currentColor" fillOpacity=".8" />
        ))}
      </svg>
      <div className="orb pulse-soft absolute left-1/2 top-1/2 h-[42%] w-[42%] -translate-x-1/2 -translate-y-1/2 rounded-full" />
      {[
        ["float-a left-[4%] top-[8%] -rotate-6", "w-[34%]"],
        ["float-b right-[2%] top-[18%] rotate-6", "w-[30%]"],
        ["float-c bottom-[6%] left-[16%] rotate-3", "w-[32%]"],
      ].map(([pos, w]) => (
        <div key={pos} className={`absolute ${pos} ${w} rounded-2xl border border-white/80 bg-white/80 p-2.5 shadow-md backdrop-blur-md dark:border-slate-200 dark:bg-white/70`}>
          <div className="mb-1.5 h-1.5 w-2/3 rounded-full bg-blue-300" />
          <div className="space-y-1">
            <div className="h-1 rounded-full bg-slate-200" /><div className="h-1 w-5/6 rounded-full bg-slate-200" /><div className="h-1 w-3/5 rounded-full bg-slate-200" />
          </div>
          <div className="mt-2 flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-emerald-600/80" /><span className="h-1 flex-1 rounded-full bg-slate-200" /></div>
        </div>
      ))}
    </div>
  );
}

export default function LandingPage() {
  const f = homeFacts();
  const ex = EXAMPLE_ANSWER.response;
  const top = ex.results[0];
  const captured = new Date(EXAMPLE_ANSWER.captured_on).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const measured = new Date(f.measuredOn).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

  return (
    <div className="relative isolate">
      <div className="ambient" />
      <div className="grain pointer-events-none absolute inset-0 -z-10" aria-hidden="true" />

      {/* Hero */}
      <section className="mx-auto max-w-5xl px-5 pb-14 pt-16 text-center sm:pb-20 sm:pt-24">
        <h1 className="mx-auto text-[clamp(2.75rem,7vw,5.25rem)] font-semibold leading-[0.98] tracking-[-0.045em] text-slate-900">
          Government benefits, <span className="sm:whitespace-nowrap">made understandable.</span>
        </h1>
        <p className="mx-auto mt-6 max-w-[34rem] text-[17px] leading-relaxed text-slate-600 sm:text-lg">
          Discover government schemes, understand your eligibility and get reliable answers backed by official sources.
        </p>
        <div className="mt-9 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
          <Link href="/schemes" className="btn-grad justify-center px-7 py-3.5 text-[15px]">Explore Schemes</Link>
          <Link href="/assistant" className="btn-ghost glass justify-center px-7 py-3.5 text-[15px]">Ask GovReason</Link>
        </div>
        <p className="mx-auto mt-6 max-w-md text-[13px] text-slate-600">
          <span className="num">{n(f.schemes)}</span> scheme records, searched by keyword and checked by written rules you can read. Not an official decision.
        </p>
      </section>

      {/* Bento: three bands, the big card alternating sides. */}
      <section aria-label="What you can do" className="rise mx-auto grid max-w-6xl gap-4 px-4 sm:px-6 md:grid-cols-2 lg:grid-cols-12 lg:auto-rows-[minmax(200px,auto)]">

        {/* 1. Ask */}
        <article className="bento wash-peach flex flex-col justify-between gap-6 md:col-span-2 lg:col-span-5 lg:row-span-2">
          <div className="space-y-3">
            <CardTitle href="/assistant" icon={MessageSquare}>Ask GovReason</CardTitle>
            <p className="max-w-sm text-[15px] text-slate-600">Ask in your own words. You get a verdict, every rule that was checked, what is still missing, and the source.</p>
          </div>
          <ul className="space-y-2 text-[14px] text-slate-700">
            {["A verdict from the written rules", "Each rule met, not met or still needed", "The stored source, with its link"].map((x) => (
              <li key={x} className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />{x}</li>
            ))}
          </ul>
          <div className="space-y-4">
            <p className="ml-auto w-fit max-w-[85%] rounded-3xl rounded-br-lg bg-white/85 px-4 py-2.5 text-[15px] text-slate-900 shadow-sm">What government schemes can I benefit from?</p>
            <AskBox />
          </div>
        </article>

        {/* 2. Knowledge visual */}
        <article className="bento wash-lilac flex flex-col justify-between gap-4 lg:col-span-3 lg:row-span-2">
          <div className="flex flex-1 items-center"><KnowledgeVisual /></div>
          <div>
            <h2 className="text-[22px] font-semibold tracking-[-0.02em]">
              <Link href="/dashboard" className="stretch focus:outline-none"><span className="num">{n(f.schemes)}</span> scheme records</Link>
            </h2>
            <p className="mt-1 text-[15px] text-slate-600">Central and State schemes, each with its stored rules and a link to its source page.</p>
          </div>
        </article>

        {/* 6. Life events */}
        <article className="bento wash-blush flex flex-col gap-4 lg:col-span-4 lg:row-span-2">
          <CardTitle href="/life-events" icon={Sparkle}>Life events</CardTitle>
          <p className="text-[15px] text-slate-600">Say what happened. See the schemes it can open, checked against your details.</p>
          <EventChips />
          <p className="mt-auto text-[13px] text-slate-600">A small model of ours reads your words (English, Hindi or Telugu) on your device.</p>
        </article>

        {/* 4. Eligibility steps */}
        <article className="bento wash-lavender flex flex-col gap-5 lg:col-span-3 lg:row-span-2">
          <CardTitle href="/eligibility" icon={CheckCircle2}>Check eligibility</CardTitle>
          <ol className="relative space-y-4 before:absolute before:bottom-4 before:left-[13px] before:top-4 before:w-px before:bg-blue-200">
            {ELIGIBILITY_STEPS.map((s, i) => (
              <li key={s} className="relative flex items-start gap-3">
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold ${i === ELIGIBILITY_STEPS.length - 1 ? "bg-grad text-snow" : "border border-blue-200 bg-white text-blue-700"}`}>{i + 1}</span>
                <span className="leading-tight">
                  <span className="block text-[15px] font-medium text-slate-900">{s}</span>
                  <span className="text-[13px] text-slate-600">{["Age, state, citizenship, studies", "Income and ration card", "Pucca house, town or village", "Every rule, met or missing"][i]}</span>
                </span>
              </li>
            ))}
          </ol>
          <ul className="mt-auto flex flex-wrap gap-1.5">
            <li className="badge badge-success">{DECISION_LABEL.ELIGIBLE}</li>
            <li className="badge badge-saffron">{DECISION_LABEL.CONDITIONALLY_ELIGIBLE}</li>
            <li className="badge badge-neutral">{DECISION_LABEL.INSUFFICIENT_INFORMATION}</li>
            <li className="badge badge-error">{DECISION_LABEL.INELIGIBLE}</li>
          </ul>
        </article>

        {/* 3. Scheme discovery */}
        <article className="bento wash-peach flex flex-col gap-4 lg:col-span-4 lg:row-span-2">
          <CardTitle href="/schemes" icon={Layers}>Explore schemes</CardTitle>
          <p className="text-[15px] text-slate-600">Browse 23 well-known schemes, or ask about any record. Records in the catalogue, by category:</p>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
            {f.categories.map((c, i) => {
              const Icon = CATEGORY_ICON[c.name] ?? Layers;
              return (
                <li key={c.name} className={`flex items-center gap-2.5 rounded-2xl p-2 pr-3 ${TILE[i % TILE.length]}`}>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/80 text-blue-700"><Icon className="h-4 w-4" aria-hidden="true" /></span>
                  <span className="min-w-0 flex-1 text-[13px] font-semibold leading-tight text-slate-900">{c.name}</span>
                  <span className="num text-[12px] text-slate-600">{n(c.count)}</span>
                </li>
              );
            })}
          </ul>
        </article>

        {/* 5. Evidence and trust: a real answer, captured from the API */}
        <article className="bento flex flex-col gap-4 border-blue-200 bg-white md:col-span-2 lg:col-span-5 lg:row-span-2">
          <CardTitle href="/evidence" icon={ShieldCheck}>Evidence you can check</CardTitle>
          <p className="text-[13px] text-slate-600">Example answer from {captured}, as the API returned it.</p>
          <div className="space-y-3 rounded-3xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-[14px] text-slate-700"><span className="font-semibold text-slate-900">Question: </span>{EXAMPLE_ANSWER.question.split("?. ")[0]}?
              <span className="mt-1 block text-[13px] text-slate-600">Then added with the follow-up button: {EXAMPLE_ANSWER.question.split("?. ")[1]}</span></p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[15px] font-semibold text-slate-900">{top.scheme_name}</p>
              <span className="badge badge-success">{DECISION_LABEL[top.decision as keyof typeof DECISION_LABEL]}</span>
            </div>
            <ul className="space-y-1.5">
              {top.satisfied_conditions.map((r) => {
                const { name, detail } = splitRule(r);
                return (
                  <li key={r} className="flex gap-2 text-[13px] leading-snug">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                    <span><span className="text-slate-900">{name}</span>{detail && <span className="text-slate-600">: {detail}</span>}</span>
                  </li>
                );
              })}
            </ul>
            <details className="lift group rounded-2xl border border-blue-200 bg-white">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-2.5 text-[13px] font-semibold text-blue-700 [&::-webkit-details-marker]:hidden">
                <span className="inline-flex items-center gap-1.5"><BookOpen className="h-4 w-4" aria-hidden="true" />Sources ({top.citations.length})</span>
                <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              {top.citations.map((c) => (
                <div key={c.citation_id} className="space-y-1.5 border-t border-slate-200 px-3.5 py-3 text-[13px]">
                  <p className="font-semibold text-slate-900">{c.title}</p>
                  <p className="text-slate-600">{c.authority}, section {c.section}</p>
                  <blockquote className="border-l-2 border-blue-300 pl-3 text-slate-700">{c.clause_text}</blockquote>
                  <a href={c.url} className="inline-flex items-center gap-1 font-semibold text-blue-700 underline">{c.url.replace(/^https?:\/\//, "")}<ExternalLink className="h-3 w-3" aria-hidden="true" /></a>
                </div>
              ))}
            </details>
          </div>
          <SourceLabel />
          <p className="text-[13px] text-slate-600">Not an official eligibility decision. {ex.decision_summary.split(". ").slice(-1)[0]}</p>
        </article>

        {/* 7. How it works */}
        <article id="how-it-works" className="bento wash-lavender scroll-mt-28 flex flex-col gap-5 md:col-span-2 lg:col-span-7">
          <CardTitle href="/about" icon={Scale}>How it works</CardTitle>
          <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              [Search, "Ask", "Your question, in your words."],
              [Layers, "Retrieve", "Keyword search (BM25) finds the schemes."],
              [CheckCircle2, "Verify", "Written rules check your details."],
              [FileText, "Answer", "Fixed templates, with the sources."],
            ].map(([Icon, step, text], i) => {
              const I = Icon as typeof Home;
              return (
                <li key={step as string} className="flex flex-col gap-2 rounded-2xl border border-white/70 bg-white/70 p-3.5 dark:border-slate-200">
                  <span className="flex h-11 items-end gap-2">
                    <span className={`w-1.5 rounded-full bg-grad ${["h-5", "h-7", "h-9", "h-11"][i]}`} aria-hidden="true" />
                    <I className="h-4 w-4 text-blue-700" aria-hidden="true" />
                  </span>
                  <span className="text-[15px] font-semibold text-slate-900">{i + 1}. {step as string}</span>
                  <span className="text-[13px] leading-snug text-slate-600">{text as string}</span>
                </li>
              );
            })}
          </ol>
          <p className="text-[13px] text-slate-600">
            In our test of <span className="num">{f.testQuestions}</span> labelled questions, the right scheme came first for <span className="num">{f.rightFirst}</span> (measured {measured}).
            No language model writes the answers.
          </p>
        </article>

        {/* 8. Government knowledge */}
        <article className="bento wash-blush flex flex-col gap-4 md:col-span-2 lg:col-span-5">
          <CardTitle href="/evidence" icon={BookOpen}>Sources and policy records</CardTitle>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-[13px]">
            {[
              [n(f.citations), "stored citations, one per record or more"],
              [`${n(f.central)} / ${n(f.state)}`, "Central and State records"],
              [n(f.authorities), "issuing authorities"],
              [n(f.rules), "written rules"],
            ].map(([value, label]) => (
              <div key={label} className="flex flex-col-reverse">
                <dt className="text-slate-600">{label}</dt>
                <dd className="num text-[20px] font-semibold tracking-tight text-slate-900">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="lift mt-auto text-[13px] text-slate-600">
            <Link href="/timeline" className="inline-flex items-center gap-1 font-semibold text-blue-700 underline"><span className="num">{f.versioned}</span> schemes with a version history<ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" /></Link>
          </p>
        </article>
      </section>

      <p className="mx-auto mt-8 flex max-w-6xl items-center gap-2 px-6 text-[13px] text-slate-600">
        <CircleDashed className="h-4 w-4 shrink-0" aria-hidden="true" />
        Every card opens the working tool. Ask, Eligibility and Life events need the internet; Help and pages you opened work offline.
      </p>
    </div>
  );
}
