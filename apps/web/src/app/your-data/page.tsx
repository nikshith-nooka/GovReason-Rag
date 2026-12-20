"use client";

import { useEffect, useState } from "react";
import { Trash2, CheckCircle2 } from "lucide-react";
import { THEME_KEY, applyTheme } from "@/lib/theme";

// Everything this site has ever kept in the browser. Questions are sent to the API and not stored anywhere.
const KEYS: Record<string, string> = {
  [THEME_KEY]: "Your light or dark choice",
  govreasonrag_lang: "Language choice from an older version of this site (the menu was removed)",
};

export default function YourDataPage() {
  const [stored, setStored] = useState<[string, string][]>([]);
  const [done, setDone] = useState(false);
  const read = () => setStored(Object.keys(KEYS).filter((k) => localStorage.getItem(k) !== null).map((k) => [k, localStorage.getItem(k)!]));
  useEffect(read, []);

  const deleteAll = () => {
    if (!window.confirm("Delete everything this site keeps in this browser?")) return;
    Object.keys(KEYS).forEach((k) => localStorage.removeItem(k));
    applyTheme("system");
    read();
    setDone(true);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Your data</h1>
        <p className="mt-1 text-sm text-slate-600">There are no accounts. Nothing about you is stored on a server: a question goes to the API, is answered, and is not saved or logged by this app.</p>
      </div>
      <section className="card p-5">
        <h2 className="text-base font-semibold">Kept in this browser</h2>
        {stored.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">Nothing. (<span className="num">0</span> items)</p>
        ) : (
          <ul className="mt-2 space-y-1 text-sm">
            {stored.map(([k, v]) => (
              <li key={k}><span className="font-medium">{KEYS[k]}</span>: <code className="num text-xs">{v}</code></li>
            ))}
          </ul>
        )}
        <button type="button" onClick={deleteAll} className="btn-ghost mt-4"><Trash2 className="h-4 w-4" aria-hidden="true" />Delete everything</button>
        {done && (
          <p role="status" className="mt-3 flex items-center gap-1.5 text-sm text-emerald-700">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />Deleted. Nothing from this site is left in this browser.
          </p>
        )}
      </section>
    </div>
  );
}
