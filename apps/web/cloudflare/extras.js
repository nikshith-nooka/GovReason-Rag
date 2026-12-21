// Features built on top of the ported API (api.js) that have no Python reference: the life-event finder and the
// what-if check. They reuse the same rule engine (api.ruleCheck / api.run), so verdicts match the rest of the site.
// Everything here is written rules; the life-event *classifier* runs in the browser (src/lib/lifeEvent.ts).
import { HttpError, parseContext } from './api.js';
import { normalizeIndic } from './indic.js';

// Life event -> which catalogue schemes it opens. Written rules over catalogue fields: a rule parameter the scheme
// checks (strongest), its name, target group and benefits text. `not` drops known false matches.
export const EVENTS = {
  job_loss: { label: 'Lost a job', text: /\bunemploy|\bjobless|retrench|job seekers?\b|loss of (?:job|employment|livelihood)|lost (?:their|his|her) (?:job|employment)|skill (?:training|development|up-?gradation)|placement|apprentice/i },
  new_baby: { label: 'A baby is coming or was born', text: /pregnan|maternity|lactating|new[- ]?born|\binfants?\b|institutional deliver|birth of (?:a |the |her |girl|first|second)|girl child/i, not: /animal|cattle|livestock|\bcows?\b|buffalo|goat|sheep|\bpig/i },
  farming: { label: 'Started or doing farming', params: ['engaged_in_farming_or_cultivation', 'land_holding_acres', 'agricultural_power_connection_holder', 'ap_resident_farmer_or_tenant'], text: /\bfarmers?\b|agricultur|\bcrops?\b|cultivat|horticultur|\bkisan|irrigation|farm mechani/i },
  senior: { label: 'Turned 60 or older', minAge: 55, text: /old[- ]age|senior citizens?|elderly|\baged (?:persons?|people)|\bvridh|above (?:the age of )?(?:60|sixty)|60 years (?:of age|and above)/i },
  disability: { label: 'Living with a disability', params: ['disability_percentage'], text: /disab|divyang|handicap|\bblind|\bdeaf|differently[- ]abled|\bpwds?\b|visually impaired|hearing impaired|orthop(?:a)?edic/i },
  student: { label: 'Student or going to college', params: ['enrolled_student_status', 'enrolled_in_higher_secondary_degree_or_pg', 'intermediate_12th_pass_student'], text: /scholarship|post[- ]matric|\bcollege|universit|higher education|tuition|fellowship|students?\b/i },
  widow: { label: 'Husband died (widow)', text: /\bwidow/i },
  housing: { label: 'Need a house', params: ['pucca_house_owned'], text: /\bhousing\b|house construction|construction of (?:a )?house|\bawas\b|pucca house|\bhouseless|\bhomeless|dwelling unit|house site|repair of (?:the )?house/i },
  business: { label: 'Starting a business', params: ['business_loan_amount'], text: /entrepreneur|start[- ]?ups?\b|\bmsmes?\b|enterprise|business|self[- ]employ|margin money|\bmudra\b|street vendor|working capital/i },
  illness: { label: 'Serious illness or hospital costs', params: ['patient_suffering_specified_critical_illness'], text: /treatment|\bhospital|medical (?:assistance|aid|expenses|care|reimbursement)|illness|disease|surgery|cancer|kidney|dialysis|health insurance/i, not: /animal|cattle|livestock|veterinar/i },
  marriage: { label: 'A marriage in the family', text: /marriage|\bwedding|\bbrides?\b|kalyana|shaadi|shagun/i },
};
const PAGE = 20;
// What an event itself tells us, used only when the person has not said otherwise, and listed in the answer.
// Written rules on the catalogue's rule parameters (839 schemes check farming, 1,364 student status, 490 gender).
export const IMPLIED = {
  farming: { engaged_in_farming_or_cultivation: true },
  student: { enrolled_student_status: true },
  widow: { gender: 'female' },
};

export function createExtras(api) {
  const { schemes, stateOf, ruleCheck } = api;
  const areaOf = s => (s.jurisdiction || '').replace(/\s*\(.*/s, '').trim();

  // How strongly a scheme belongs to an event: a rule on the event's own detail 4, the name 3, target group 2,
  // benefits 1. 0 = not part of the event. Computed once per Worker instance.
  const strength = new Map(Object.keys(EVENTS).map(k => [k, new Map()]));
  for (const s of schemes) {
    for (const [k, e] of Object.entries(EVENTS)) {
      const all = `${s.name} ${s.target_group} ${s.benefits}`;
      if (e.not?.test(all)) continue;
      let w = 0;
      if ((e.params || []).some(p => s.rules.some(r => r.parameter === p))) w += 4;
      if (e.minAge && s.rules.some(r => /age/.test(r.parameter) && ['>=', '>'].includes(r.operator) && Number(r.threshold_value) >= e.minAge)) w += 4;
      if (e.text.test(s.name)) w += 3;
      if (e.text.test(s.target_group)) w += 2;
      if (e.text.test(s.benefits)) w += 1;
      if (w) strength.get(k).set(s.id, w);
    }
  }

  /** Schemes an event opens, strongest first; schemes of another state are left out when the state is known. */
  function eventSchemes(event, ctx) {
    const state = stateOf(ctx.state);
    return schemes
      .filter(s => strength.get(event).has(s.id) && (!state || !stateOf(areaOf(s)) || areaOf(s) === state))
      .sort((a, b) => strength.get(event).get(b.id) - strength.get(event).get(a.id) || a.name.localeCompare(b.name));
  }

  function lifeEvent(event, given, offset = 0) {
    const ctx = structuredClone(given), assumed = [];
    for (const [k, v] of Object.entries(IMPLIED[event] || {})) {
      const known = k === 'gender' ? ctx.gender != null : k in ctx.custom_attributes;
      if (known) continue;
      if (k === 'gender') ctx.gender = v; else ctx.custom_attributes[k] = v;
      assumed.push({ detail: k, value: v });
    }
    const list = eventSchemes(event, ctx);
    const ids = list.slice(offset, offset + PAGE).map(s => s.id);
    const answer = ids.length ? api.run(`Which schemes open after this life event: ${EVENTS[event].label}`, ctx, ids) : null;
    return { event, event_label: EVENTS[event].label, assumed, total: list.length, offset, page_size: PAGE, answer,
      how: 'Schemes are picked by written rules over catalogue fields (a rule on the detail, the name, the target group, the benefits), then each is checked by the same rules as the rest of the site.' };
  }

  /** Eligible = every stored rule met and nothing missing (as on /eligibility). Ids of all eligible schemes. */
  const eligibleIds = ctx => new Set(schemes.filter(s => ruleCheck(s, ctx).is_eligible).map(s => s.id));
  const byId = new Map(schemes.map(s => [s.id, s]));
  const brief = id => { const s = byId.get(id); return { policy_id: id, scheme_name: s.name, jurisdiction: s.jurisdiction }; };

  // What-if: the same person with one detail changed. Which schemes open (now meet every rule) and which close.
  // Only schemes with a rule on that detail can change (income too for age and category: the PM-JAY age-70 and
  // PMAY EWS exceptions read both), so after = before - closed + opened, with one full scan.
  const { rulesOf } = api;
  const params = new Map(schemes.map(s => [s.id, new Set(rulesOf(s).map(r => r.parameter))]));
  function whatIf(base, key, value) {
    const changed = structuredClone(base);
    if (key in changed && key !== 'custom_attributes') changed[key] = value; else changed.custom_attributes[key] = value;
    const keys = key === 'state' ? ['state', 'residence_in_scheme_area'] : ['age', 'social_category'].includes(key) ? [key, 'annual_family_income'] : [key];
    const before = eligibleIds(base);
    const opened = [], closed = [];
    for (const s of schemes) {
      if (!keys.some(k => params.get(s.id).has(k))) continue;
      const now = ruleCheck(s, changed).is_eligible;
      if (now && !before.has(s.id)) opened.push(s.id);
      if (!now && before.has(s.id)) closed.push(s.id);
    }
    return { changed: key, value, before: before.size, after: before.size - closed.length + opened.length, opened_total: opened.length, closed_total: closed.length,
      opened: opened.slice(0, 30).map(brief), closed: closed.slice(0, 30).map(brief) };
  }
  // Details a what-if may change: the form's fields, plus the custom details most rules use.
  const WHAT_IF = { age: 'int', annual_family_income: 'float', state: 'str', gender: 'str', social_category: 'str', location_type: 'str', pucca_house_owned: 'bool', land_holding_acres: 'float', indian_citizen_status: 'bool', enrolled_student_status: 'bool', engaged_in_farming_or_cultivation: 'bool', disability_percentage: 'float' };

  async function readBody(request) {
    const text = await request.text();
    if (text.length > 20000) throw new HttpError(413, 'Request body is too large.');
    let body;
    try { body = JSON.parse(text); } catch { throw new HttpError(422, [{ loc: ['body'], msg: 'JSON decode error' }]); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(422, [{ loc: ['body'], msg: 'Input should be an object' }]);
    return body;
  }

  // /api/chat for Hindi and Telugu: the question is put into English words first (cloudflare/indic.js), then the
  // shared pipeline answers. English questions are passed on untouched to api.js (null), so parity is unchanged.
  async function chat(request) {
    const text = await request.clone().text();
    let body;
    try { body = JSON.parse(text); } catch { return null; }
    if (!body || typeof body.query !== 'string' || body.query.length > 2000 || text.length > 20000) return null;
    const n = normalizeIndic(body.query);
    if (!n.changed || !body.query.trim()) return null;
    const ctx = body.citizen_context == null ? null : parseContext(body.citizen_context, 'citizen_context');
    if (ctx) ctx.raw_query = n.text;
    return [200, { ...api.run(n.text, ctx), query: body.query, understood_as: n.text }];
  }

  /** [status, body] for this module's paths, or null for any other path. */
  async function handle(request) {
    const path = new URL(request.url).pathname.replace(/\/+$/, '');
    if (path === '/api/chat' && request.method === 'POST') return chat(request);
    if (path !== '/api/life-event' && path !== '/api/what-if') return null;
    if (request.method !== 'POST') throw new HttpError(405, 'Method Not Allowed');
    const body = await readBody(request);
    if (path === '/api/what-if') {
      const base = parseContext(body.citizen_context ?? {}, 'citizen_context');
      const { detail, value } = body;
      if (!Object.hasOwn(WHAT_IF, detail)) throw new HttpError(422, [{ loc: ['body', 'detail'], msg: `Input should be one of: ${Object.keys(WHAT_IF).join(', ')}` }]);
      const type = WHAT_IF[detail];
      const ok = type === 'bool' ? typeof value === 'boolean' : type === 'str' ? typeof value === 'string' && value.length <= 100
        : typeof value === 'number' && Number.isFinite(value) && value >= 0 && (type === 'float' || (Number.isInteger(value) && value <= 125));
      if (!ok) throw new HttpError(422, [{ loc: ['body', 'value'], msg: `Input should be a valid ${type === 'bool' ? 'boolean' : type === 'str' ? 'short string' : 'number'} for ${detail}` }]);
      return [200, whatIf(base, detail, value)];
    }
    if (!Object.hasOwn(EVENTS, body.event)) throw new HttpError(422, [{ loc: ['body', 'event'], msg: `Input should be one of: ${Object.keys(EVENTS).join(', ')}` }]);
    const offset = body.offset ?? 0;
    if (!Number.isInteger(offset) || offset < 0 || offset > 5000) throw new HttpError(422, [{ loc: ['body', 'offset'], msg: 'Input should be a whole number from 0 to 5000' }]);
    return [200, lifeEvent(body.event, parseContext(body.citizen_context ?? {}, 'citizen_context'), offset)];
  }

  return { handle, lifeEvent, eventSchemes, whatIf, EVENTS };
}
