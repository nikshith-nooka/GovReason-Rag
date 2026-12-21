// The browser's life-event classifier gives the same probabilities as the trained Python model, and the Worker's
// life-event endpoint picks schemes by its written rules and checks them with the shared rule engine.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { charWbNgrams, classify, predictProba, type LifeEventModel } from '../src/lib/lifeEvent';
import { createApi } from '../cloudflare/api.js';
import { createExtras, EVENTS } from '../cloudflare/extras.js';

const root = new URL('../../../', import.meta.url);
const model: LifeEventModel = JSON.parse(readFileSync(new URL('../public/models/life-event.json', import.meta.url), 'utf8'));
const py = JSON.parse(readFileSync(new URL('ml/life_events/test_predictions.json', root), 'utf8'));
const test = JSON.parse(readFileSync(new URL('ml/life_events/test.json', root), 'utf8'));

describe('life-event classifier (browser = Python)', () => {
  it('cuts character n-grams like scikit-learn char_wb', () => {
    expect(charWbNgrams('Hi  yo', [2, 3])).toEqual([' h', 'hi', 'i ', ' hi', 'hi ', ' y', 'yo', 'o ', ' yo', 'yo ']);
    expect(charWbNgrams('a', [2, 4])).toEqual([' a', 'a ', ' a ']);
  });
  it('matches the Python probabilities on all held-out sentences', () => {
    expect(py.labels).toEqual(model.labels);
    let worst = 0;
    for (const { text, proba } of py.items) {
      const p = predictProba(model, text);
      worst = Math.max(worst, ...p.map((x, i) => Math.abs(x - proba[i])));
      expect(p.indexOf(Math.max(...p))).toBe(proba.indexOf(Math.max(...proba)));
    }
    expect(worst).toBeLessThan(2e-3); // weights are stored to 4 decimals
  });
  it('accuracy in the browser equals the reported test accuracy', () => {
    const metrics = JSON.parse(readFileSync(new URL('eval/life_event_metrics.json', root), 'utf8'));
    const right = test.items.filter((i: any) => classify(model, i.text).event === i.label).length;
    expect(Number((right / test.items.length).toFixed(3))).toBe(metrics.models.tfidf_logreg.accuracy);
  });
});

describe('life-event endpoint (written rules + shared rule engine)', () => {
  const api = createApi(JSON.parse(readFileSync(new URL('data/processed/schemes.json', root), 'utf8')));
  const ex = createExtras(api);
  const call = (body: unknown) => ex.handle(new Request('https://govreason.nikshith.cv/api/life-event', { method: 'POST', body: JSON.stringify(body) }))
    .then((r: any) => ({ status: r[0], body: r[1] }), (e: any) => ({ status: e.status, body: e.detail }));

  it('has the same labels as the model', () => expect(Object.keys(EVENTS).sort()).toEqual([...model.labels].sort()));
  it('every event opens at least one scheme', () => {
    for (const k of Object.keys(EVENTS)) expect(ex.eventSchemes(k, { custom_attributes: {} }).length, k).toBeGreaterThan(0);
  });
  it('drops schemes of another state when the state is known', () => {
    const all = ex.eventSchemes('widow', { custom_attributes: {} });
    const ts = ex.eventSchemes('widow', { state: 'Telangana', custom_attributes: {} });
    expect(ts.length).toBeLessThan(all.length);
    expect(ts.every((s: any) => !/^(Karnataka|Kerala|Punjab|Haryana|Goa)$/.test(s.jurisdiction))).toBe(true);
  });
  it('puts schemes with a rule on the event detail first, and drops animal schemes from new_baby', () => {
    const farm = ex.eventSchemes('farming', { custom_attributes: {} });
    expect(farm[0].rules.some((r: any) => r.parameter === 'engaged_in_farming_or_cultivation')).toBe(true);
    expect(ex.eventSchemes('new_baby', { custom_attributes: {} }).some((s: any) => /animal/i.test(s.name))).toBe(false);
  });
  it('uses what the event implies, says so, and never overrides what the person said', async () => {
    const a = await call({ event: 'farming', citizen_context: { state: 'Telangana' } });
    expect(a.status).toBe(200);
    expect(a.body.assumed).toEqual([{ detail: 'engaged_in_farming_or_cultivation', value: true }]);
    expect(a.body.answer.results.length).toBeLessThanOrEqual(20);
    const b = await call({ event: 'widow', citizen_context: { gender: 'male' } });
    expect(b.body.assumed).toEqual([]);
  });
  it('pages through the matches', async () => {
    const first = await call({ event: 'student' }), second = await call({ event: 'student', offset: 20 });
    expect(first.body.total).toBeGreaterThan(40);
    const ids = (r: any) => r.body.answer.results.map((x: any) => x.policy_id);
    expect(ids(first).filter((id: string) => ids(second).includes(id))).toEqual([]);
  });
  it('rejects bad input', async () => {
    expect((await call({ event: 'lottery' })).status).toBe(422);
    expect((await call({ event: 'farming', offset: -1 })).status).toBe(422);
    expect((await call({ event: 'farming', citizen_context: { age: 'old' } })).status).toBe(422);
    expect((await call([1])).status).toBe(422);
  });
});
