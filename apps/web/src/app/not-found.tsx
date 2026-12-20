import Link from "next/link";
import type { Metadata } from "next";
import { SearchX } from "lucide-react";

export const metadata: Metadata = { title: "Page not found · GovReason", robots: { index: false } };

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <SearchX className="mx-auto h-10 w-10 text-slate-600" aria-hidden="true" />
      <h1 className="mt-4 text-2xl font-semibold">There is nothing on this page</h1>
      <p className="mt-2 text-sm text-slate-600">The address may be mistyped, or the page was removed. There are no accounts or admin pages on this site.</p>
      <div className="mt-6 flex justify-center gap-3">
        <Link href="/" className="btn-primary">Home</Link>
        <Link href="/assistant" className="btn-ghost">Ask a question</Link>
      </div>
    </div>
  );
}
