import { Cpu } from "lucide-react";

/**
 * Says which part of the system produced an answer: Retrieval, Rules, and (where one ran) our Model with its
 * confidence. No language model is used anywhere.
 */
export function SourceLabel({ retrieval = "Retrieval: BM25 keyword search", model, className = "" }: {
  retrieval?: string | false;
  model?: { name: string; confidence: number };
  className?: string;
}) {
  return (
    <p className={`flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600 ${className}`} data-testid="source-label">
      <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
      <span className="font-semibold text-slate-700">Source:</span>
      {model && <span className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5">Model: {model.name}, <span className="num">{Math.round(model.confidence * 100)}%</span> sure</span>}
      {retrieval && <span className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5">{retrieval}</span>}
      <span className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5">Verdict: written rules</span>
      <span className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5">Wording: fixed templates (no LLM)</span>
    </p>
  );
}
