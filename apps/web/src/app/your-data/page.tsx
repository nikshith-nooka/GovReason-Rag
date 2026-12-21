"use client";

import { useEffect, useState } from "react";
import { Trash2, CheckCircle2, Download } from "lucide-react";
import { THEME_KEY, applyTheme } from "@/lib/theme";
import { LANG_KEY, setLang } from "@/lib/i18n";

// Everything this site has ever kept in the browser. Questions are sent to the API and not stored anywhere.
const KEYS: Record<string, string> = {
  [THEME_KEY]: "Your light or dark choice",
  [LANG_KEY]: "Your language choice (English, Hindi or Telugu)",
};

export default function YourDataPage() {
  const [stored, setStored] = useState<[string, string][]>([]);
  const [done, setDone] = useState(false);
  const read = () => setStored(Object.keys(KEYS).filter((k) => localStorage.getItem(k) !== null).map((k) => [k, localStorage.getItem(k)!]));
  useEffect(read, []);

  const exportAll = () => {
    const blob = new Blob([JSON.stringify({ site: "https://govreason.nikshith.cv", exported_at: new Date().toISOString(), browser_storage: Object.fromEntries(stored) }, null, 2)], { type: "application/json" });
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: "govreason-your-data.json" });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const deleteAll = () => {
    if (!window.confirm("Delete everything this site keeps in this browser?")) return;
    Object.keys(KEYS).forEach((k) => localStorage.removeItem(k));
    // Offline copies of the pages (service worker cache) and the voice model, if downloaded: not personal, but removed too.
    if ("caches" in window) caches.keys().then((keys) => keys.forEach((k) => caches.delete(k)));
    applyTheme("system");
    setLang("en");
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
        <p className="mt-2 text-xs text-slate-600">For offline use the browser also keeps copies of this site&apos;s pages, the life-event model (0.6 MB) and, if you used Speak, the voice model (about 41 MB). They hold nothing about you; Delete everything removes them too.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={exportAll} className="btn-ghost"><Download className="h-4 w-4" aria-hidden="true" />Export (JSON)</button>
          <button type="button" onClick={deleteAll} className="btn-ghost"><Trash2 className="h-4 w-4" aria-hidden="true" />Delete everything</button>
        </div>
        {done && (
          <p role="status" className="mt-3 flex items-center gap-1.5 text-sm text-emerald-700">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />Deleted. Nothing from this site is left in this browser.
          </p>
        )}
      </section>
    </div>
  );
}
