// splitRule: a rule result from the API -> its clause and what was compared, in plain words, nothing added.
import { describe, expect, it } from 'vitest';
import { splitRule } from '../src/lib/plain';

describe('splitRule', () => {
  it.each([
    ['Section 3.1 - Income Eligibility Criteria: annual_family_income (250000.0) <= threshold (900000)', 'Section 3.1 - Income Eligibility Criteria', 'annual family income: 2,50,000, limit 9,00,000'],
    ["[PMAY] Section 2.4 - Beneficiary Definition (Must not own pucca house anywhere in India): pucca_house_owned matches 'False'", 'Section 2.4 - Beneficiary Definition (Must not own pucca house anywhere in India)', 'pucca house owned: no'],
    ['Minimum age (Art. 41): age (62) >= threshold (60)', 'Minimum age (Art. 41)', 'age: 62, minimum 60'],
    ["Rural only: location_type ('urban') does not match required 'rural'", 'Rural only', "location type ('urban') does not match required 'rural'"],
    ['Full eligibility criteria are not encoded', 'Full eligibility criteria are not encoded', ''],
  ])('%s', (raw, name, detail) => expect(splitRule(raw)).toEqual({ name, detail }));
});
