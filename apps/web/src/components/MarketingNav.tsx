"use client";

// The floating pill nav on every page (issue #31): our mark, a Features menu with every tool, Explore schemes, How it
// works, About; then language, Help, theme and the "Ask GovReason" pill. On phones the links fold into one menu.
// There are no accounts, so there is no sign-up or login here.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronDown, Menu, X, MessageSquare, Sparkle, SlidersHorizontal, CheckSquare, Layers, GitCommit, Columns, ShieldCheck,
  LayoutDashboard, Database, ArrowUpRight,
} from "lucide-react";
import { ThemeToggle } from "@/lib/theme";
import { HelpChat } from "@/components/HelpChat";
import { LanguagePicker, useT } from "@/lib/i18n";
import { LogoMark } from "@/components/Logo";

const FEATURES: [string, typeof Layers][] = [
  ["/assistant", MessageSquare], ["/life-events", Sparkle], ["/what-if", SlidersHorizontal], ["/eligibility", CheckSquare],
  ["/schemes", Layers], ["/timeline", GitCommit], ["/compare", Columns], ["/evidence", ShieldCheck], ["/dashboard", LayoutDashboard],
  ["/your-data", Database],
];

function FeatureList({ onPick, current }: { onPick: () => void; current: string }) {
  const t = useT();
  return (
    <ul className="grid gap-1 sm:grid-cols-2">
      {FEATURES.map(([href, Icon]) => {
        const [label, desc] = t.navItems[href];
        return (
          <li key={href}>
            <Link href={href} onClick={onPick} aria-current={current === href ? "page" : undefined}
              className="group flex items-start gap-3 rounded-2xl p-2.5 transition-colors hover:bg-blue-50 aria-[current=page]:bg-blue-50">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-lavender text-blue-700">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm font-semibold text-slate-900">{label}</span>
                <span className="block text-[13px] leading-snug text-slate-600">{desc}</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function MarketingNav() {
  const t = useT();
  const pathname = usePathname().replace(/\/+$/, "") || "/";
  const [features, setFeatures] = useState(false);
  const [mobile, setMobile] = useState(false);
  const featuresRef = useRef<HTMLLIElement>(null);
  const close = () => { setFeatures(false); setMobile(false); };

  // Close on Escape, on a click outside, and after moving to another page.
  useEffect(close, [pathname]);
  useEffect(() => {
    if (!features && !mobile) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    const click = (e: MouseEvent) => { if (features && !featuresRef.current?.contains(e.target as Node)) setFeatures(false); };
    document.addEventListener("keydown", key);
    document.addEventListener("mousedown", click);
    return () => { document.removeEventListener("keydown", key); document.removeEventListener("mousedown", click); };
  }, [features, mobile]);

  const link = "rounded-full px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 aria-[current=page]:text-slate-900";
  return (
    <header className="sticky top-0 z-50 px-3 pt-3 sm:px-5">
      <a href="#main" className="sr-only rounded-full bg-white px-4 py-2 text-sm font-semibold focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60]">Skip to content</a>
      <div className="glass relative mx-auto flex max-w-6xl items-center justify-between gap-2 rounded-full py-1.5 pl-2.5 pr-1.5 shadow-sm sm:pl-4">
        <Link href="/" className="flex shrink-0 items-center gap-2.5 rounded-full" aria-label="GovReason home">
          <LogoMark />
          <span className="hidden text-[17px] font-semibold tracking-tight text-slate-900 min-[420px]:inline">GovReason</span>
        </Link>

        {/* One nav for both sizes: a row from md up, a panel under the pill on phones (hidden until opened). */}
        <nav aria-label="Main"
          className={`${mobile ? "absolute inset-x-0 top-[calc(100%+0.5rem)] block max-h-[75vh] overflow-y-auto rounded-[28px] border border-slate-200 bg-white p-3 shadow-lg" : "hidden"} lg:static lg:block lg:max-h-none lg:overflow-visible lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none`}>
          <ul className="flex flex-col gap-1 lg:flex-row lg:items-center lg:gap-0.5">
            <li ref={featuresRef} className="relative hidden lg:block">
              <button type="button" onClick={() => setFeatures((v) => !v)} aria-expanded={features} aria-controls="features-menu" className={`${link} inline-flex items-center gap-1`}>
                {t.navFeatures}<ChevronDown className={`h-4 w-4 transition-transform ${features ? "rotate-180" : ""}`} aria-hidden="true" />
              </button>
              {features && (
                <div id="features-menu" className="animate-fade-up absolute left-0 top-[calc(100%+0.75rem)] w-[min(40rem,calc(100vw-2rem))] rounded-[28px] border border-slate-200 bg-white p-3 shadow-lg">
                  <FeatureList onPick={close} current={pathname} />
                </div>
              )}
            </li>
            <li className="lg:hidden"><p className="px-2.5 pb-1 pt-1 text-[13px] font-semibold text-slate-600">{t.navFeatures}</p><FeatureList onPick={close} current={pathname} /></li>
            <li className="mt-2 border-t border-slate-200 pt-2 lg:mt-0 lg:border-0 lg:pt-0"><Link href="/schemes" onClick={close} aria-current={pathname === "/schemes" ? "page" : undefined} className={`${link} block`}>{t.navExplore}</Link></li>
            <li><Link href="/#how-it-works" onClick={close} className={`${link} block`}>{t.navHow}</Link></li>
            <li><Link href="/about" onClick={close} aria-current={pathname === "/about" ? "page" : undefined} className={`${link} block`}>{t.navAbout}</Link></li>
            <li className="pt-2 sm:hidden"><Link href="/assistant" onClick={close} className="btn-grad w-full justify-center">{t.navAsk}</Link></li>
          </ul>
        </nav>

        <div className="flex min-w-0 items-center gap-0.5 sm:gap-1">
          <LanguagePicker />
          <HelpChat />
          <ThemeToggle />
          <Link href="/assistant" className="btn-grad ml-1 hidden whitespace-nowrap px-4 py-2 sm:inline-flex">
            {t.navAsk}<ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <button type="button" onClick={() => setMobile((v) => !v)} aria-expanded={mobile} aria-label={mobile ? "Close navigation menu" : "Open navigation menu"}
            className="rounded-full p-1.5 text-slate-700 hover:bg-slate-100 sm:p-2 lg:hidden">
            {mobile ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
      </div>
    </header>
  );
}
