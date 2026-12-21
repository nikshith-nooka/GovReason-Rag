// The GovReason API, ported from the Python reference (apps/api/main.py, services/, packages/) so it runs in the
// Cloudflare Worker for free. Same rules, same BM25 retrieval, no LLM, no encoder. tests/parity.test.ts runs both on
// the same inputs (eval/parity.json, written by eval/parity_dump.py) and fails if the answers differ.
// Keep the two in step: change the Python first, then this file, then run `python eval/parity_dump.py`.

const STOPWORDS = new Set(`a about am an and any are as at be by can do does for from get has have how i if in into is it
its me my of on or our should than that the their there these they this to under us was we what when where which who
will with would you your scheme schemes government eligible eligibility yojana india today`.split(/\s+/));

// CitizenContext (packages/shared_types/models.py): field -> type.
const FIELDS = {
  citizen_id: 'str', age: 'int', state: 'str', district: 'str', annual_family_income: 'float', occupation: 'str',
  education_level: 'str', social_category: 'str', gender: 'str', disability_status: 'bool', land_holding_acres: 'float',
  location_type: 'str', pucca_house_owned: 'bool', is_artisan: 'bool', trade_name: 'str', monthly_electricity_units: 'float',
  has_rooftop_solar: 'bool', is_pregnant: 'bool', child_age: 'int', business_loan_amount: 'float', as_of_date: 'str',
  existing_schemes_enrolled: 'list', raw_query: 'str', custom_attributes: 'dict',
};
const LIMITS = { age: [0, 125], annual_family_income: [0, Infinity], land_holding_acres: [0, Infinity] };

const DETERMINISTIC = {
  ELIGIBLE: 'Official Eligibility Confirmation is issued only by the administering department. The details you gave satisfy every rule encoded here for this scheme.',
  CONDITIONALLY_ELIGIBLE: 'The details you gave satisfy the rules encoded here, but other conditions still have to be confirmed on the official portal.',
  INELIGIBLE: 'Statutory Finding: at least one mandatory rule encoded for this scheme is not met. See the failed conditions for the exact rule.',
  INSUFFICIENT_INFORMATION: 'There is not enough information to decide. See the missing details listed with each scheme.',
};
const CRITERIA_INCOMPLETE = 'Full eligibility criteria are not encoded for this scheme: confirm them on the official portal';

export class HttpError extends Error {
  constructor(status, detail) { super(typeof detail === 'string' ? detail : 'invalid input'); this.status = status; this.detail = detail; }
}

// ---- Python formatting helpers ----
const isFloatField = p => FIELDS[p] === 'float';
function pyNum(v, float) {
  if (float && Number.isInteger(v) && Math.abs(v) < 1e16) return v.toFixed(1);
  return String(v);
}
function pyStr(v, float = false) {
  if (v === null || v === undefined) return 'None';
  if (v === true) return 'True';
  if (v === false) return 'False';
  if (typeof v === 'number') return pyNum(v, float);
  if (Array.isArray(v)) return '[' + v.map(x => (typeof x === 'string' ? `'${x}'` : pyStr(x))).join(', ') + ']';
  return String(v);
}
function pyFloat(v) {
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'number') return v;
  if (typeof v === 'string' && /^\s*[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?\s*$/.test(v)) return Number(v);
  throw new Error(`could not convert ${typeof v} to float: '${pyStr(v)}'`);
}
const rupees = v => Math.round(v).toLocaleString('en-US');
// Python's round(): half to even, on the exact binary value (round(0.725, 2) == 0.72, round(56.25, 1) == 56.2).
export function round(x, d) {
  const [i, f] = Math.abs(x).toFixed(40).split('.');
  const keep = f.slice(0, d), rest = f.slice(d);
  const last = Number((keep || i).at(-1));
  const up = rest[0] > '5' || (rest[0] === '5' && (/[1-9]/.test(rest.slice(1)) || last % 2 === 1));
  const n = Number(`${i}.${keep || '0'}`) + (up ? 10 ** -d : 0);
  return Math.sign(x) * Number(n.toFixed(d));
}
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// getattr(context, param, None): a model field, else custom_attributes, else None.
function attr(ctx, p) {
  const v = p in FIELDS ? ctx[p] : ctx.custom_attributes?.[p];
  return v === undefined ? null : v;
}

// ---- Input validation (what pydantic does for CitizenContext, a little stricter) ----
export function parseContext(body, where = 'body') {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(422, [{ loc: [where], msg: 'Input should be an object' }]);
  const ctx = { existing_schemes_enrolled: [], raw_query: '', custom_attributes: {} };
  for (const [k, type] of Object.entries(FIELDS)) {
    if (!(k in body) || body[k] === null) continue;
    const v = body[k];
    const bad = msg => { throw new HttpError(422, [{ loc: [where, k], msg }]); };
    if (type === 'str') { if (typeof v !== 'string') bad('Input should be a valid string'); if (v.length > 2000) bad('String should have at most 2000 characters'); }
    if (type === 'bool' && typeof v !== 'boolean') bad('Input should be a valid boolean');
    if (type === 'int' && !Number.isInteger(v)) bad('Input should be a valid integer');
    if (type === 'float' && (typeof v !== 'number' || !Number.isFinite(v))) bad('Input should be a finite number');
    if (type === 'list' && (!Array.isArray(v) || v.length > 50 || v.some(x => typeof x !== 'string' || x.length > 100))) bad('Input should be a list of up to 50 short strings');
    if (type === 'dict') {
      if (typeof v !== 'object' || Array.isArray(v) || Object.keys(v).length > 30) bad('Input should be an object with up to 30 keys');
      for (const [ck, cv] of Object.entries(v)) if (ck.length > 100 || (cv !== null && !['string', 'number', 'boolean'].includes(typeof cv)) || (typeof cv === 'string' && cv.length > 200)) bad('custom attribute values must be short strings, numbers or booleans');
    }
    const lim = LIMITS[k];
    if (lim && (v < lim[0] || v > lim[1])) bad(v < lim[0] ? `Input should be greater than or equal to ${lim[0]}` : `Input should be less than or equal to ${lim[1]}`);
    ctx[k] = type === 'list' ? [...v] : type === 'dict' ? { ...v } : v;
  }
  return ctx;
}

// ---- Catalogue preparation (same as GovReasonRAGPipeline.__init__) ----
export function createApi(raw) {
  const schemes = raw.schemes;
  for (const s of schemes) {
    for (const c of s.citations || []) {
      if ((c.url || '').includes('myscheme.gov.in')) c.title = `myScheme summary page: ${s.name}`;
      else if ((c.url || '').replace(/\/+$/, '') === 'https://www.india.gov.in') c.title = `National Portal home page (not a scheme document): ${s.name}`;
    }
  }
  const byId = new Map(schemes.map(s => [s.id, s]));
  const areas = new Set(schemes.map(s => (s.jurisdiction || '').replace(/\s*\(.*/s, '').trim()));
  const stateNames = new Map([...areas].filter(a => a && !a.includes('States') && !a.startsWith('All India')).map(a => [a.toLowerCase(), a]));
  // Longest name first so a longer name wins at the same position (Python's order here depends on set hashing).
  const stateRe = stateNames.size
    ? new RegExp(String.raw`\b(?:in|from|of)\s+(?:urban\s+|rural\s+|coastal\s+)?(` + [...stateNames.keys()].sort((a, b) => b.length - a.length).map(esc).join('|') + String.raw`)\b`)
    : null;
  // Any mention of a state, longest name first (ranking only; see retrieve)
  const stateMentionRe = stateNames.size
    ? new RegExp(String.raw`\b(` + [...stateNames.keys()].sort((a, b) => b.length - a.length).map(esc).join('|') + String.raw`)\b`)
    : null;
  const areaOf = new Map(schemes.map(s => [s.id, (s.jurisdiction || '').replace(/\s*\(.*/s, '').trim()]));

  // BM25 index (services/retrieval/bm25.py)
  const tokenize = t => (t.match(/[\p{L}\p{N}_]+/gu) || []).map(w => w.toLowerCase());
  const corpus = schemes.map(s => ({ id: s.id, title: s.name, text: `${s.name}. Department: ${s.department}. Target: ${s.target_group}. Benefits: ${s.benefits}. Jurisdiction: ${s.jurisdiction}.` }));
  const counts = [], lengths = [], df = new Map();
  for (const d of corpus) {
    const toks = tokenize(d.text + ' ' + d.title);
    const c = new Map();
    for (const t of toks) c.set(t, (c.get(t) || 0) + 1);
    counts.push(c); lengths.push(toks.length);
    for (const t of c.keys()) df.set(t, (df.get(t) || 0) + 1);
  }
  const N = corpus.length, avg = lengths.reduce((a, b) => a + b, 0) / N, k1 = 1.5, b = 0.75;
  const idf = new Map([...df].map(([t, f]) => [t, Math.log(1 + (N - f + 0.5) / (f + 0.5))]));
  function bm25(query, topK) {
    const q = tokenize(query).filter(t => !STOPWORDS.has(t));
    const out = [];
    for (let i = 0; i < N; i++) {
      let score = 0;
      for (const t of q) {
        const w = idf.get(t);
        if (w === undefined) continue;
        const tf = counts[i].get(t) || 0;
        score += w * ((tf * (k1 + 1)) / (tf + k1 * (1 - b + b * (lengths[i] / avg))));
      }
      if (score > 0) out.push([corpus[i].id, round(score, 4)]);
    }
    out.sort((x, y) => y[1] - x[1]);
    return out.slice(0, topK);
  }

  // GovReasonRAGPipeline.ranking_state / _retrieve: BM25 top 4 after dropping schemes of a different single state
  // when the state is known (the citizen's state, else the first state named in the query).
  function rankingState(query, ctx) {
    if (ctx.state) return stateNames.get(ctx.state.trim().toLowerCase()) ?? null;
    const m = stateMentionRe && query.toLowerCase().match(stateMentionRe);
    return m ? stateNames.get(m[1]) : null;
  }
  function retrieve(query, ctx, topK = 4) {
    const state = rankingState(query, ctx);
    if (!state) return bm25(query, topK).map(([id]) => id);
    return bm25(query, 50).map(([id]) => id).filter(id => !stateNames.has(areaOf.get(id).toLowerCase()) || areaOf.get(id) === state).slice(0, topK);
  }

  function schemeRules(s) {
    const rules = (s.rules || []).map(r => ({ ...r, policy_id: s.id }));
    const area = (s.jurisdiction || '').replace(/\s*\(.*/s, '').trim();
    if (!rules.length || !area || area.toLowerCase().startsWith('all india') || rules.some(r => r.parameter === 'state')) return rules;
    const multi = area.includes('States');
    rules.push({ rule_id: `${s.id}_DOMICILE`, policy_id: s.id, parameter: multi ? 'residence_in_scheme_area' : 'state', operator: '==', threshold_value: multi ? true : area, clause_reference: `Scheme jurisdiction: ${s.jurisdiction}` });
    return rules;
  }
  const criteriaEncoded = s => (s.citations || []).some(c => !(c.url || '').includes('myscheme.gov.in/schemes/')) && (s.rules || []).length >= 2;

  // services/reasoning/rule_engine.py
  function evaluateRule(r, ctx) {
    const p = r.parameter, op = r.operator, th = r.threshold_value, val = attr(ctx, p);
    if (val === null) return [false, `Missing parameter '${p}' required for rule ${r.rule_id} (${r.clause_reference})`];
    if (p === 'annual_family_income' && (attr(ctx, 'age') || 0) >= 70 && (r.policy_id.includes('PM_JAY') || r.policy_id.includes('AB-PMJAY')))
      return [true, 'Age >= 70 qualifies for universal Ayushman cover (Income criterion waived)'];
    if (p === 'annual_family_income' && attr(ctx, 'social_category') === 'EWS' && r.policy_id.includes('PMAY')) {
      const ok = pyFloat(val) <= 300000;
      return [ok, ok ? `annual_family_income (₹${rupees(val)}) <= EWS ceiling (₹300,000)` : `annual_family_income (₹${rupees(val)}) exceeds EWS ceiling of ₹300,000 (Note: Qualifies under LIG bracket up to ₹6,00,000)`];
    }
    const v = pyStr(val, isFloatField(p)), t = pyStr(th);
    const lower = x => pyStr(x, isFloatField(p)).toLowerCase();
    try {
      if (op === '<=') { const ok = pyFloat(val) <= pyFloat(th); return [ok, ok ? `${p} (${v}) <= threshold (${t})` : `${p} (${v}) exceeds threshold (${t})`]; }
      if (op === '>=') { const ok = pyFloat(val) >= pyFloat(th); return [ok, ok ? `${p} (${v}) >= threshold (${t})` : `${p} (${v}) is below minimum requirement (${t})`]; }
      if (op === '==') { const ok = lower(val) === pyStr(th).toLowerCase(); return [ok, ok ? `${p} matches '${t}'` : `${p} ('${v}') does not match required '${t}'`]; }
      if (op === '!=') { const ok = lower(val) !== pyStr(th).toLowerCase(); return [ok, ok ? `${p} is not '${t}'` : `${p} must not be '${t}'`]; }
      if (op === '>') { const ok = pyFloat(val) > pyFloat(th); return [ok, ok ? `${p} (${v}) > ${t}` : `${p} (${v}) does not satisfy > ${t}`]; }
      if (op === 'IN') {
        if (Array.isArray(th)) { const ok = th.some(x => lower(val) === pyStr(x).toLowerCase()); return [ok, ok ? `${p} '${v}' is recognized in ${t}` : `${p} '${v}' not in approved list ${t}`]; }
        return [pyStr(th).toLowerCase().includes(lower(val)), `${p} found in ${t}`];
      }
      if (op === 'NOT_IN') {
        if (Array.isArray(th)) return [!th.some(x => lower(val) === pyStr(x).toLowerCase()), `${p} not in excluded list`];
        const ok = !pyStr(th).toLowerCase().includes(lower(val));
        return [ok, ok ? `${p} not in excluded list` : `${p} '${v}' is excluded`];
      }
    } catch (e) {
      return [false, `Error evaluating predicate for ${p}: ${e.message}`];
    }
    return [false, `Unknown operator ${op}`];
  }

  function evaluateSchemeRules(pid, rules, ctx) {
    const sat = [], failed = [], missing = [];
    if (!rules.length) missing.push('eligibility_rules');
    let optPassed = false;
    const optFailed = [], optMissing = [];
    for (const r of rules) {
      const mandatory = r.is_mandatory !== false;
      if (attr(ctx, r.parameter) === null) { (mandatory ? missing : optMissing).push(r.parameter); continue; }
      const [ok, why] = evaluateRule(r, ctx);
      const text = `${r.clause_reference}: ${why}`;
      if (ok) { sat.push(text); optPassed = optPassed || !mandatory; } else (mandatory ? failed : optFailed).push(text);
    }
    if (!optPassed) { if (optMissing.length) missing.push(...optMissing); else failed.push(...optFailed); }
    return { policy_id: pid, is_eligible: !failed.length && !missing.length, has_missing_info: missing.length > 0, satisfied_conditions: sat, failed_conditions: failed, missing_fields: [...new Set(missing)] };
  }

  // GovReasonRAGPipeline.extract_context_and_intent
  function extract(query, provided) {
    const ctx = provided ? structuredClone(provided) : { ...parseContext({}), raw_query: query };
    const q = query.toLowerCase();
    if (ctx.state && ['all india', 'all', 'india'].includes(ctx.state.trim().toLowerCase())) ctx.state = null;

    const age = q.match(/\b(\d{1,3})[- ]*(?:years?|yrs?)[- ]*old\b|\b(\d{1,3})\s*yo\b|\bage[d]?(?: is| of|:)?\s*(\d{1,3})\b|\b(?:i am|i'm|he is|she is|(?:father|mother) is)\s+(?:now |a )?(\d{1,3})\b(?![\d,.]*\s*(?:lakh|lac|k\b|acre|%))/);
    if (age && ctx.age == null) { const a = parseInt(age.slice(1).find(g => g), 10); if (a <= 125) ctx.age = a; }
    if (ctx.annual_family_income == null) ctx.annual_family_income = annualIncome(q);
    const acres = q.match(/(\d+(?:\.\d+)?)\s*(acre|hectare)s?\b/);
    if (acres && ctx.land_holding_acres == null) ctx.land_holding_acres = parseFloat(acres[1]) * (acres[2] === 'hectare' ? 2.471 : 1);
    if (ctx.social_category == null) {
      for (const [cat, re] of [['EWS', /\bews\b|economically weaker/], ['SC', /\bsc\b(?!\s*\/\s*st)|scheduled caste/], ['ST', /(?<!sc\/)(?<!sc \/ )\bst\b|scheduled tribe/], ['OBC', /\bobc\b/]]) {
        if (re.test(q)) { ctx.social_category = cat; break; }
      }
    }
    if (ctx.location_type == null) {
      if (/\b(?:rural|village|gram panchayat)\b/.test(q)) ctx.location_type = 'rural';
      else if (/\b(?:urban|city|town)\b/.test(q)) ctx.location_type = 'urban';
    }
    if (ctx.pucca_house_owned == null) {
      if (/\b(?:no|without)\s+(?:a\s+)?(?:pucca\s+)?house\b|\bno pucca\b|(?:don't|do not|doesn't|does not)\s+(?:own|have)\s+(?:a|any)?\s*(?:\w+\s+)?(?:house|home|dwelling)\b|\brented (?:house|home|flat|room)\b/.test(q)) ctx.pucca_house_owned = false;
      else if (/\bown(?:s)?\s+(?:a|one)?\s*(?:\w+\s+)?(?:pucca|concrete)\b|\bown(?:s)? a (?:\w+\s+)?house\b/.test(q)) ctx.pucca_house_owned = true;
    }
    const ca = ctx.custom_attributes;
    if (!('income_tax_payee' in ca)) {
      if (/(?:don't|do not|doesn't|does not|never|not)\s+(?:pay|paid|an?)\s*(?:any )?income[- ]tax/.test(q)) ca.income_tax_payee = false;
      else if (/\b(?:pay|pays|paid|paying)\s+(?:\w+\s+)?income[- ]tax\b|\bincome[- ]tax[- ]pay(?:er|ee)\b/.test(q)) ca.income_tax_payee = true;
    }
    if (!('ekyc_completed' in ca) && q.includes('kyc')) {
      if (/(?:not|n't|never|yet to)\b[^.,;]{0,20}\be-?kyc\b|\be-?kyc\b[^.,;]{0,12}\b(?:not|pending|incomplete)\b/.test(q)) ca.ekyc_completed = false;
      else if (/\b(?:completed|done|finished)\s+(?:my\s+)?e-?kyc\b|(?<!is )(?<!if )\be-?kyc\s+(?:is\s+|has been\s+)?(?:completed|done)\b/.test(q)) ca.ekyc_completed = true;
    }
    if (ctx.state == null) {
      if (q.includes('hyderabad')) ctx.state = 'Telangana';
      else { const m = stateRe && q.match(stateRe); if (m) ctx.state = stateNames.get(m[1]); }
    }
    if (ctx.education_level == null) {
      if (/\b(?:engineering|b\.?tech)\b/.test(q)) ctx.education_level = 'Engineering';
      else if (/\bcollege\b/.test(q)) ctx.education_level = 'Graduation';
    }
    let intent;
    if (q.includes('compare') || q.includes('difference') || /\bvs\b/.test(q)) intent = 'policy_comparison';
    else if (q.includes('document') || q.includes('certificate')) intent = 'document_requirement';
    else if (['timeline', 'changed', 'version', 'amend'].some(w => q.includes(w))) intent = 'policy_timeline_evolution';
    else if (['both', 'simultaneously', 'conflict'].some(w => q.includes(w))) intent = 'conflict_verification';
    else if (q.includes('what if') || q.includes('increase')) intent = 'counterfactual_check';
    else intent = /\b(?:which|what)\b.{0,40}\b(?:schemes|scholarships|benefits)\b|\boverall eligibility\b/.test(q) ? 'multi_policy_eligibility' : 'eligibility_check';
    return [intent, ctx];
  }

  function annualIncome(q) {
    const amount = String.raw`(?:₹|\brs\.?|\binr)?\s*(\d[\d,]*(?:\.\d+)?)\s*(crores?|cr|lakhs?|lacs?|l|thousand|k)?\b`;
    const word = String.raw`(?:income|earn(?:s|ing|ings)?|salary)\b(?!\s*tax)`;
    const m = q.match(new RegExp(word + String.raw`[^\d]{0,40}?` + amount)) || q.match(new RegExp(amount + String.raw`[^\d]{0,25}?` + word));
    if (!m) return null;
    const unit = m[2] || '';
    const factor = unit.startsWith('cr') ? 1e7 : unit.startsWith('l') ? 1e5 : unit ? 1e3 : 1;
    const value = parseFloat(m[1].replace(/,/g, '')) * factor;
    if (value < 1000) return null;
    const nearby = q.slice(Math.max(0, m.index - 12), m.index + m[0].length + 15);
    return /month|\bpm\b/.test(nearby) ? value * 12 : value;
  }

  function activeVersion(pid) {
    const s = byId.get(pid);
    if (!s) return null;
    return (s.versions || []).find(v => v.version_tag === s.current_version || v.status === 'active') || (s.versions || [null])[0] || null;
  }

  // services/reasoning/conflict_resolver.py (hand-written notes for a few named schemes)
  function conflicts(ids, ctx) {
    const all = new Set([...ids, ...(ctx.existing_schemes_enrolled || [])]);
    const found = [];
    if (all.has('TS_EPASS_POSTMETRIC') && all.has('NSP_CSSS')) found.push({ policies: ['TS_EPASS_POSTMETRIC', 'NSP_CSSS'], strategy: 'STATUTORY_MUTUAL_EXCLUSION', clauses: [{ policy_id: 'NSP_CSSS', clause: 'Section 5 - Mutual Exclusion: Beneficiary cannot receive dual scholarships from Central/State sources.' }, { policy_id: 'TS_EPASS_POSTMETRIC', clause: 'Rule 7.3 - Prohibits simultaneous scholarship drawl from any other government agency.' }], resolution: 'Statutory Conflict Detected: Dual scholarship drawl is prohibited. Student cannot draw concurrent tuition/maintenance from both Central and State scholarship portals. Must choose either TS ePASS (covers tuition fee) or NSP CSSS (merit allowance).' });
    if (all.has('NSP_CSSS') && all.has('NMMSS_SCHOLARSHIP')) found.push({ policies: ['NSP_CSSS', 'NMMSS_SCHOLARSHIP'], strategy: 'STATUTORY_MUTUAL_EXCLUSION', clauses: [{ policy_id: 'NSP_CSSS', clause: 'Clause 4.2 - Disqualification if receiving other Central Sector scholarships.' }], resolution: 'Simultaneous drawl of two Central Sector merit scholarships is prohibited by Ministry of Education.' });
    if (all.has('TS_GRUHA_JYOTHI') && all.has('PM_SURYA_GHAR')) found.push({ policies: ['TS_GRUHA_JYOTHI', 'PM_SURYA_GHAR'], strategy: 'REGULATORY_TARIFF_HARMONIZATION', clauses: [{ policy_id: 'TS_GRUHA_JYOTHI', clause: 'G.O.Ms. 4 Section 3 - Gruha Jyothi zero-tariff applies strictly to domestic retail metered consumers with consumption <= 200 units.' }, { policy_id: 'PM_SURYA_GHAR', clause: 'MNRE Guidelines Section 4.1 - Grid-tied rooftop solar installations operate on bidirectional net-metering tariff.' }], resolution: 'Tariff Reconciliation Needed: Beneficiaries with grid-tied rooftop solar must settle net-metering bills via DISCOM regulations before Gruha Jyothi zero-bill adjustment is credited.' });
    if (all.has('PMAY_U') && ctx.pucca_house_owned) found.push({ policies: ['PMAY_U'], strategy: 'STATUTORY_INELIGIBILITY', clauses: [{ policy_id: 'PMAY_U', clause: 'Section 2.4 - A beneficiary family must not own a pucca house in any part of India.' }], resolution: 'Ineligible for PMAY-U 2.0: Ownership of pucca dwelling is an absolute disqualifier under MoHUA guidelines.' });
    if (all.has('PMEGP_LOAN') && all.has('PMMY_MUDRA')) found.push({ policies: ['PMEGP_LOAN', 'PMMY_MUDRA'], strategy: 'PROJECT_SEPARATION_RULE', clauses: [{ policy_id: 'PMEGP_LOAN', clause: 'KVIC PMEGP Section 3.3 - Units already financed under other Government Capital Subsidy schemes are ineligible.' }], resolution: 'An entrepreneur cannot seek PMEGP margin money capital subsidy for an enterprise setup already financed under MUDRA credit guarantee, unless expanding into a completely distinct project.' });
    if (!found.length) return { conflict_detected: false, conflicting_policy_ids: [], resolution_strategy: null, explanation: 'No cross-policy statutory conflicts detected. Schemes can be availed concurrently where applicable.' };
    const f = found[0];
    return { conflict_detected: true, conflicting_policy_ids: f.policies, conflicting_clauses: f.clauses, resolution_strategy: f.strategy, explanation: f.resolution };
  }

  const citation = c => ({
    citation_id: c.citation_id, source_id: c.source_id, title: c.title, authority: c.authority, authority_tier: c.authority_tier || 'TIER_1_MINISTRY_PORTAL',
    url: c.url, is_url_active: null, recovered_mirror_url: null, version_tag: c.version_tag, page_number: c.page_number ?? null, section: c.section ?? null,
    clause_text: c.clause_text, publication_date: null, effective_date: c.effective_date ?? null,
  });

  function matchingPolicyIds(ctx, limit = 8) {
    const m = schemes.filter(s => evaluateSchemeRules(s.id, schemeRules(s), ctx).is_eligible);
    m.sort((x, y) => (criteriaEncoded(x) ? 0 : 1) - (criteriaEncoded(y) ? 0 : 1) || y.rules.length - x.rules.length);
    return m.slice(0, limit).map(s => s.id);
  }

  const NAMED = [['PMAY_G', /\bpmay[- ]?g\b|\bpmay gramin\b|awas yojana gramin/], ['PMAY_U', /\bpmay\b(?![- ]?g(?:ramin)?\b)|\bawas yojana\b(?! gramin)/], ['TS_EPASS_POSTMETRIC', /\bepass\b/], ['PM_KISAN', /\bpm[- ]?kisan\b|kisan samman/], ['PM_JAY', /\bayushman bharat\b|\bpm[- ]?jay\b/]];
  const TOPICAL = [['PMAY_U', /\bhousing\b/], ['TS_EPASS_POSTMETRIC', /\bscholarships?\b|\bstudents?\b/], ['NSP_CSSS', /\bscholarships?\b|\bstudents?\b/], ['PM_KISAN', /\bfarmers?\b/], ['PM_JAY', /\bhealth\b/]];

  // GovReasonRAGPipeline.run
  function run(query, provided = null, policyIds = null) {
    const [intent, ctx] = extract(query, provided);
    const q = query.toLowerCase();
    const retrieved = policyIds ? [] : retrieve(query, ctx);
    const named = NAMED.filter(([, re]) => re.test(q)).map(([id]) => id);
    const topical = TOPICAL.filter(([, re]) => re.test(q)).map(([id]) => id);
    const targets = policyIds || [...new Set([...named, ...retrieved, ...topical])].filter(id => byId.has(id));

    // Evidence contract and coverage
    let total = 0, covered = 0, critTotal = 0, critCovered = 0;
    for (const pid of targets) {
      const s = byId.get(pid);
      const rules = s ? schemeRules(s) : [];
      if (rules.length) for (const r of rules) { const ok = attr(ctx, r.parameter) !== null; const crit = r.is_mandatory !== false; total++; covered += ok; if (crit) { critTotal++; critCovered += ok; } }
      else { const ok = ctx.annual_family_income != null; total++; covered += ok; critTotal++; critCovered += ok; }
      total++; covered++; critTotal++; critCovered++; // active version obligation, always satisfied
    }
    const critPct = total === 0 ? 0 : critTotal ? round((critCovered / critTotal) * 100, 1) : 100;

    const versions = new Map(targets.map(pid => [pid, activeVersion(pid)]));
    const evals = targets.filter(pid => byId.has(pid)).map(pid => evaluateSchemeRules(pid, schemeRules(byId.get(pid)), ctx));
    const conflict = conflicts(targets, ctx);

    // services/reasoning/decision_engine.py
    const results = [], statuses = [], confs = [];
    for (const e of evals) {
      const s = byId.get(e.policy_id) || {};
      const missing = [...e.missing_fields];
      let status, conf;
      if (e.has_missing_info) [status, conf] = ['INSUFFICIENT_INFORMATION', 0.5];
      else if (e.is_eligible) {
        if (conflict.conflict_detected && conflict.conflicting_policy_ids.includes(e.policy_id)) [status, conf] = ['CONDITIONALLY_ELIGIBLE', 0.85];
        else if (!criteriaEncoded(s)) { [status, conf] = ['CONDITIONALLY_ELIGIBLE', 0.5]; missing.push(CRITERIA_INCOMPLETE); }
        else [status, conf] = ['ELIGIBLE', 0.95];
      } else [status, conf] = ['INELIGIBLE', 0.95];
      statuses.push(status); confs.push(conf);
      results.push({
        policy_id: e.policy_id, scheme_name: s.name ?? e.policy_id, decision: status, confidence_score: conf,
        satisfied_conditions: e.satisfied_conditions, failed_conditions: e.failed_conditions, missing_information: missing,
        required_documents: s.required_documents || [], target_group: s.target_group ?? null, benefits_summary: s.benefits || '',
        citations: (s.citations || []).map(citation), official_application_url: s.official_portal ?? null,
      });
    }
    const primary = !statuses.length ? 'INSUFFICIENT_INFORMATION'
      : intent === 'multi_policy_eligibility' ? ['ELIGIBLE', 'CONDITIONALLY_ELIGIBLE', 'INSUFFICIENT_INFORMATION', 'INELIGIBLE'].find(x => statuses.includes(x))
      : statuses[0];

    const why = [], missingF = [], cites = [], docs = new Set(), next = new Set();
    for (const r of results) {
      why.push(...r.satisfied_conditions.map(c => `[${r.scheme_name}] ${c}`));
      why.push(...r.failed_conditions.map(c => `[${r.scheme_name} Disqualification] ${c}`));
      missingF.push(...r.missing_information.map(m => `[${r.scheme_name}] ${m}`));
      cites.push(...r.citations);
      r.required_documents.forEach(d => docs.add(d));
      if (r.official_application_url) next.add(`Apply directly on official portal: ${r.official_application_url}`);
    }
    if (conflict.conflict_detected) why.push(`Statutory Note: ${conflict.explanation}`);

    return {
      query, intent, decision_summary: summarise(intent, primary, results, versions), results, why_factors: why, missing_factors: missingF,
      policy_versions_used: [...versions].filter(([, v]) => v).map(([k, v]) => ({ policy_id: k, version: v.version_tag ?? 'active' })),
      citations: cites, next_steps: [...next], required_documents: [...docs],
      research_trace: {
        contract_id: `EC_${crypto.randomUUID().replace(/-/g, '').slice(0, 8)}`, total_obligations: total, covered_obligations: covered,
        critical_coverage_pct: critPct, decision_authorized: primary === 'ELIGIBLE' || primary === 'INELIGIBLE',
        conflict_detected: conflict.conflict_detected, resolution_strategy: conflict.resolution_strategy,
        overall_confidence: confs.length ? round(confs.reduce((a, b) => a + b, 0) / confs.length, 2) : 0,
        llm_provider: 'DeterministicPolicyLLM', dense_retrieval: false, retrieval: 'BM25', llm_verbalization: DETERMINISTIC[primary] || DETERMINISTIC.INSUFFICIENT_INFORMATION,
      },
      generated_at: new Date().toISOString(),
    };
  }

  function summarise(intent, primary, results, versions) {
    if (!results.length) return 'No scheme in the catalogue matches this question, so no eligibility decision was made. Try naming a scheme, a state or the kind of help you need.';
    let top = results[0];
    if (intent === 'document_requirement' && top.required_documents.length) return `Documents listed for ${top.scheme_name}: ${top.required_documents.join('; ')}. Check the official portal before applying.`;
    if (intent === 'policy_comparison' || intent === 'policy_timeline_evolution') {
      const v = versions.get(top.policy_id) || {};
      return `The version of ${top.scheme_name} in force in this catalogue is ${v.version_tag ?? 'unknown'}, effective from ${v.effective_from ?? 'an unrecorded date'}. The catalogue does not hold the full text of each version, so a clause-by-clause comparison is not available here.`;
    }
    const same = results.filter(r => r.decision === primary);
    top = same[0];
    const names = same.map(r => r.scheme_name).join(', ');
    if (primary === 'ELIGIBLE') return `The details you gave meet every rule encoded for: ${names}. The administering department makes the final decision.`;
    if (primary === 'CONDITIONALLY_ELIGIBLE') return `You may be eligible for: ${names}. Some conditions could not be checked here, so confirm the full criteria on the official portal before applying.`;
    if (primary === 'INSUFFICIENT_INFORMATION') return `Not enough information to decide on ${top.scheme_name}. Please provide: ${[...new Set(top.missing_information)].sort().map(m => m.replace(/_/g, ' ')).join(', ')}.`;
    return `The details you gave do not meet a mandatory rule of ${top.scheme_name}: ${top.failed_conditions.join('; ')}.`;
  }

  function eligibility(ctx) {
    const income = ctx.annual_family_income == null || ctx.annual_family_income === 0 ? 'N/A' : pyStr(ctx.annual_family_income, true);
    const query = `Check overall eligibility for citizen age ${ctx.age || 'N/A'}, income ₹${income}, state ${ctx.state || 'All'}.`;
    const ids = matchingPolicyIds(ctx);
    return run(query, ctx, ids.length ? ids : null);
  }

  const graphNodes = new Set();
  for (const s of schemes) { graphNodes.add(s.id); for (const v of s.versions || []) graphNodes.add(`${s.id}_${v.version_tag}`); for (const r of s.rules || []) graphNodes.add(r.rule_id); }
  const health = {
    status: 'HEALTHY', service: 'GovReasonRAG API', indexed_schemes: schemes.length, graph_nodes: graphNodes.size,
    indexed_versions: schemes.reduce((a, s) => a + (s.versions || []).length, 0), encoded_rules: schemes.reduce((a, s) => a + (s.rules || []).length, 0),
    schemes_with_full_verdict: schemes.filter(criteriaEncoded).length, dense_retrieval: false, llm_provider: 'DeterministicPolicyLLM', retrieval: 'BM25',
    runtime: 'Cloudflare Worker (JavaScript port of the Python API)', version: '1.0.0-research',
  };

  async function checkUrl(url) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'GovReasonRAG-CivicBot/1.0 (Research Verification)' }, signal: AbortSignal.timeout(1500), redirect: 'follow' });
      return [200, 301, 302, 304].includes(res.status);
    } catch { return false; }
  }
  const GOV = ['gov.in', 'nic.in', 'cgg.gov.in', 'telangana.gov.in', 'india.gov.in', 'myscheme.gov.in', 'education.gov.in', 'pfrda.org.in', 'indiapost.gov.in', 'kviconline.gov.in', 'mudra.org.in'];
  async function verifyUrl(url, live) {
    let domain = '';
    try { domain = new URL(url).hostname.toLowerCase(); } catch { /* not a URL */ }
    const gov = GOV.some(d => domain === d || domain.endsWith('.' + d));
    let alive = null;
    if (live && url.startsWith('http')) {
      alive = await checkUrl(url);
      if (!alive) return { original_url: url, is_active: false, recovery_action_taken: true, recovered_url: 'https://www.myscheme.gov.in', authority: 'National Portal of India / myScheme Aggregator', domain_verified: gov, notice: 'Link unreachable or 404 detected. Redirected to National myScheme authoritative repository.' };
    }
    return { original_url: url, is_active: alive, recovery_action_taken: false, recovered_url: url, authority: gov ? 'Government Domain' : 'Other Domain', domain_verified: gov, notice: alive ? 'Link responded to a live check.' : 'Link not checked. Only the domain name was compared with the government domain list.' };
  }

  async function readJson(request) {
    const text = await request.text();
    if (text.length > 20000) throw new HttpError(413, 'Request body is too large.');
    try { return JSON.parse(text); } catch { throw new HttpError(422, [{ loc: ['body'], msg: 'JSON decode error' }]); }
  }

  // apps/api/main.py routes. Returns [status, body].
  async function handle(request) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    const method = request.method;
    const only = m => { if (method !== m) throw new HttpError(405, 'Method Not Allowed'); };
    let m;
    if (path === '/api/health') { only('GET'); return [200, health]; }
    if (path === '/api/chat') {
      only('POST');
      const body = await readJson(request);
      if (!body || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(422, [{ loc: ['body'], msg: 'Input should be an object' }]);
      if (typeof body.query !== 'string') throw new HttpError(422, [{ loc: ['body', 'query'], msg: 'Field required (a string)' }]);
      if (body.query.length > 2000) throw new HttpError(422, [{ loc: ['body', 'query'], msg: 'String should have at most 2000 characters' }]);
      const ctx = body.citizen_context == null ? null : parseContext(body.citizen_context, 'citizen_context');
      if (!body.query.trim()) throw new HttpError(400, 'Query cannot be empty.');
      return [200, run(body.query, ctx)];
    }
    if (path === '/api/eligibility/check') { only('POST'); return [200, eligibility(parseContext(await readJson(request)))]; }
    if (path === '/api/policies') {
      only('GET');
      const mv = Number(url.searchParams.get('min_versions') ?? 2);
      if (!Number.isInteger(mv) || mv < 2 || mv > 20) throw new HttpError(422, [{ loc: ['query', 'min_versions'], msg: 'Input should be a whole number from 2 to 20' }]);
      const list = schemes.filter(s => (s.versions || []).length >= mv);
      return [200, { count: list.length, schemes: list }];
    }
    if ((m = path.match(/^\/api\/policies\/([^/]+)\/versions$/))) {
      only('GET');
      const id = decodeURIComponent(m[1]);
      const s = byId.get(id);
      const tl = s ? [...(s.versions || [])].sort((x, y) => ((x.effective_from ?? '') < (y.effective_from ?? '') ? 1 : (x.effective_from ?? '') > (y.effective_from ?? '') ? -1 : 0)) : [];
      if (!tl.length) throw new HttpError(404, `No versions found for policy '${id}'.`);
      return [200, { policy_id: id, timeline: tl }];
    }
    if ((m = path.match(/^\/api\/policies\/([^/]+)$/))) {
      only('GET');
      const id = decodeURIComponent(m[1]);
      const s = byId.get(id) || schemes.find(x => x.code === id);
      if (!s) throw new HttpError(404, `Scheme '${id}' not found.`);
      return [200, s];
    }
    if (path === '/api/policy/compare') {
      only('POST');
      const body = await readJson(request);
      const ids = body?.policy_ids;
      if (!Array.isArray(ids) || ids.length > 10 || ids.some(x => typeof x !== 'string')) throw new HttpError(422, [{ loc: ['body', 'policy_ids'], msg: 'Input should be a list of up to 10 scheme ids' }]);
      const selected = schemes.filter(s => ids.includes(s.id));
      if (selected.length < 2) throw new HttpError(400, 'Select at least 2 valid schemes for comparison.');
      return [200, { comparison: selected, parameters_compared: ['target_group', 'benefits', 'current_version', 'rules', 'required_documents'] }];
    }
    if ((m = path.match(/^\/api\/evidence\/([^/]+)$/))) {
      only('GET');
      const id = decodeURIComponent(m[1]);
      let found = null;
      for (const s of schemes) { found = (s.citations || []).find(c => c.citation_id === id); if (found) break; }
      if (!found) throw new HttpError(404, `Citation '${id}' not found.`);
      const live = ['true', '1', 'yes', 'on'].includes((url.searchParams.get('live') || '').toLowerCase());
      return [200, { citation: found, verification: await verifyUrl(found.url, live) }];
    }
    throw new HttpError(404, 'Not Found');
  }

  // For cloudflare/extras.js (features without a Python reference): the catalogue, a state name as spelled in the
  // catalogue (null when not a single state), and the rule check of one scheme.
  const stateOf = name => (name ? stateNames.get(name.trim().toLowerCase()) ?? null : null);
  const ruleCheck = (s, ctx) => evaluateSchemeRules(s.id, schemeRules(s), ctx);
  return { handle, run, eligibility, bm25, retrieve, extract, health, schemes, stateOf, ruleCheck, rulesOf: schemeRules };
}
