// Numbers for the home page, read from the repository's own data when the site is built (server only, never shipped
// to the browser). Nothing here is typed in by hand: change the data and the page changes with it.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import example from "@/data/example-answer.json";

const root = join(process.cwd(), "../..");
const read = (path: string) => JSON.parse(readFileSync(join(root, path), "utf8"));

type Scheme = { authority: string; authority_tier: string; citations: unknown[]; versions: unknown[]; rules: unknown[] };

export function homeFacts() {
  const schemes: Scheme[] = read("data/processed/schemes.json").schemes;
  const categories: Record<string, unknown[]> = read("apps/web/public/data/schemes_summary.json");
  const metrics = read("eval/metrics.json");
  const central = schemes.filter((s) => s.authority_tier !== "TIER_1_STATE_GAZETTE").length;
  return {
    schemes: schemes.length,
    central,
    state: schemes.length - central,
    authorities: new Set(schemes.map((s) => s.authority)).size,
    citations: schemes.reduce((n, s) => n + s.citations.length, 0),
    rules: schemes.reduce((n, s) => n + s.rules.length, 0),
    versioned: schemes.filter((s) => s.versions.length >= 2).length,
    categories: Object.entries(categories).map(([name, list]) => ({ name, count: list.length })).sort((a, b) => b.count - a.count),
    // eval/metrics.json: the shipped pipeline on the 44 labelled questions.
    testQuestions: metrics.questions as number,
    rightFirst: Math.round(metrics.pipeline.answer_hit_at_1 * metrics.questions),
    measuredOn: metrics.generated as string,
  };
}

export const EXAMPLE_ANSWER = example;
export type HomeFacts = ReturnType<typeof homeFacts>;
