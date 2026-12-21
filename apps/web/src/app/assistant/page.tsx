"use client";

// Ask (issue #31 redesign): one centred column. A large question box with suggested questions; each answer is a card
// with the verdict, every rule checked, what is missing and the source label, and an evidence panel that opens on
// request (why, sources with their text, documents, system details). The API does not stream: the loading state says
// what is happening while one request runs.
import { useState, useEffect, useRef } from "react";
import {
  ArrowUp, CheckCircle2, XCircle, HelpCircle, ChevronDown, ExternalLink, Copy, Check, RotateCcw, BookOpen, FileText, Cpu, Plus,
} from "lucide-react";
import { chatWithAssistant, DECISION_LABEL, type ExplainableResponse, type SchemeResult } from "@/lib/api";
import { detailLabel, splitRule } from "@/lib/plain";
import { ASK_EXAMPLES } from "@/lib/examples";
import { ErrorText } from "@/components/ErrorText";
import { SourceLabel } from "@/components/SourceLabel";
import { WhenNo } from "@/components/WhenNo";
import { MicButton } from "@/components/MicButton";
import { LogoMark } from "@/components/Logo";
import { RuleList } from "@/components/RuleList";
import { TranslationNotice, searchOdds, useLang, useT } from "@/lib/i18n";

type Decision = SchemeResult["decision"];

interface Message {
  id: string;
  sender: "user" | "bot";
  text?: string;
  timestamp: string;
  response?: ExplainableResponse;
  result?: SchemeResult;
  clarificationChips?: string[];
  error?: string;
  retryQuery?: string;
}

// An answer for each detail the scheme still needs (added to the previous question, not a new one).
const CLARIFICATIONS: Record<string, string[]> = {
  annual_family_income: ["Income up to ₹3 Lakh / year", "Income up to ₹6 Lakh / year"],
  location_type: ["Urban Resident", "Rural Resident"],
  pucca_house_owned: ["No Pucca House", "I own a pucca house"],
  income_tax_payee: ["I do not pay income tax", "I pay income tax"],
  ekyc_completed: ["eKYC completed", "eKYC not completed"],
};

const BADGE: Record<Decision, string> = {
  ELIGIBLE: "badge-success", CONDITIONALLY_ELIGIBLE: "badge-saffron", INSUFFICIENT_INFORMATION: "badge-neutral", INELIGIBLE: "badge-error",
};
const BADGE_ICON: Record<Decision, typeof Check> = {
  ELIGIBLE: CheckCircle2, CONDITIONALLY_ELIGIBLE: HelpCircle, INSUFFICIENT_INFORMATION: HelpCircle, INELIGIBLE: XCircle,
};

const now = () => new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

function Verdict({ decision }: { decision?: Decision }) {
  if (!decision) return null;
  const Icon = BADGE_ICON[decision];
  return <span className={`badge ${BADGE[decision]}`}><Icon className="h-3.5 w-3.5" aria-hidden="true" />{DECISION_LABEL[decision]}</span>;
}

/** Bold where the API marks **words**; nothing else is changed. */
function Paragraphs({ text }: { text?: string }) {
  return (
    <div className="space-y-2 text-[15px] leading-7 text-slate-900">
      {text?.split("\n").filter((p) => p.trim()).map((p, i) => (
        <p key={i}>{p.split("**").map((part, j) => (j % 2 ? <strong key={j} className="font-semibold">{part}</strong> : part))}</p>
      ))}
    </div>
  );
}

/** The answer as plain text, for the Copy button. */
function plainText(msg: Message): string {
  const r = msg.result, res = msg.response;
  const lines = [r ? `${r.scheme_name}: ${DECISION_LABEL[r.decision]}` : "No matching scheme", "", res?.decision_summary ?? ""];
  if (r) {
    lines.push("", ...r.satisfied_conditions.map((c) => `Met: ${c}`), ...r.failed_conditions.map((c) => `Not met: ${c}`),
      ...(r.missing_information ?? []).map((m) => `Still needed: ${detailLabel(m)}`));
    for (const c of r.citations ?? []) lines.push(`Source: ${c.title}${c.url ? ` (${c.url})` : ""}`);
  }
  lines.push("", "Not an official eligibility decision. Confirm on the official portal.", "From GovReason (keyword search and written rules, no LLM): https://govreason.nikshith.cv");
  return lines.join("\n").trim();
}

/** The evidence panel: opened on request, so the answer itself stays short. */
function Evidence({ msg, id }: { msg: Message; id: string }) {
  const t = useT();
  const r = msg.result, res = msg.response!;
  const trace = res.research_trace;
  return (
    <div id={id} className="animate-fade-up relative mt-4 space-y-5 overflow-hidden rounded-3xl border border-blue-200 bg-blue-50/60 p-4 pl-5 sm:p-5 sm:pl-6">
      <span className="absolute inset-y-0 left-0 w-1 bg-grad" aria-hidden="true" />
      <section className="space-y-2">
        <h3 className="text-[14px] font-semibold">{t.askWhy}</h3>
        {res.why_factors.length ? (
          <ul className="space-y-1.5">
            {res.why_factors.map((f, i) => {
              const tag = f.match(/^\[(.*?)\]/)?.[1];
              const { name, detail } = splitRule(f);
              const against = /Disqualification/.test(tag ?? "");
              return (
                <li key={i} className="rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-[13px] leading-snug">
                  {tag && <span className={`mb-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${against ? "bg-red-50 text-red-700" : "bg-blue-100 text-blue-700"}`}>{tag}</span>}
                  <span className="block text-slate-900">{name}</span>
                  {detail && <span className="block text-slate-600">{detail}</span>}
                </li>
              );
            })}
          </ul>
        ) : <p className="text-[13px] text-slate-600">{t.askNoRule}</p>}
      </section>

      <section className="space-y-2">
        <h3 className="flex items-center gap-1.5 text-[14px] font-semibold"><BookOpen className="h-4 w-4 text-blue-700" aria-hidden="true" />{t.askSources}</h3>
        {r?.citations?.length ? r.citations.map((c, i) => (
          <figure key={i} className="space-y-1.5 rounded-2xl border border-slate-200 bg-white p-3.5 text-[13px]">
            <figcaption className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-slate-900">{c.title}</span>
              {c.version_tag && <span className="badge badge-neutral">{c.version_tag}</span>}
            </figcaption>
            {c.authority && <p className="text-slate-600">{c.authority}{c.section ? `, section ${c.section}` : ""}</p>}
            <blockquote className="border-l-2 border-blue-300 pl-3 text-slate-700">{c.clause_text}</blockquote>
            {c.url && (
              <a href={c.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-blue-700 underline">
                {c.url.replace(/^https?:\/\//, "")}<ExternalLink className="h-3 w-3" aria-hidden="true" /><span className="sr-only">(opens in a new tab)</span>
              </a>
            )}
          </figure>
        )) : <p className="text-[13px] text-slate-600">{t.askNoCitation}</p>}
      </section>

      {(r?.required_documents?.length ?? 0) > 0 && (
        <section className="space-y-2">
          <h3 className="flex items-center gap-1.5 text-[14px] font-semibold"><FileText className="h-4 w-4 text-blue-700" aria-hidden="true" />{t.askDocs}</h3>
          <ul className="flex flex-wrap gap-1.5">{r!.required_documents!.map((d) => <li key={d} className="badge badge-neutral">{d}</li>)}</ul>
        </section>
      )}

      {r?.official_application_url && (
        <a href={r.official_application_url} target="_blank" rel="noopener noreferrer" className="btn-grad">
          {t.askPortal}<ExternalLink className="h-4 w-4" aria-hidden="true" /><span className="sr-only">(opens in a new tab)</span>
        </a>
      )}

      <details className="rounded-2xl border border-slate-200 bg-white text-[13px]">
        <summary className="flex cursor-pointer items-center gap-1.5 px-3.5 py-2.5 font-semibold text-slate-700"><Cpu className="h-4 w-4" aria-hidden="true" />{t.askSystem}</summary>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 border-t border-slate-200 px-3.5 py-3">
          <dt className="text-slate-600">Wording</dt><dd className="text-slate-900">{trace?.llm_provider === "DeterministicPolicyLLM" ? "Fixed templates (no LLM)" : trace?.llm_provider ?? "—"}</dd>
          <dt className="text-slate-600">Search</dt><dd className="text-slate-900">{trace?.dense_retrieval ? "BM25 + dense embeddings (RRF)" : "BM25 keywords only"}</dd>
          <dt className="text-slate-600">Verdict</dt><dd className="text-slate-900">Written rules</dd>
          <dt className="text-slate-600">Details given</dt><dd className="num text-slate-900">{trace?.critical_coverage_pct === undefined ? "—" : `${Math.round(trace.critical_coverage_pct)}% of what the matched schemes check`}</dd>
          <dt className="text-slate-600">Contract</dt><dd className="break-all text-slate-900">{trace?.contract_id ?? "—"}</dd>
        </dl>
      </details>
    </div>
  );
}

function Answer({ msg, onChip, onRetry }: { msg: Message; onChip: (chip: string) => void; onRetry: (q: string) => void }) {
  const t = useT();
  const odds = searchOdds(useLang());
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const r = msg.result, res = msg.response;
  const copy = async () => {
    try { await navigator.clipboard.writeText(plainText(msg)); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* the button stays as it was */ }
  };
  return (
    <article className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <header className="mb-3 flex items-center gap-2 text-[13px] text-slate-600">
        <LogoMark className="h-6 w-6" /><span className="font-semibold text-slate-900">GovReason</span><time className="ml-auto">{msg.timestamp}</time>
      </header>
      {msg.error ? (
        <ErrorText title="The question could not be answered" onRetry={msg.retryQuery ? () => onRetry(msg.retryQuery!) : undefined}>{msg.error}</ErrorText>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-[19px] font-semibold leading-snug tracking-[-0.01em]">{r?.scheme_name ?? "No matching scheme"}</h2>
              {r?.target_group && <p className="mt-0.5 text-[13px] text-slate-600">{t.askMeantFor}: {r.target_group}</p>}
            </div>
            <Verdict decision={r?.decision ?? "INSUFFICIENT_INFORMATION"} />
          </div>
          <SourceLabel />
          {res?.understood_as && (
            <p className="rounded-2xl bg-amber-50 px-3.5 py-2.5 text-[13px] text-amber-900" data-testid="understood-as">
              {t.understood} <span lang="en" className="font-semibold">{res.understood_as}</span>
              <span className="mt-1 block">{t.indicWeak(odds.n, odds.en)}</span>
            </p>
          )}
          <Paragraphs text={res?.decision_summary} />
          {r && (
            <section className="space-y-2" aria-label={t.askRules}>
              <h3 className="text-[13px] font-semibold text-slate-700">{t.askRules}</h3>
              <RuleList result={r} />
            </section>
          )}
          {r && r.failed_conditions.length > 0 && <WhenNo result={r} />}
          {(msg.clarificationChips?.length ?? 0) > 0 && (
            <div className="space-y-1.5">
              <p className="text-[13px] font-semibold text-slate-700">{t.askAddDetail}</p>
              <div className="flex flex-wrap gap-1.5">
                {msg.clarificationChips!.map((chip) => (
                  <button key={chip} type="button" onClick={() => onChip(chip)} className="chip"><Plus className="h-3.5 w-3.5" aria-hidden="true" />{chip}</button>
                ))}
              </div>
            </div>
          )}
          <p className="text-[13px] text-slate-600">{t.notOfficial}</p>
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-4">
            <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls={`ev-${msg.id}`}
              className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-4 py-2 text-[13px] font-semibold text-blue-700 transition-colors hover:bg-blue-100">
              <BookOpen className="h-4 w-4" aria-hidden="true" />{open ? t.askHideEvidence : t.askShowEvidence}
              <span className="num font-normal">({(r?.citations?.length ?? 0)})</span>
              <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
            </button>
            <button type="button" onClick={copy} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-4 py-2 text-[13px] font-semibold text-slate-700 transition-colors hover:border-blue-300 hover:text-slate-900">
              {copied ? <Check className="h-4 w-4 text-emerald-700" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
              <span aria-live="polite">{copied ? t.askCopied : t.askCopy}</span>
            </button>
          </div>
          {open && <Evidence msg={msg} id={`ev-${msg.id}`} />}
        </div>
      )}
    </article>
  );
}

function AssistantContent() {
  const t = useT();
  const lang = useLang();
  const odds = searchOdds(lang);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const lastRef = useRef<HTMLLIElement>(null);
  const hasLoadedUrlQuery = useRef(false);
  const lastQuery = useRef("");

  // Bring the newest message (or the loading card) into view, from its top so a long answer is read from the start.
  useEffect(() => {
    if (!messages.length) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    lastRef.current?.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
  }, [messages.length, isLoading]);

  // ?q=... (from the home page and other screens) is asked once. Read after load, so the page itself is built ahead
  // of time with its empty state (no "Loading…" placeholder that then jumps).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const q = params.get("q") || params.get("query");
    if (q && !hasLoadedUrlQuery.current) {
      hasLoadedUrlQuery.current = true;
      handleSend(q);
    }
  }, []);

  // A clarification chip adds a detail to the previous question instead of starting a new one.
  const handleSend = async (textToSend?: string, isClarification = false) => {
    const q = (textToSend || input).trim();
    if (!q || isLoading) return;
    setMessages((prev) => [...prev, { id: `msg-${Date.now()}`, sender: "user", text: q, timestamp: now() }]);
    if (!textToSend) setInput("");
    setIsLoading(true);
    const fullQuery = isClarification && lastQuery.current ? `${lastQuery.current}. ${q}` : q;
    lastQuery.current = fullQuery;
    try {
      const res = await chatWithAssistant(fullQuery);
      const top = res.results?.[0];
      let chips = (top?.missing_information ?? []).flatMap((field) => CLARIFICATIONS[field] ?? []);
      if (chips.length === 0) chips = ["Required documents"];
      setMessages((prev) => [...prev, { id: `msg-${Date.now() + 1}`, sender: "bot", timestamp: now(), response: res, result: top, clarificationChips: chips }]);
    } catch (err) {
      setMessages((prev) => [...prev, {
        id: `msg-${Date.now() + 1}`, sender: "bot", timestamp: now(), retryQuery: fullQuery,
        error: `No scheme was checked. ${err instanceof Error ? err.message : "The API could not be reached."}`,
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const empty = messages.length === 0 && !isLoading;
  const lastBot = [...messages].reverse().find((m) => m.sender === "bot");
  // The question box: big and centred before the first question, then after the answers (not pinned over them).
  const composer = (
    <div className={empty ? "space-y-3" : "space-y-2 rounded-[28px] border border-slate-200 bg-white/70 p-2.5"}>
      <form onSubmit={(e) => { e.preventDefault(); handleSend(); }}
        className={`flex items-center gap-2 rounded-full border border-slate-200 bg-white pl-5 pr-2 shadow-sm transition-shadow focus-within:border-blue-400 focus-within:ring-4 focus-within:ring-blue-200/60 ${empty ? "py-2.5" : "py-1.5"}`}>
        <input type="text" value={input} onChange={(e) => setInput(e.target.value)} aria-label="Your question" placeholder={t.askPlaceholder} maxLength={2000}
          className={`min-w-0 flex-1 bg-transparent text-slate-900 placeholder:text-slate-500 focus:outline-none ${empty ? "py-1.5 text-[17px]" : "py-1 text-[15px]"}`} />
        <button type="submit" disabled={isLoading || !input.trim()} aria-label="Send message"
          className={`flex shrink-0 items-center justify-center rounded-full bg-grad text-snow shadow-glow transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none ${empty ? "h-11 w-11" : "h-9 w-9"}`}>
          <ArrowUp className="h-5 w-5" aria-hidden="true" />
        </button>
      </form>
      <div className={empty ? "space-y-2 px-1" : "flex flex-wrap items-start gap-x-4 gap-y-1 px-2"}>
        {/* In a conversation each answer carries this warning itself, so the box stays small. */}
        {lang !== "en" && empty && <p className="text-xs text-amber-900" data-testid="indic-search-note">{t.indicWeak(odds.n, odds.en)}</p>}
        <MicButton onText={(x) => setInput(x)} />
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-3xl pb-4">
      <TranslationNotice />
      {empty ? (
        <div className="pt-6 sm:pt-12">
          <h1 className="text-center text-[clamp(2rem,5vw,3.25rem)] font-semibold leading-[1.05] tracking-[-0.035em]">{t.askTitle}</h1>
          <p className="mx-auto mt-4 max-w-xl text-center text-[15px] leading-relaxed text-slate-600">{t.askIntro}</p>
          <div className="mt-8">{composer}</div>
          <section className="mt-10" aria-labelledby="suggest-h">
            <h2 id="suggest-h" className="mb-3 text-[13px] font-semibold text-slate-700">{t.askSuggest}</h2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {ASK_EXAMPLES.map((x, i) => (
                <li key={x.query}>
                  <button type="button" onClick={() => handleSend(x.query)}
                    className={`group h-full w-full rounded-3xl border border-slate-200 p-4 text-left transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md ${["wash-peach", "wash-lavender", "wash-blush", "wash-lilac"][i % 4]}`}>
                    <span className="block text-[13px] font-semibold text-blue-700">{x.label}</span>
                    <span className="mt-1 block text-[15px] leading-snug text-slate-900">{x.query}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
          <p className="mt-6 text-center text-[13px] text-slate-600">{t.notOfficial}</p>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between gap-3 pb-4">
            <h1 className="text-xl font-semibold tracking-[-0.02em]">{t.askTitle}</h1>
            <button type="button" onClick={() => { setMessages([]); lastQuery.current = ""; }} className="chip">
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />{t.askNew}
            </button>
          </div>
          <p className="sr-only" aria-live="polite">{lastBot ? (lastBot.error ? "The question could not be answered." : `Answer: ${lastBot.result?.scheme_name ?? "No matching scheme"}, ${DECISION_LABEL[lastBot.result?.decision ?? "INSUFFICIENT_INFORMATION"]}.`) : ""}</p>
          <ol className="space-y-5 pb-6">
            {messages.map((msg, i) => (
              <li key={msg.id} ref={i === messages.length - 1 && !isLoading ? lastRef : undefined} className="scroll-mt-28">
                {msg.sender === "user" ? (
                  <div className="ml-auto w-fit max-w-[88%] rounded-3xl rounded-br-lg bg-lavender px-4 py-3 text-[15px] leading-relaxed text-slate-900">
                    {msg.text}
                    <span className="mt-1 block text-right text-[11px] text-slate-600">{msg.timestamp}</span>
                  </div>
                ) : (
                  <Answer msg={msg} onChip={(c) => handleSend(c, true)} onRetry={(q) => handleSend(q)} />
                )}
              </li>
            ))}
            {isLoading && (
              <li ref={lastRef} className="scroll-mt-28">
                <div role="status" className="rounded-[28px] border border-slate-200 bg-white p-5 sm:p-6">
                  <p className="flex items-center gap-2 text-[15px] font-medium text-slate-900">
                    <span className="flex gap-1" aria-hidden="true"><span className="thinking-dot" /><span className="thinking-dot" /><span className="thinking-dot" /></span>
                    {t.askLoading}
                  </p>
                  <p className="mt-1 text-[13px] text-slate-600">{t.askLoadingNote}</p>
                  <div className="mt-4 space-y-2" aria-hidden="true">
                    <div className="skeleton h-4 w-2/3 rounded-full" /><div className="skeleton h-3 w-full rounded-full" /><div className="skeleton h-3 w-5/6 rounded-full" />
                  </div>
                </div>
              </li>
            )}
          </ol>
          {composer}
        </>
      )}
    </div>
  );
}

export default function AssistantPage() {
  return <AssistantContent />;
}
