"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Menu } from "lucide-react";
import { ThemeToggle } from "@/lib/theme";
import { HelpChat } from "@/components/HelpChat";
import { LanguagePicker } from "@/lib/i18n";

export function TopHeader({ onOpenMobileMenu }: { onOpenMobileMenu?: () => void }) {
  const [query, setQuery] = useState("");
  const router = useRouter();
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) router.push(`/assistant?q=${encodeURIComponent(query)}`);
  };
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 sm:px-6">
      <div className="flex max-w-2xl flex-1 items-center gap-3">
        <button type="button" onClick={onOpenMobileMenu} className="rounded-md p-2 text-slate-700 hover:bg-slate-100 md:hidden" aria-label="Open navigation menu">
          <Menu className="h-5 w-5" />
        </button>
        <form onSubmit={submit} className="relative flex-1" role="search">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-600" aria-hidden="true" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} maxLength={2000} aria-label="Ask a question"
            placeholder="Ask about a scheme..."
            className="w-full rounded-md border border-slate-300 bg-slate-50 py-1.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-500 focus:border-blue-600 focus:outline-none" />
        </form>
      </div>
      <div className="flex items-center gap-1"><LanguagePicker /><HelpChat /><ThemeToggle /></div>
    </header>
  );
}
