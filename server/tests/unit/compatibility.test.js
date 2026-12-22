const { canDonate, isEligible } = require('../../src/services/matchingService');

// Copied from PLAN.md, not from the code, so a mistake in one shows up against the other.
// Donor group -> recipient groups it can give to.
const PLAN_TABLE = {
  'O-': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
  'O+': ['O+', 'A+', 'B+', 'AB+'],
  'A-': ['A-', 'A+', 'AB-', 'AB+'],
  'A+': ['A+', 'AB+'],
  'B-': ['B-', 'B+', 'AB-', 'AB+'],
  'B+': ['B+', 'AB+'],
  'AB-': ['AB-', 'AB+'],
  'AB+': ['AB+'],
};

const GROUPS = Object.keys(PLAN_TABLE);
const PAIRS = GROUPS.flatMap((donor) =>
  GROUPS.map((recipient) => [donor, recipient, PLAN_TABLE[donor].includes(recipient)])
);

describe('canDonate', () => {
  test('covers all 64 donor and recipient pairs', () => {
    expect(PAIRS).toHaveLength(64);
  });

  test.each(PAIRS)('%s donor to %s recipient: %s', (donor, recipient, expected) => {
    expect(canDonate(donor, recipient)).toBe(expected);
  });

  test('O- can give to everyone and AB+ can receive from everyone', () => {
    expect(GROUPS.every((recipient) => canDonate('O-', recipient))).toBe(true);
    expect(GROUPS.every((donor) => canDonate(donor, 'AB+'))).toBe(true);
  });
});

describe('isEligible', () => {
  const NOW = new Date('2026-12-21T12:00:00Z');

  test.each([
    ['never donated and available', { available: true, lastDonationDate: null }, true],
    ['donated 90 days ago', { available: true, lastDonationDate: new Date('2026-09-22') }, true],
    ['donated 89 days ago', { available: true, lastDonationDate: new Date('2026-09-23') }, false],
    ['not available', { available: false, lastDonationDate: null }, false],
    ['a future donation date', { available: true, lastDonationDate: new Date('2027-01-01') }, false],
  ])('%s: %s', (_, profile, expected) => {
    expect(isEligible(profile, NOW)).toBe(expected);
  });
});
