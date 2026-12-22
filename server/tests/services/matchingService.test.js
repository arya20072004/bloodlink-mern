const mongoose = require('mongoose');
const { User, DonorProfile, Request } = require('../../src/models');
const {
  daysUntilEligible,
  findMatchingDonors,
  findMatchingRequests,
  isMatch,
} = require('../../src/services/matchingService');
const { useTestDb } = require('../setup/testDb');

useTestDb();

const NOW = new Date('2026-12-21T12:00:00Z');
const DAYS_AGO_89 = new Date('2026-09-23');
const DAYS_AGO_90 = new Date('2026-09-22');

let count = 0;
async function createDonor(overrides = {}) {
  count += 1;
  const user = await User.create({
    name: `Donor ${count}`,
    email: `donor${count}@example.com`,
    passwordHash: 'not-a-real-hash',
    role: 'donor',
  });
  return DonorProfile.create({
    user: user._id,
    bloodGroup: 'O-',
    area: 'Kothrud',
    phone: '9876543210',
    ...overrides,
  });
}

const createRequest = (overrides = {}) =>
  Request.create({
    hospital: new mongoose.Types.ObjectId(),
    bloodGroup: 'A+',
    units: 1,
    area: 'Kothrud',
    urgency: 'high',
    ...overrides,
  });

describe('daysUntilEligible', () => {
  test('counts down to the 90th day', () => {
    expect(daysUntilEligible(null, NOW)).toBe(0);
    expect(daysUntilEligible(DAYS_AGO_90, NOW)).toBe(0);
    expect(daysUntilEligible(DAYS_AGO_89, NOW)).toBe(1);
  });

  test('changes day at midnight in India, not midnight UTC', () => {
    expect(daysUntilEligible(DAYS_AGO_89, new Date('2026-12-21T18:29:00Z'))).toBe(1);
    expect(daysUntilEligible(DAYS_AGO_89, new Date('2026-12-21T18:31:00Z'))).toBe(0);
  });
});

describe('matching', () => {
  test('finds only compatible, eligible, available donors in the same area', async () => {
    const request = await createRequest({ bloodGroup: 'A+' });
    const donors = {
      neverDonated: await createDonor({ bloodGroup: 'O-' }),
      donated90DaysAgo: await createDonor({ bloodGroup: 'A+', lastDonationDate: DAYS_AGO_90 }),
      donated89DaysAgo: await createDonor({ bloodGroup: 'A+', lastDonationDate: DAYS_AGO_89 }),
      wrongGroup: await createDonor({ bloodGroup: 'B+' }),
      unavailable: await createDonor({ available: false }),
      elsewhere: await createDonor({ area: 'Baner' }),
    };

    const found = await findMatchingDonors(request, NOW);

    expect(found.map(({ id }) => id)).toEqual([
      donors.neverDonated.id,
      donors.donated90DaysAgo.id,
    ]);
    expect(found[0].user.name).toBe('Donor 1');

    // The single-donor check must agree with the database query.
    for (const donor of Object.values(donors)) {
      expect(isMatch(donor, request, NOW)).toBe(found.some(({ id }) => id === donor.id));
    }
  });

  test('finds only open requests the donor can help with', async () => {
    const donor = await createDonor({ bloodGroup: 'A-' });
    const match = await createRequest({ bloodGroup: 'AB+' });
    await createRequest({ bloodGroup: 'O-' });
    await createRequest({ area: 'Baner' });
    await createRequest({ status: 'fulfilled' });

    const found = await findMatchingRequests(donor, NOW);

    expect(found.map(({ id }) => id)).toEqual([match.id]);
  });

  test('the database query also changes day at midnight in India', async () => {
    const request = await createRequest();
    const donor = await createDonor({ lastDonationDate: DAYS_AGO_89 });
    const lateEvening = new Date('2026-12-21T18:29:00Z'); // 23:59 in India
    const justAfterMidnight = new Date('2026-12-21T18:31:00Z'); // 00:01 the next day in India

    expect(await findMatchingDonors(request, lateEvening)).toEqual([]);
    expect((await findMatchingDonors(request, justAfterMidnight)).map(({ id }) => id)).toEqual([
      donor.id,
    ]);
    expect(isMatch(donor, request, lateEvening)).toBe(false);
    expect(isMatch(donor, request, justAfterMidnight)).toBe(true);
  });

  test('offers no requests to a donor who is not eligible yet', async () => {
    const donor = await createDonor({ lastDonationDate: DAYS_AGO_89 });
    await createRequest();

    expect(await findMatchingRequests(donor, NOW)).toEqual([]);
  });
});
