// Hindi/Telugu retrieval on eval/indic_questions.json: the same 20 questions in English, Hindi and Telugu, through the
// live pipeline (api.run, as /api/chat). Hindi/Telugu are scored as typed (no glossary) and after cloudflare/indic.js.
// Writes the "indic" section of eval/metrics.json. Usage: node eval/indic_eval.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { createApi } from '../apps/web/cloudflare/api.js';
import { normalizeIndic } from '../apps/web/cloudflare/indic.js';

const root = new URL('../', import.meta.url);
const api = createApi(JSON.parse(readFileSync(new URL('data/processed/schemes.json', root), 'utf8')));
const set = JSON.parse(readFileSync(new URL('eval/indic_questions.json', root), 'utf8'));
const en = new Map(JSON.parse(readFileSync(new URL('eval/questions.json', root), 'utf8')).questions.map(q => [q.id, q.q]));

const ids = q => api.run(q, null).results.map(r => r.policy_id);
function score(make) {
  let h1 = 0, r4 = 0;
  const rows = set.questions.map(q => { const got = ids(make(q)); h1 += got[0] === q.gold; r4 += got.includes(q.gold); return { id: q.id, gold: q.gold, top: got.slice(0, 4) }; });
  const n = set.questions.length;
  return { hit_at_1: +(h1 / n).toFixed(3), recall_at_4: +(r4 / n).toFixed(3), rows };
}
const runs = {
  english: score(q => en.get(q.id)),
  hindi_as_typed: score(q => q.hi),
  hindi_glossary: score(q => normalizeIndic(q.hi).text),
  telugu_as_typed: score(q => q.te),
  telugu_glossary: score(q => normalizeIndic(q.te).text),
};
const metrics = JSON.parse(readFileSync(new URL('eval/metrics.json', root), 'utf8'));
metrics.indic = {
  questions: set.questions.length, file: 'eval/indic_questions.json', written_by: set.written_by, how: set.how,
  measured_on: new Date().toISOString().slice(0, 10),
  note: 'Through the shipped pipeline (BM25 + state filter + named-scheme patterns), answer ids in order. One gold scheme per question, so recall@4 = hit@4.',
  // The first run (glossary as committed in ee4f863), kept because the glossary was changed after it: zero-width
  // joiners in Telugu ("ప్రదేశ్‌లో") were not matched, and Hindi postpositions were left in. Both were found by the unit
  // tests in apps/web/tests/indic.test.ts, not by looking at these questions.
  first_measurement: { glossary_commit: 'ee4f863', hindi_glossary: { hit_at_1: 0.1, recall_at_4: 0.15 }, telugu_glossary: { hit_at_1: 0.05, recall_at_4: 0.1 } },
  runs: Object.fromEntries(Object.entries(runs).map(([k, v]) => [k, { hit_at_1: v.hit_at_1, recall_at_4: v.recall_at_4 }])),
};
writeFileSync(new URL('eval/metrics.json', root), JSON.stringify(metrics, null, 1));
writeFileSync(new URL('eval/indic_details.json', root), JSON.stringify(runs, null, 1) + '\n');
for (const [k, v] of Object.entries(runs)) console.log(k.padEnd(18), 'hit@1', v.hit_at_1, 'recall@4', v.recall_at_4);
