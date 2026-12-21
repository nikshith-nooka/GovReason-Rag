"use client";
import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";

type Choice = "system" | "light" | "dark";
export const THEME_KEY = "govreason-theme";
const media = () => window.matchMedia("(prefers-color-scheme: dark)");

/** Light or dark follows the device unless you pick one; the choice is kept in this browser. */
export function applyTheme(choice: Choice) {
  const dark = choice === "dark" || (choice === "system" && media().matches);
  document.documentElement.classList.toggle("dark", dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#121016" : "#fbfaf8");
}

/** Runs before the page paints (inline in <head>), so there is no flash of the wrong theme. */
export const THEME_SCRIPT = `try{var c=localStorage.getItem("${THEME_KEY}")||"system";if(c==="dark"||(c==="system"&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`;

export function ThemeToggle() {
  const [choice, setChoice] = useState<Choice>("system");
  useEffect(() => setChoice((localStorage.getItem(THEME_KEY) as Choice) || "system"), []);
  const pick = (c: Choice) => {
    setChoice(c);
    if (c === "system") localStorage.removeItem(THEME_KEY); else localStorage.setItem(THEME_KEY, c);
    applyTheme(c);
  };
  useEffect(() => {
    if (choice !== "system") return;
    const m = media(), on = () => applyTheme("system");
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, [choice]);
  const opts: [Choice, string, typeof Sun][] = [["system", "Auto", Monitor], ["light", "Light", Sun], ["dark", "Dark", Moon]];
  return (
    <div role="radiogroup" aria-label="Theme" className="inline-flex rounded-full border border-slate-200 bg-slate-100/80 p-0.5">
      {opts.map(([c, label, Icon]) => (
        <button key={c} type="button" role="radio" aria-checked={choice === c} title={label} onClick={() => pick(c)}
          className={`flex min-h-7 items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold transition-colors ${choice === c ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"}`}>
          <Icon className="h-3.5 w-3.5" aria-hidden="true" /><span className="hidden xl:inline">{label}</span>
        </button>
      ))}
    </div>
  );
}
