// Hindi and Telugu questions: digits, number words, code-mixed text -> the details the rules need.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createApi } from '../cloudflare/api.js';
import { createExtras } from '../cloudflare/extras.js';
import { normalizeIndic } from '../cloudflare/indic.js';

const api = createApi(JSON.parse(readFileSync(new URL('../../../data/processed/schemes.json', import.meta.url), 'utf8')));
const ex = createExtras(api);
const details = (q: string) => {
  const [, c] = api.extract(normalizeIndic(q).text, null);
  return { age: c.age, income: c.annual_family_income, state: c.state, category: c.social_category, land: c.land_holding_acres, location: c.location_type, house: c.pucca_house_owned };
};

describe('detail extraction in Hindi and Telugu', () => {
  it.each([
    ['मेरी उम्र 65 साल है, मैं तेलंगाना में रहता हूँ', { age: 65, state: 'Telangana' }],
    ['मेरी उम्र पैंसठ साल है', { age: 65 }],
    ['उम्र ६२ वर्ष, कर्नाटक', { age: 62, state: 'Karnataka' }],
    ['मेरी सालाना आय ढाई लाख रुपये है', { income: 250000 }],
    ['आय दो लाख पचास हज़ार है', { income: 250000 }],
    ['महीने की कमाई 8000 रुपये', { income: 96000 }],
    ['साढ़े तीन लाख आय', { income: 350000 }],
    ['मैं अनुसूचित जाति से हूँ, गांव में रहता हूँ', { category: 'SC', location: 'rural' }],
    ['मेरे पास 2 एकड़ जमीन है, ओबीसी', { land: 2, category: 'OBC' }],
    ['हमारा पक्का घर नहीं है, बिहार', { house: false, state: 'Bihar' }],
    ['నా వయసు 60 సంవత్సరాలు', { age: 60 }],
    ['నా వయసు అరవై ఐదు ఏళ్లు, తెలంగాణలో ఉంటాను', { age: 65, state: 'Telangana' }],
    ['మా ఆదాయం రెండున్నర లక్షలు', { income: 250000 }],
    ['సంవత్సరానికి ఆదాయం ౧,౫౦,౦౦౦ రూపాయలు', { income: 150000 }],
    ['నాకు మూడు ఎకరాల పొలం ఉంది, నేను ఎస్సీ', { land: 3, category: 'SC' }],
    ['మేము గ్రామంలో ఉంటాం, సొంత ఇల్లు లేదు', { location: 'rural', house: false }],
    ['ఆంధ్రప్రదేశ్‌లో బీసీ రైతును', { state: 'Andhra Pradesh', category: 'OBC' }],
    ['meri umar 45 saal hai aur income do lakh', { age: 45, income: 200000 }],
    ['naa vayasu 70 ellu, pension kavali', { age: 70 }],
    ['I am 60 years old from Telangana, नौकरी चली गई', { age: 60, state: 'Telangana' }],
  ] as const)('%s', (q, want) => {
    expect(details(q)).toMatchObject(want);
  });
  it('leaves English text untouched', () => {
    for (const q of ['I am 45 years old with income 2 lakh', 'Do I need to pay a fee?', 'widow pension in Karnataka']) expect(normalizeIndic(q)).toEqual({ text: q, changed: false });
  });
});

describe('/api/chat with Hindi or Telugu', () => {
  const chat = (query: string) => ex.handle(new Request('https://x/api/chat', { method: 'POST', body: JSON.stringify({ query }) }));
  it('answers with the original question and what it was understood as', async () => {
    const [status, body] = (await chat('मैं तेलंगाना में विधवा हूँ, पेंशन चाहिए'))!;
    expect(status).toBe(200);
    expect(body.query).toBe('मैं तेलंगाना में विधवा हूँ, पेंशन चाहिए');
    expect(body.understood_as).toBe('i in telangana widow pension');
    expect(body.results.length).toBeGreaterThan(0);
  });
  it('passes English questions to the shared API untouched (parity)', async () => {
    expect(await chat('widow pension in Karnataka')).toBeNull();
    expect(await ex.handle(new Request('https://x/api/chat', { method: 'POST', body: '{bad' }))).toBeNull();
  });
});
