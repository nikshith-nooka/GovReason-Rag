// Integration tests for every API endpoint on the real Worker (wrangler dev): status codes, validation, errors,
// CORS and headers. The same routes run live at https://govreason.nikshith.cv/api/*.
import { test, expect } from '@playwright/test';

const SITE = 'https://govreason.nikshith.cv';
const json = (data: unknown) => ({ data, headers: { 'Content-Type': 'application/json' } });

test.describe('GET /api/health', () => {
  test('200 with the catalogue counts and no-store', async ({ request }) => {
    const r = await request.get('/api/health');
    expect(r.status()).toBe(200);
    expect(r.headers()['cache-control']).toBe('no-store');
    expect(r.headers()['x-content-type-options']).toBe('nosniff');
    const b = await r.json();
    expect(b).toMatchObject({ status: 'HEALTHY', indexed_schemes: 4986, retrieval: 'BM25', dense_retrieval: false });
  });
  test('POST is 405', async ({ request }) => {
    expect((await request.post('/api/health')).status()).toBe(405);
  });
});

test.describe('POST /api/chat', () => {
  test('answers with results, and every result and citation carries its source', async ({ request }) => {
    const r = await request.post('/api/chat', json({ query: 'I am a farmer with 2 acres. Am I eligible for PM-KISAN?' }));
    expect(r.status()).toBe(200);
    const b = await r.json();
    expect(b.results.length).toBeGreaterThan(0);
    expect(b.results[0].policy_id).toBe('PM_KISAN');
    expect(b.research_trace.retrieval).toBe('BM25');
    for (const c of b.citations) {
      expect(c.title, 'citation title').toBeTruthy();
      expect(c.url, 'citation url').toMatch(/^https?:\/\//);
    }
  });
  test('a state in the question keeps other states out (Karnataka widows pension)', async ({ request }) => {
    const b = await (await request.post('/api/chat', json({ query: 'Karnataka widows pension' }))).json();
    const areas = await Promise.all(b.results.map(async (x: any) => (await (await request.get(`/api/policies/${x.policy_id}`)).json()).jurisdiction as string));
    expect(areas.length).toBeGreaterThan(0);
    for (const a of areas) expect(a, a).toMatch(/^(Karnataka|All India)/);
  });
  test('the citizen profile state wins', async ({ request }) => {
    const b = await (await request.post('/api/chat', json({ query: 'Widow pension in Punjab', citizen_context: { state: 'Karnataka' } }))).json();
    expect(b.results.length).toBeGreaterThan(0);
    for (const x of b.results) expect((await (await request.get(`/api/policies/${x.policy_id}`)).json()).jurisdiction).toMatch(/^(Karnataka|All India)/);
  });
  test('validation', async ({ request }) => {
    const cases: [unknown, number][] = [
      [{ query: '   ' }, 400],
      [{ query: 'x'.repeat(2001) }, 422],
      [{ query: 5 }, 422],
      [{}, 422],
      [[1, 2], 422],
      [{ query: 'hi', citizen_context: { age: -1 } }, 422],
      [{ query: 'hi', citizen_context: { age: 'ten' } }, 422],
      [{ query: 'hi', citizen_context: { disability_status: 'yes' } }, 422],
      [{ query: 'hi', citizen_context: 'Karnataka' }, 422],
    ];
    for (const [body, status] of cases) expect((await request.post('/api/chat', json(body))).status(), JSON.stringify(body).slice(0, 60)).toBe(status);
  });
  test('malformed JSON is 422, an oversized body 413, GET 405', async ({ request }) => {
    expect((await request.post('/api/chat', { data: '{not json', headers: { 'Content-Type': 'application/json' } })).status()).toBe(422);
    expect((await request.post('/api/chat', { data: 'x'.repeat(30_000), headers: { 'Content-Type': 'application/json' } })).status()).toBe(413);
    expect((await request.get('/api/chat')).status()).toBe(405);
  });
  test('script, emoji, Hindi and Telugu are answered as text', async ({ request }) => {
    for (const q of ['<script>alert(1)</script> pension', '🙏🏽 widow pension', 'मुझे पेंशन चाहिए', 'నాకు రైతు సహాయం కావాలి']) {
      const r = await request.post('/api/chat', json({ query: q }));
      expect(r.status(), q).toBe(200);
      expect((await r.json()).query).toBe(q);
    }
  });
});

test.describe('POST /api/eligibility/check', () => {
  test('200 for a profile and for an empty one', async ({ request }) => {
    const r = await request.post('/api/eligibility/check', json({ age: 72, annual_family_income: 100000 }));
    expect(r.status()).toBe(200);
    expect((await r.json()).results.length).toBeGreaterThan(0);
    expect((await request.post('/api/eligibility/check', json({}))).status()).toBe(200);
  });
  test('validation', async ({ request }) => {
    for (const body of [{ age: -5 }, { age: 200 }, { age: 3.5 }, { annual_family_income: -1 }, { annual_family_income: 'lots' }, { state: 5 }, { custom_attributes: { a: { nested: 1 } } }, { existing_schemes_enrolled: 'PMAY' }])
      expect((await request.post('/api/eligibility/check', json(body))).status(), JSON.stringify(body)).toBe(422);
    expect((await request.get('/api/eligibility/check')).status()).toBe(405);
  });
});

test.describe('GET /api/policies', () => {
  test('lists schemes with at least min_versions versions', async ({ request }) => {
    const b = await (await request.get('/api/policies?min_versions=2')).json();
    expect(b.count).toBe(b.schemes.length);
    for (const s of b.schemes) expect(s.versions.length).toBeGreaterThanOrEqual(2);
  });
  test('min_versions outside 2-20 is 422', async ({ request }) => {
    for (const v of ['0', '1', '21', 'abc', '2.5']) expect((await request.get(`/api/policies?min_versions=${v}`)).status(), v).toBe(422);
  });
});

test.describe('GET /api/policies/:id and /versions', () => {
  test('a scheme by id, and its timeline', async ({ request }) => {
    const s = await request.get('/api/policies/PM_KISAN');
    expect(s.status()).toBe(200);
    expect((await s.json()).id).toBe('PM_KISAN');
    const v = await request.get('/api/policies/PMAY_U/versions');
    expect(v.status()).toBe(200);
    expect((await v.json()).timeline.length).toBeGreaterThan(0);
  });
  test('unknown ids are 404 with a reason', async ({ request }) => {
    const r = await request.get(`/api/policies/${encodeURIComponent("' OR 1=1 --")}`);
    expect(r.status()).toBe(404);
    expect((await r.json()).detail).toContain('not found');
    expect((await request.get('/api/policies/NOPE/versions')).status()).toBe(404);
    expect((await request.post('/api/policies/PM_KISAN')).status()).toBe(405);
  });
});

test.describe('POST /api/policy/compare', () => {
  test('two schemes are compared', async ({ request }) => {
    const r = await request.post('/api/policy/compare', json({ policy_ids: ['PMAY_U', 'PMAY_G'] }));
    expect(r.status()).toBe(200);
    expect((await r.json()).comparison).toHaveLength(2);
  });
  test('fewer than two valid ids is 400; a bad list 422', async ({ request }) => {
    expect((await request.post('/api/policy/compare', json({ policy_ids: ['PMAY_U'] }))).status()).toBe(400);
    expect((await request.post('/api/policy/compare', json({ policy_ids: ['PMAY_U', 'NOPE'] }))).status()).toBe(400);
    expect((await request.post('/api/policy/compare', json({ policy_ids: 'PMAY_U' }))).status()).toBe(422);
    expect((await request.post('/api/policy/compare', json({ policy_ids: Array(11).fill('PMAY_U') }))).status()).toBe(422);
  });
});

test.describe('GET /api/evidence/:citation_id', () => {
  test('a stored citation with a domain check (no live fetch by default)', async ({ request }) => {
    const s = await (await request.get('/api/policies/PM_KISAN')).json();
    const id = s.citations[0].citation_id;
    const r = await request.get(`/api/evidence/${encodeURIComponent(id)}`);
    expect(r.status()).toBe(200);
    const b = await r.json();
    expect(b.citation.citation_id).toBe(id);
    expect(b.verification.is_active).toBeNull();
  });
  test('unknown citation is 404', async ({ request }) => {
    expect((await request.get('/api/evidence/NO_SUCH_CITATION')).status()).toBe(404);
  });
});

test.describe('CORS and unknown routes', () => {
  test('only the site origin gets CORS; a cross-site POST is 403', async ({ request }) => {
    const ok = await request.fetch('/api/chat', { method: 'OPTIONS', headers: { Origin: SITE } });
    expect(ok.status()).toBe(204);
    // (wrangler dev rewrites Origin locally, so the allowed origin's exact echo is checked live, not here)
    expect((await request.fetch('/api/chat', { method: 'OPTIONS', headers: { Origin: 'https://evil.example' } })).status()).toBe(403);
    const r = await request.post('/api/chat', { ...json({ query: 'pension' }), headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' } });
    expect(r.status()).toBe(403);
    expect(r.headers()['access-control-allow-origin']).toBeUndefined();
  });
  test('unknown API path is 404 JSON', async ({ request }) => {
    const r = await request.get('/api/nope');
    expect(r.status()).toBe(404);
    expect((await r.json()).detail).toBe('Not Found');
  });
});
