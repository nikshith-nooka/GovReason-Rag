"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MarketingNav } from "@/components/MarketingNav";
import { LogoMark } from "@/components/Logo";
import { PATHS } from "@/lib/pages";

function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-200/80">
      <div className="mx-auto grid max-w-6xl gap-6 px-5 py-10 text-[13px] text-slate-600 sm:grid-cols-[1fr_auto] sm:px-6">
        <div className="max-w-xl space-y-2">
          <p className="flex items-center gap-2 font-semibold text-slate-900"><LogoMark className="h-6 w-6" />GovReason</p>
          <p>A student research project, not an official eligibility decision. Confirm on the official portal.</p>
          <p>Answers come from keyword search and written rules, plus one small model of ours for life events and, if you tap Speak, a speech model in your browser. No language model (LLM) is used.</p>
        </div>
        <nav className="flex flex-wrap gap-x-5 gap-y-2 sm:flex-col sm:items-end" aria-label="Footer">
          <Link href="/about" className="hover:text-blue-700">About</Link>
          <Link href="/your-data" className="hover:text-blue-700">Your data</Link>
          <a href="https://github.com/nikshith-nooka/GovReason-Rag" className="hover:text-blue-700">Source code</a>
        </nav>
      </div>
    </footer>
  );
}

/** One shell for every page: the floating pill nav, the page, the footer. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname().replace(/\/+$/, "") || "/";
  // The home page and the not-found page lay out their own width.
  const wide = pathname === "/" || !(PATHS as readonly string[]).includes(pathname);
  return (
    <div className="relative flex min-h-screen flex-col">
      <MarketingNav />
      <main id="main" tabIndex={-1} className={wide ? "flex-1 focus:outline-none" : "mx-auto w-full max-w-6xl flex-1 px-4 pt-8 focus:outline-none sm:px-6 sm:pt-10"}>
        {children}
      </main>
      <Footer />
    </div>
  );
}
