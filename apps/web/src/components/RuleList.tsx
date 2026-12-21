"use client";

import { CheckCircle2, XCircle, HelpCircle, type LucideIcon } from "lucide-react";
import type { SchemeResult } from "@/lib/api";
import { detailLabel, splitRule } from "@/lib/plain";
import { useT } from "@/lib/i18n";

/** Every rule the API checked for one scheme: met, not met, or still needed (with the detail in plain words). */
export function RuleList({ result }: { result: SchemeResult }) {
  const t = useT();
  const rows: [LucideIcon, string, string, string][] = [
    ...result.satisfied_conditions.map((c) => [CheckCircle2, "text-emerald-700", t.askMet, c] as [LucideIcon, string, string, string]),
    ...result.failed_conditions.map((c) => [XCircle, "text-red-700", t.askNotMet, c] as [LucideIcon, string, string, string]),
    ...[...new Set(result.missing_information ?? [])].map((m) => [HelpCircle, "text-amber-800", t.askNeeded, /^\w+$/.test(m) ? detailLabel(m) : m] as [LucideIcon, string, string, string]),
  ];
  if (!rows.length) return <p className="text-[13px] text-slate-600">{t.askNoRule}</p>;
  return (
    <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200">
      {rows.map(([Icon, color, label, raw], i) => {
        const { name, detail } = splitRule(raw);
        return (
          <li key={i} className="flex gap-3 px-3.5 py-2.5 text-[14px] leading-snug">
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${color}`} aria-hidden="true" />
            <span className="min-w-0">
              <span className={`mr-1.5 text-[12px] font-semibold ${color}`}>{label}</span>
              <span className="text-slate-900">{name}</span>
              {detail && <span className="block text-[13px] text-slate-600">{detail}</span>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

