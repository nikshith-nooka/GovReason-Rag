"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUp } from "lucide-react";
import { ASK_EXAMPLES } from "@/lib/examples";

/** The Ask card's search box: sends the question to Ask (/assistant?q=...), where the API answers it. */
export function AskBox() {
  const [q, setQ] = useState("");
  const router = useRouter();
  const go = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(q.trim() ? `/assistant?q=${encodeURIComponent(q.trim())}` : "/assistant");
  };
  return (
    <div className="lift space-y-3">
      <form onSubmit={go} className="flex items-center gap-2 rounded-full border border-slate-200 bg-white/90 py-1.5 pl-4 pr-1.5 shadow-sm transition-shadow focus-within:border-blue-400 focus-within:ring-4 focus-within:ring-blue-200/60">
        <input value={q} onChange={(e) => setQ(e.target.value)} maxLength={2000} aria-label="Ask a question"
          placeholder="Ask about a scheme, a limit or documents"
          className="min-w-0 flex-1 bg-transparent py-1.5 text-[15px] text-slate-900 placeholder:text-slate-500 focus:outline-none" />
        <button type="submit" aria-label="Ask" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-grad text-snow shadow-glow transition hover:brightness-110">
          <ArrowUp className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>
      <ul className="flex flex-wrap gap-2" aria-label="Example questions">
        {ASK_EXAMPLES.slice(0, 3).map((x) => (
          <li key={x.query}><Link href={`/assistant?q=${encodeURIComponent(x.query)}`} className="chip bg-white/80">{x.label}</Link></li>
        ))}
      </ul>
    </div>
  );
}
