// Every screen: path, title, description, menu label. The Worker's list (cloudflare/routes.js) and
// public/sitemap.xml must hold the same paths; tests/routes.test.ts fails if they differ.
import type { Metadata } from "next";

export const SITE = "https://govreason.nikshith.cv";

export const PAGES = {
  "/": { title: "GovReason: find the right welfare scheme", nav: "", description: "Ask about an Indian welfare scheme. Keyword search finds it, written rules check your details, and missing details lead to a question, not a guess." },
  "/assistant": { title: "Ask", nav: "Ask", description: "Ask a question about a scheme. Shows the verdict, each rule checked, what is missing and the stored source." },
  "/life-events": { title: "Life events", nav: "Life events", description: "Tell us what happened (a lost job, a new baby, farming, turning 60) and see every scheme that event opens, checked by the stored rules." },
  "/what-if": { title: "What if", nav: "What if", description: "Change one detail (income, age, state) and see which schemes open or close, by the same stored rules." },
  "/eligibility": { title: "Eligibility check", nav: "Eligibility", description: "Fill in a short form and see which schemes your details meet, by the rules stored in this catalogue." },
  "/schemes": { title: "Popular schemes", nav: "Schemes", description: "Search and filter 23 well-known schemes with simplified, hand-written criteria checked in your browser." },
  "/timeline": { title: "Scheme versions", nav: "Versions", description: "Recorded versions and dates of a scheme." },
  "/compare": { title: "Compare versions", nav: "Compare", description: "An older and the current version of a scheme, side by side." },
  "/evidence": { title: "Sources", nav: "Sources", description: "The stored citation for each scheme with a version history, and a live check of its link." },
  "/dashboard": { title: "Catalogue", nav: "Catalogue", description: "Counts for the scheme catalogue and the status of the API." },
  "/about": { title: "About and measured results", nav: "About", description: "How answers are made, where each part comes from, and retrieval results on 44 labelled questions." },
  "/your-data": { title: "Your data", nav: "Your data", description: "What this site keeps in your browser, and a button to delete it." },
} as const;

export type PagePath = keyof typeof PAGES;
export const PATHS = Object.keys(PAGES) as PagePath[];

export function meta(path: PagePath): Metadata {
  const p = PAGES[path];
  return { title: path === "/" ? p.title : `${p.title} · GovReason`, description: p.description, alternates: { canonical: `${SITE}${path}` } };
}
