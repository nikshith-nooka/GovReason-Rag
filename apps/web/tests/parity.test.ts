// The Worker's JavaScript port must answer exactly like the Python reference (eval/parity.json, eval/parity_dump.py).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createApi, parseContext } from '../cloudflare/api.js';

const root = new URL('../../../', import.meta.url);
const api = createApi(JSON.parse(readFileSync(new URL('data/processed/schemes.json', root), 'utf8')));
const { cases } = JSON.parse(readFileSync(new URL('eval/parity.json', root), 'utf8'));
const t = (s: unknown) => (typeof s === 'string' ? s.replace(/(\d)\.0\b/g, '$1') : s);

function norm(d: any) {
  return {
    intent: d.intent,
    summary: t(d.decision_summary),
    results: d.results.map((r: any) => ({
      policy_id: r.policy_id, decision: r.decision,
      satisfied: r.satisfied_conditions.map(t), failed: r.failed_conditions.map(t), missing: [...r.missing_information].sort(),
    })),
    citations: d.citations.map((c: any) => c.citation_id),
    citation_titles: d.citations.map((c: any) => c.title),
    why: d.why_factors.map(t).sort(),
    documents: [...d.required_documents].sort(),
    versions: d.policy_versions_used,
    trace: Object.fromEntries(['total_obligations', 'covered_obligations', 'critical_coverage_pct', 'decision_authorized', 'conflict_detected', 'overall_confidence'].map(k => [k, d.research_trace[k]])),
  };
}

describe('Worker API = Python pipeline', () => {
  it.each(cases.map((c: any, i: number) => [i, c.query ?? JSON.stringify(c.context), c]))('case %i: %s', (_i, _label, c: any) => {
    const ctx = c.context ? parseContext(c.context) : null;
    const out = c.kind === 'chat' ? api.run(c.query, ctx) : api.eligibility(ctx);
    expect(norm(out)).toEqual(c.expect);
  });
});

describe('Worker API input checks', () => {
  const call = (path: string, init?: RequestInit) => api.handle(new Request(`https://govreason.nikshith.cv${path}`, init)).then(
    ([status, body]: [number, unknown]) => ({ status, body }), (e: any) => ({ status: e.status, body: e.detail }));
  const post = (path: string, body: unknown) => call(path, { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } });

  it('rejects bad input like the Python API', async () => {
    expect((await post('/api/chat', { query: '  ' })).status).toBe(400);
    expect((await post('/api/chat', { query: 'x'.repeat(2001) })).status).toBe(422);
    expect((await post('/api/chat', { query: 5 })).status).toBe(422);
    expect((await post('/api/eligibility/check', { age: -5 })).status).toBe(422);
    expect((await post('/api/eligibility/check', { age: 'thirty' })).status).toBe(422);
    expect((await call('/api/eligibility/check', { method: 'POST', body: '{"annual_family_income": 1e400}' })).status).toBe(422);
    expect((await call('/api/chat', { method: 'POST', body: '{not json' })).status).toBe(422);
    expect((await call('/api/chat', { method: 'POST', body: 'x'.repeat(30000) })).status).toBe(413);
    expect((await call("/api/policies/' OR 1=1 --")).status).toBe(404);
    expect((await call('/api/policies?min_versions=0')).status).toBe(422);
    expect((await call('/api/chat')).status).toBe(405);
    expect((await call('/api/x')).status).toBe(404);
    expect((await post('/api/policy/compare', { policy_ids: ['PMAY_U'] })).status).toBe(400);
  });

  it('serves the read endpoints', async () => {
    const h: any = (await call('/api/health')).body;
    expect(h.indexed_schemes).toBe(4986);
    expect(h.retrieval).toBe('BM25');
    const p: any = (await call('/api/policies?min_versions=2')).body;
    expect(p.count).toBe(27);
    expect((await call('/api/policies/PMAY_U/versions')).status).toBe(200);
    expect((await call('/api/evidence/CIT_108EASUK_1')).status).toBe(200);
  });
});

describe('Python round()', () => {
  it('rounds half to even on the binary value', async () => { const { round } = await import('../cloudflare/api.js'); expect([round(56.25, 1), round(0.725, 2), round(2.675, 2), round(0.5, 0), round(1.5, 0), round(66.66666, 1), round(-0.125, 2)]).toEqual([56.2, 0.72, 2.67, 0, 2, 66.7, -0.12]); });
});
