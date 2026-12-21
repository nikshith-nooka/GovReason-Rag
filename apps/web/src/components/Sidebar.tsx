"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, MessageSquare, Layers, CheckSquare, GitCommit, Columns, ShieldCheck, Info, Database, X, Scale, Sparkle, SlidersHorizontal } from "lucide-react";
import { PAGES, type PagePath } from "@/lib/pages";

const ICONS: Partial<Record<PagePath, typeof Info>> = {
  "/assistant": MessageSquare, "/life-events": Sparkle, "/what-if": SlidersHorizontal, "/eligibility": CheckSquare, "/schemes": Layers, "/timeline": GitCommit, "/compare": Columns,
  "/evidence": ShieldCheck, "/dashboard": LayoutDashboard, "/about": Info, "/your-data": Database,
};
export const NAV_ITEMS = (Object.keys(ICONS) as PagePath[]).map((href) => ({ href, label: PAGES[href].nav, icon: ICONS[href]! }));

export function Sidebar({ mobileOpen = false, onClose }: { mobileOpen?: boolean; onClose?: () => void }) {
  const pathname = usePathname().replace(/\/+$/, "") || "/";
  const content = (
    <div className="flex h-full select-none flex-col justify-between border-r border-slate-200 bg-white">
      <div>
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <Link href="/" onClick={onClose} className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-blue-600 text-white"><Scale className="h-4 w-4" aria-hidden="true" /></span>
            <span className="text-lg font-semibold tracking-tight text-slate-900">GovReason</span>
          </Link>
          {onClose && (
            <button type="button" onClick={onClose} className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 md:hidden" aria-label="Close menu">
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
        <nav className="space-y-0.5 p-3" aria-label="Main">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link key={href} href={href} onClick={onClose} aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium ${active ? "bg-blue-50 font-semibold text-blue-700" : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"}`}>
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
      <p className="border-t border-slate-200 p-4 text-[11px] leading-relaxed text-slate-600">
        Answers come from keyword search and written rules, plus one small model of ours for life events and, if you tap Speak, a speech model in your browser. No language model (LLM) is used.
      </p>
    </div>
  );
  return (
    <>
      <aside className="sticky top-0 z-20 hidden h-screen w-60 shrink-0 overflow-y-auto md:flex">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="fixed inset-0 bg-black/50" onClick={onClose} />
          <div className="relative z-10 h-full w-72 max-w-[80vw] animate-fade-up">{content}</div>
        </div>
      )}
    </>
  );
}
