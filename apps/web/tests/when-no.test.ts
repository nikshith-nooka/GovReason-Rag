// What-if (same rule engine, one detail changed) and help when the answer is no.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createApi, parseContext } from '../cloudflare/api.js';
import { createExtras } from '../cloudflare/extras.js';
import { grievanceDraft, plainRule, rtiDraft, stateOfAuthority, CPGRAMS_URL, RTI_ONLINE_URL } from '../src/lib/whenNo';

const api = createApi(JSON.parse(readFileSync(new URL('../../../data/processed/schemes.json', import.meta.url), 'utf8')));
const ex = createExtras(api);
const ctx = (o: object) => parseContext({ custom_attributes: { indian_citizen_status: true }, ...o });

describe('plain words for a failed rule', () => {
  it('turns the rule engine\'s real messages into sentences', () => {
    const fail = (q: string, c: object, id: string) => api.run(q, ctx(c), [id]).results[0].failed_conditions[0];
    expect(plainRule(fail('x', { annual_family_income: 1500000, state: 'Delhi' }, 'PMAY_U'))).toMatch(/^Your family's income in a year \(₹15,00,000\) is above this scheme's limit \(₹[\d,]+\)\.$/);
    const young = api.schemes.find((s: any) => s.rules.some((r: any) => r.parameter === 'age' && r.operator === '>=' && r.threshold_value === 60) && /All India/.test(s.jurisdiction));
    expect(plainRule(fail('x', { age: 30 }, young.id))).toBe("Your age (30) is below this scheme's minimum (60).");
    const ts = api.schemes.find((s: any) => s.jurisdiction === 'Telangana' && s.rules.length);
    expect(plainRule(fail('x', { state: 'Karnataka', age: 70, annual_family_income: 1, gender: 'female', disability_status: true, custom_attributes: {} }, ts.id))).toBe('This scheme is only for people living in Telangana; you gave Karnataka.');
    expect(plainRule('Clause 1: gender (\'male\') does not match required \'female\'')).toBe('This scheme needs your gender to be "female"; you gave "male".');
    expect(plainRule('X: income_tax_payee (\'True\') does not match required \'False\'')).toBe('This scheme needs whether you pay income tax to be "no"; you gave "yes".');
    expect(plainRule('X: annual_family_income (₹450,000) exceeds EWS ceiling of ₹300,000 (Note: ...)')).toBe('Your family income (₹4,50,000) is above the limit for the EWS group (₹3,00,000).');
    expect(plainRule('something new')).toBe('something new');
  });
});

describe('drafts', () => {
  const d = { scheme: 'Kalyana Lakshmi Pathakam', authority: 'Government of Telangana', rule: 'Your family income is above this scheme\'s limit.', url: 'https://www.myscheme.gov.in/schemes/klp' };
  it('fill a fixed template, with placeholders for the person', () => {
    const g = grievanceDraft(d), r = rtiDraft(d);
    for (const t of [g, r]) { expect(t).toContain('Kalyana Lakshmi Pathakam'); expect(t).toContain('[your name]'); expect(t).toContain(d.rule); }
    expect(r).toContain('Right to Information Act, 2005');
    expect(g).not.toMatch(/\n\n\n/);
  });
  it('know a State scheme from a Central one', () => {
    expect(stateOfAuthority('Government of Telangana')).toBe('Telangana');
    expect(stateOfAuthority('Government of India')).toBeNull();
    expect(stateOfAuthority('Ministry of Rural Development')).toBeNull();
  });
  it('link only the two verified portals', () => {
    expect([CPGRAMS_URL, RTI_ONLINE_URL]).toEqual(['https://pgportal.gov.in/', 'https://rtionline.gov.in/']);
  });
});

describe('what-if', () => {
  const brute = (base: any, key: string, value: unknown) => {
    const changed = structuredClone(base);
    if (key in changed) changed[key] = value; else changed.custom_attributes[key] = value;
    const ok = (c: any) => new Set(api.schemes.filter((s: any) => api.ruleCheck(s, c).is_eligible).map((s: any) => s.id));
    const a = ok(base), b = ok(changed);
    return { after: b.size, opened: [...b].filter(x => !a.has(x)).length, closed: [...a].filter(x => !b.has(x)).length };
  };
  const base = ctx({ state: 'Telangana', age: 45, annual_family_income: 300000, gender: 'female' });
  for (const [k, v] of [['age', 60], ['age', 75], ['annual_family_income', 240000], ['annual_family_income', 900000], ['state', 'Karnataka'], ['gender', 'male'], ['social_category', 'EWS'], ['enrolled_student_status', true], ['disability_percentage', 50]] as const) {
    it(`changing ${k} to ${v} gives the same answer as checking every scheme twice`, () => {
      const r = ex.whatIf(base, k, v), b = brute(base, k, v);
      expect({ after: r.after, opened: r.opened_total, closed: r.closed_total }).toEqual(b);
    });
  }
  it('turning 60 opens schemes and closes none', () => {
    const r = ex.whatIf(base, 'age', 60);
    expect(r.opened_total).toBeGreaterThan(0);
    expect(r.closed_total).toBe(0);
  });
  it('the endpoint checks its input', async () => {
    const call = (body: unknown) => ex.handle(new Request('https://x/api/what-if', { method: 'POST', body: JSON.stringify(body) })).then((r: any) => r[0], (e: any) => e.status);
    expect(await call({ citizen_context: {}, detail: 'age', value: 60 })).toBe(200);
    expect(await call({ detail: 'age', value: 'sixty' })).toBe(422);
    expect(await call({ detail: 'age', value: 200 })).toBe(422);
    expect(await call({ detail: 'password', value: 1 })).toBe(422);
    expect(await call({ detail: 'state', value: 'x'.repeat(101) })).toBe(422);
    expect(await call({ detail: 'pucca_house_owned', value: 'yes' })).toBe(422);
  });
});
