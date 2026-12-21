"use client";

import Link from "next/link";
import { Scale } from "lucide-react";
import { ThemeToggle } from "@/lib/theme";
import { HelpChat } from "@/components/HelpChat";

export function MarketingNav() {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label="GovReason home">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-blue-600 text-white"><Scale className="h-4 w-4" aria-hidden="true" /></span>
          <span className="hidden text-lg font-semibold tracking-tight text-slate-900 min-[400px]:inline">GovReason</span>
        </Link>
        <nav className="hidden items-center gap-6 text-sm font-medium text-slate-700 md:flex" aria-label="Main">
          <Link href="/assistant" className="hover:text-blue-700">Ask</Link>
          <Link href="/eligibility" className="hover:text-blue-700">Eligibility</Link>
          <Link href="/schemes" className="hover:text-blue-700">Schemes</Link>
          <Link href="/about" className="hover:text-blue-700">About</Link>
        </nav>
        <div className="flex items-center gap-1 min-[360px]:gap-2">
          <HelpChat />
          <ThemeToggle />
          <Link href="/assistant" className="whitespace-nowrap rounded-md bg-blue-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-blue-700">Open app</Link>
        </div>
      </div>
    </header>
  );
}
