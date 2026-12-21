// Features built on top of the ported API (api.js) that have no Python reference: the life-event finder.
// They reuse the same rule engine (api.ruleCheck / api.run), so verdicts match the rest of the site.
// Everything here is written rules; the life-event *classifier* runs in the browser (src/lib/lifeEvent.ts).
import { HttpError, parseContext } from './api.js';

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

  async function readBody(request) {
    const text = await request.text();
    if (text.length > 20000) throw new HttpError(413, 'Request body is too large.');
    let body;
    try { body = JSON.parse(text); } catch { throw new HttpError(422, [{ loc: ['body'], msg: 'JSON decode error' }]); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(422, [{ loc: ['body'], msg: 'Input should be an object' }]);
    return body;
  }

  /** [status, body] for this module's paths, or null for any other path. */
  async function handle(request) {
    const path = new URL(request.url).pathname.replace(/\/+$/, '');
    if (path !== '/api/life-event') return null;
    if (request.method !== 'POST') throw new HttpError(405, 'Method Not Allowed');
    const body = await readBody(request);
    if (!Object.hasOwn(EVENTS, body.event)) throw new HttpError(422, [{ loc: ['body', 'event'], msg: `Input should be one of: ${Object.keys(EVENTS).join(', ')}` }]);
    const offset = body.offset ?? 0;
    if (!Number.isInteger(offset) || offset < 0 || offset > 5000) throw new HttpError(422, [{ loc: ['body', 'offset'], msg: 'Input should be a whole number from 0 to 5000' }]);
    return [200, lifeEvent(body.event, parseContext(body.citizen_context ?? {}, 'citizen_context'), offset)];
  }

  return { handle, lifeEvent, eventSchemes, EVENTS };
}
