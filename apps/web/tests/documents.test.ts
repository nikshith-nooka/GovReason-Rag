// The merged document plan and the combine table read only what the catalogue stores.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { canonicalDocuments, combineTable, documentPlan, mostUseful } from '../src/lib/documents';

const schemes: any[] = JSON.parse(readFileSync(new URL('../../../data/processed/schemes.json', import.meta.url), 'utf8')).schemes;
const asResult = (s: any) => ({ policy_id: s.id, scheme_name: s.name, required_documents: s.required_documents, benefits_summary: s.benefits, target_group: s.target_group, citations: s.citations });
const byId = (id: string) => asResult(schemes.find(s => s.id === id));

describe('document plan', () => {
  it('gives every catalogue spelling a plain name', () => {
    expect(canonicalDocuments('Aadhaar Card (UIDAI)')).toEqual(['Aadhaar card']);
    expect(canonicalDocuments('Bank Account linked with NPCI / Aadhaar')).toEqual(['Bank account linked to Aadhaar (NPCI)']);
    expect(canonicalDocuments('Bank Account Passbook / DBT Enabled Account')).toEqual(['Bank account passbook']);
    expect(canonicalDocuments('Domicile / Category Certificate')).toEqual(['Caste or category certificate', 'Proof of residence (or domicile certificate)']);
    expect(canonicalDocuments('Income Certificate from MRO (≤ ₹2.5L)')).toEqual(['Income certificate']);
    expect(canonicalDocuments('Karnataka Domicile / Residence Proof')).toEqual(['Proof of residence (or domicile certificate)']);
    expect(canonicalDocuments('Auto-debit mandate registration')).toEqual(['Auto-debit mandate registration']);
  });
  it('merges, counts schemes once each, and puts certificates first', () => {
    const a = { scheme_name: 'A', required_documents: ['Aadhaar Card (UIDAI)', 'Aadhaar Card', 'Income certificate (BPL status)'] };
    const b = { scheme_name: 'B', required_documents: ['Aadhaar Card (UIDAI)', 'Bank Account Passbook'] };
    const c = { scheme_name: 'C', required_documents: ['Aadhaar Card', 'Bank Account Passbook'] };
    const plan = documentPlan([a, b, c]);
    expect(plan.map(d => [d.name, d.schemes.length])).toEqual([['Income certificate', 1], ['Aadhaar card', 3], ['Bank account passbook', 2]]);
    expect(plan[1].spellings).toEqual(['Aadhaar Card (UIDAI)', 'Aadhaar Card']);
    expect(mostUseful(plan)!.name).toBe('Aadhaar card');
    expect(documentPlan([])).toEqual([]);
    expect(mostUseful([])).toBeNull();
  });
  it('every document in the catalogue maps to something non-empty', () => {
    for (const s of schemes) for (const d of s.required_documents) expect(canonicalDocuments(d).every(n => n.length > 2), d).toBe(true);
  });
});

describe('combine table', () => {
  it('quotes the catalogue text that excludes another benefit, with its source', () => {
    const rows = combineTable([byId('AFDM'), byId('PMAY_U')]);
    const ex = rows.find(r => r.status === 'may-not')!;
    expect(ex.schemes).toEqual([byId('AFDM').scheme_name]);
    expect(ex.why).toContain('not receiving a Marriage Grant');
    expect(ex.source?.url).toMatch(/^https:\/\//);
  });
  it('quotes "in addition to" text as can-combine', () => {
    const rows = combineTable([byId('CMSS')]);
    expect(rows).toEqual([expect.objectContaining({ status: 'can', why: expect.stringContaining('in addition to other scholarships') })]);
  });
  it('says "can" only when the text names another scheme, scholarship or subsidy (real catalogue sentences)', () => {
    const status = (id: string) => combineTable([byId(id)])[0]?.status;
    expect(status('CMSS')).toBe('can'); // "in addition to other scholarships"
    expect(status('CMSRCIS')).toBe('can'); // "in addition to the 30% subsidy scheme* of the MNRE"
    for (const id of ['APWESMC', 'APWESMNC', 'DPABOCWWB', 'DDSKPDFS', 'BSG']) expect(status(id), id).not.toBe('can'); // own pension top-up, ex-gratia, RA/PDF posts, own subsidy
    expect(combineTable([byId('DPABOCWWB')])[0]).toMatchObject({ status: 'not-verified', why: expect.stringContaining('in addition to this pension') });
    const can = schemes.filter(s => combineTable([asResult(s)]).some(r => r.status === 'can')).map(s => s.id).sort();
    expect(can).toEqual(['CMSRCIS', 'CMSS']);
  });
  it('the 10 exclusion sentences in the catalogue are all about another benefit', () => {
    const mayNot = schemes.filter(s => combineTable([asResult(s)]).some(r => r.status === 'may-not'));
    expect(mayNot.map(s => s.id).sort()).toEqual(['AFDM', 'FABESM', 'FAESMW', 'FAOCESM', 'FAPPESM', 'FAWWIIVWWWIIV', 'UKSAPTD', 'UWPS', 'WPHBOCWWB', 'WWIIP']);
  });
  it('shows hand-written notes as cannot, marked not verified, and never invents a source', () => {
    const rows = combineTable([byId('TS_EPASS_POSTMETRIC'), byId('NSP_CSSS')]);
    expect(rows[0]).toMatchObject({ status: 'cannot', source: null });
    expect(rows[0].why).toMatch(/Not verified/);
  });
  it('puts every other pair in one not-verified row', () => {
    const rows = combineTable([byId('PMAY_U'), byId('PM_KISAN'), byId('PM_JAY')]);
    expect(rows).toEqual([{ schemes: [byId('PMAY_U').scheme_name, byId('PM_KISAN').scheme_name, byId('PM_JAY').scheme_name], status: 'not-verified', why: expect.any(String), source: null }]);
  });
});
