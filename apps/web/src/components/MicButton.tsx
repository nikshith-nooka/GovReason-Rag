"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square, Loader2 } from "lucide-react";
import { startRecording, voiceSupported } from "@/lib/speech";
import { useLang, useT } from "@/lib/i18n";

/** Speak instead of typing. The text heard goes into the box (onText) for the person to check; nothing is sent. */
export function MicButton({ onText }: { onText: (text: string) => void }) {
  const lang = useLang();
  const t = useT();
  const [state, setState] = useState<"idle" | "recording" | "working" | "error">("idle");
  const [loaded, setLoaded] = useState<number | null>(null);
  const stop = useRef<null | (() => Promise<string>)>(null);
  // null until checked in the browser: keep the button's room meanwhile, so the page does not jump when it appears.
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => setOk(voiceSupported()), []);
  if (ok === null) return lang === "en" ? <div className="min-h-[4.5rem]" aria-hidden="true" /> : null;
  if (!ok) return null;
  // Hindi and Telugu speech came out as nonsense in our test (eval/speech_eval.mjs), so the mic is English only.
  if (lang !== "en") return <p className="text-xs text-slate-700" data-testid="mic-english-only">{t.micEnglishOnly}</p>;

  const toggle = async () => {
    if (state === "recording" && stop.current) {
      setState("working");
      try { onText(await stop.current()); setState("idle"); } catch { setState("error"); }
      stop.current = null;
      return;
    }
    try {
      stop.current = await startRecording(lang, (p) => setLoaded(Math.round(p)));
      setState("recording");
    } catch {
      setState("error");
    }
  };

  return (
    <div className="min-h-[4.5rem] space-y-1">
      <button type="button" onClick={toggle} disabled={state === "working"} aria-pressed={state === "recording"} data-testid="mic"
        className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold ${state === "recording" ? "border-red-600 bg-red-50 text-red-700" : "border-slate-300 bg-white text-slate-900 hover:border-blue-600"}`}>
        {state === "working" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : state === "recording" ? <Square className="h-4 w-4" aria-hidden="true" /> : <Mic className="h-4 w-4" aria-hidden="true" />}
        {state === "recording" ? t.micStop : t.mic}
      </button>
      <p className="text-xs text-slate-600" aria-live="polite">
        {state === "working" ? (loaded !== null && loaded < 100 ? `${t.micLoading}: ${loaded}%` : t.micWorking) : state === "error" ? t.micError : t.micNote}
      </p>
    </div>
  );
}
