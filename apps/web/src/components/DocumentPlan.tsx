import { ExternalLink, FileText } from "lucide-react";
import type { SchemeResult } from "@/lib/api";
import { combineTable, documentPlan, mostUseful, type CombineStatus } from "@/lib/documents";

const STATUS: Record<CombineStatus, [string, string]> = {
  cannot: ["No", "badge-error"],
  "may-not": ["Maybe not", "badge-saffron"],
  can: ["Yes, its text says so", "badge-success"],
  "not-verified": ["Not verified", "badge-neutral"],
};

/** One checklist for all the schemes shown, and which of them can be taken together. */
export function DocumentPlan({ results }: { results: SchemeResult[] }) {
  if (!results.length) return null;
  const plan = documentPlan(results);
  const top = mostUseful(plan);
  const rows = combineTable(results);
  return (
    <div className="space-y-4">
      <section className="card p-4 sm:p-5" aria-labelledby="docs-h" data-testid="document-plan">
        <h2 id="docs-h" className="flex items-center gap-2 text-lg"><FileText className="h-5 w-5" aria-hidden="true" />Your document checklist</h2>
        <p className="mt-1 text-sm text-slate-700">
          One list for the <span className="num">{results.length}</span> schemes shown. Get certificates first: an office issues them, and other applications ask for them.
        </p>
        {top && (
          <p className="mt-2 rounded-md border border-blue-200 bg-blue-50 p-3 text-sm" data-testid="most-useful">
            Most useful: <strong>{top.name}</strong>, needed by <span className="num">{top.schemes.length}</span> of <span className="num">{results.length}</span> schemes.
          </p>
        )}
        <ol className="mt-3 space-y-2">
          {plan.map((d, i) => (
            <li key={d.name} className="flex gap-3 rounded-md border border-slate-200 p-3 text-sm">
              <span className="num font-semibold text-slate-600">{i + 1}.</span>
              <div>
                <p className="font-semibold">{d.name}{d.certificate && <span className="badge badge-neutral ml-2">Certificate</span>}</p>
                <p className="text-slate-700">Needed by <span className="num">{d.schemes.length}</span> {d.schemes.length === 1 ? "scheme" : "schemes"}{d.schemes.length <= 3 ? `: ${d.schemes.join(", ")}` : ""}.</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-xs text-slate-600">
          Source: the document lists stored in the catalogue, merged by written rules. For most schemes the catalogue stores the same three documents
          (Aadhaar, bank passbook, proof of residence), so the official page may ask for more. Which office issues a certificate is not stored here.
        </p>
      </section>

      <section className="card p-4 sm:p-5" aria-labelledby="combine-h" data-testid="combine-table">
        <h2 id="combine-h" className="text-lg">Can these be taken together?</h2>
        <p className="mt-1 text-sm text-slate-700">Only what a source says. Where nothing does, we write &quot;Not verified&quot; instead of guessing.</p>
        <div className="mt-3 overflow-x-auto" tabIndex={0} role="region" aria-label="Table, scrolls sideways">
          <table className="data-table">
            <thead><tr><th>Schemes</th><th>Together?</th><th>Why</th><th>Source</th></tr></thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  <td className="min-w-40">{r.schemes.length > 4 ? `${r.schemes.slice(0, 4).join(", ")} and ${r.schemes.length - 4} more` : r.schemes.join(", ")}</td>
                  <td><span className={`badge ${STATUS[r.status][1]}`}>{STATUS[r.status][0]}</span></td>
                  <td className="min-w-60 text-slate-700">{r.why}</td>
                  <td className="min-w-32">{r.source?.url
                    ? <a href={r.source.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-blue-700 underline">{r.source.label}<ExternalLink className="h-3 w-3" aria-hidden="true" /><span className="sr-only">(opens in a new tab)</span></a>
                    : r.source?.label ?? "None"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
