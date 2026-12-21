"use client";

import { useRef, useState } from "react";
import { CircleHelp, X } from "lucide-react";
import { answerHelp, REPORT_URL } from "@/lib/help";

type Turn = { q: string; a: string; link?: [string, string] };

/** "Help": questions about GovReason itself, answered in the browser from fixed text (src/lib/help.ts). Works offline. */
export function HelpChat() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [q, setQ] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const ask = (e: React.FormEvent) => {
    e.preventDefault();
    const text = q.trim();
    if (!text) return;
    const hit = answerHelp(text);
    setTurns((t) => [...t, hit
      ? { q: text, a: hit.answer, link: hit.link }
      : { q: text, a: "I can only answer questions about how GovReason works, and I don't know this one. For a scheme question, use Ask. If something is wrong, please report it.", link: [REPORT_URL, "Report a problem"] }]);
    setQ("");
  };
  return (
    <>
      <button type="button" onClick={() => dialog.current?.showModal()} aria-label="Help" title="Help"
        className="rounded-full p-2 text-slate-700 hover:bg-slate-100">
        <CircleHelp className="h-5 w-5" aria-hidden="true" />
      </button>
      <dialog ref={dialog} aria-labelledby="help-title" className="w-[min(28rem,calc(100vw-2rem))] rounded-[28px] border border-slate-200 bg-white p-0 text-slate-900 shadow-lg backdrop:bg-black/30 backdrop:backdrop-blur-sm">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h2 id="help-title" className="text-sm font-semibold">Help: questions about this site</h2>
          <button type="button" onClick={() => dialog.current?.close()} aria-label="Close help" className="rounded-full p-1.5 text-slate-600 hover:bg-slate-100">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="max-h-[50vh] space-y-3 overflow-y-auto px-4 py-3 text-sm" aria-live="polite" data-testid="help-log">
          {turns.length === 0 && <p className="text-slate-600">Ask how GovReason works, what a verdict means, or what is stored. Answers come from this site&apos;s own text and work offline.</p>}
          {turns.map((t, i) => (
            <div key={i} className="space-y-1">
              <p className="font-semibold">{t.q}</p>
              <p data-testid="help-answer">{t.a}</p>
              {t.link && <a href={t.link[0]} className="text-blue-700 underline">{t.link[1]}</a>}
              <p className="text-[11px] text-slate-600">Source: this site&apos;s help text (keyword match, no LLM)</p>
            </div>
          ))}
        </div>
        <form onSubmit={ask} className="flex gap-2 border-t border-slate-200 p-3">
          <input value={q} onChange={(e) => setQ(e.target.value)} maxLength={300} aria-label="Help question" placeholder="e.g. Do you save my data?"
            className="field-input flex-1" />
          <button type="submit" className="btn-primary">Ask</button>
        </form>
        <p className="px-4 pb-3 text-[11px] text-slate-600">
          Something wrong? <a href={REPORT_URL} className="text-blue-700 underline">Report a problem</a>
        </p>
      </dialog>
    </>
  );
}
