// The numbers on /about and in the README come from eval/metrics.json.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const root = new URL('../../../', import.meta.url);
const metrics = JSON.parse(readFileSync(new URL('eval/metrics.json', root), 'utf8'));
const readme = readFileSync(new URL('README.md', root), 'utf8');
const about = readFileSync(new URL('../src/app/about/page.tsx', import.meta.url), 'utf8');
const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

describe('/about and README numbers match eval/metrics.json', () => {
  it('About reads every number from the metrics file (no number typed into the page)', () => {
    expect(about).toContain('eval/metrics.json');
    const typed = (about.replace(/className="[^"]*"/g, '').match(/>[^<{]*\d[^<{]*</g) ?? []).filter(s => !/^>(Hit@1|Recall@4|Hit@10|MRR@10)<$/.test(s));
    expect(typed).toEqual([]);
  });
  it('README retrieval table matches', () => {
    for (const [name, r] of Object.entries<any>(metrics.retrievers)) {
      const row = readme.split('\n').find(l => l.startsWith(`| ${name} `));
      expect(row, name).toBeDefined();
      expect(row).toContain(pct(r.hit_at_1));
      expect(row).toContain(pct(r.recall_at_4));
      expect(row).toContain(r.mrr_at_10.toFixed(3));
    }
    const p = metrics.pipeline;
    for (const v of [p.answer_hit_at_1, p.answer_recall_at_4, p.citation_correct, p.faithful_summaries]) expect(readme).toContain(pct(v));
    expect(readme).toContain(`${metrics.questions} questions`);
  });
  it('README life-event, Hindi/Telugu and speech numbers match', () => {
    const le = metrics.life_event;
    for (const k of ['majority', 'keyword', 'tfidf_logreg', 'all-MiniLM-L6-v2', 'paraphrase-multilingual-MiniLM-L12-v2']) expect(readme, k).toContain(pct(le[k].accuracy));
    for (const l of ['en', 'hi', 'te']) expect(readme).toContain(pct(le.tfidf_logreg.accuracy_by_language[l]));
    for (const r of Object.values<any>(metrics.indic.runs)) { expect(readme).toContain(pct(r.hit_at_1)); expect(readme).toContain(pct(r.recall_at_4)); }
    for (const m of Object.values<any>(metrics.speech.models)) for (const l of ['en', 'hi', 'te']) expect(readme).toContain(pct(m[l].wer));
  });
  it('the question set was written before scoring and says by whom', () => {
    const q = JSON.parse(readFileSync(new URL('eval/questions.json', root), 'utf8'));
    expect(q.questions).toHaveLength(metrics.questions);
    expect(q.written_by).toMatch(/assistant/);
  });
});
