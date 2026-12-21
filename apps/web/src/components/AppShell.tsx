"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sidebar } from "@/components/Sidebar";
import { TopHeader } from "@/components/TopHeader";
import { MarketingNav } from "@/components/MarketingNav";
import { PATHS } from "@/lib/pages";

function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white py-5">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 text-xs text-slate-600 sm:flex-row sm:px-6">
        <span>GovReason is a student research project, not an official eligibility decision. Confirm on the official portal.</span>
        <nav className="flex gap-4" aria-label="Footer">
          <Link href="/about" className="hover:text-blue-700">About</Link>
          <Link href="/your-data" className="hover:text-blue-700">Your data</Link>
          <a href="https://github.com/nikshith-nooka/GovReason-Rag" className="hover:text-blue-700">Source code</a>
        </nav>
      </div>
    </footer>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname().replace(/\/+$/, "") || "/";
  const [mobileOpen, setMobileOpen] = useState(false);
  // The home page and the not-found page use the simple top bar.
  const known = (PATHS as readonly string[]).includes(pathname);

  if (pathname === "/" || !known) {
    return (
      <div className="flex min-h-screen flex-col bg-slate-50">
        <MarketingNav />
        <main className="flex-1">{children}</main>
        <Footer />
      </div>
    );
  }

  const isAssistant = pathname === "/assistant";
  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      <Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
      <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        <TopHeader onOpenMobileMenu={() => setMobileOpen(true)} />
        <main tabIndex={0} className={isAssistant
          ? "mx-auto flex min-h-0 w-full max-w-[1700px] flex-1 flex-col overflow-hidden p-3 sm:p-4 lg:p-5"
          : "mx-auto min-h-0 w-full max-w-[1600px] flex-1 overflow-y-auto p-3.5 sm:p-5 lg:p-7"}>
          {children}
        </main>
      </div>
    </div>
  );
}
