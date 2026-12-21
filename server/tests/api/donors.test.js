const request = require('supertest');
const app = require('../../src/app');
const { DonorProfile, Request } = require('../../src/models');
const { useTestDb } = require('../setup/testDb');
const { signUp, signUpDonor, profileBody, daysAgo } = require('../setup/apiHelpers');

useTestDb();

describe('donor profile', () => {
  test('is empty at first, then can be created and updated', async () => {
    const donor = await signUp('donor');
    expect((await donor.get('/donors/me')).body).toEqual({ profile: null, eligibility: null });

    const created = await donor
      .put('/donors/me')
      .send(profileBody({ area: ' Kothrud ', city: 'Pune', lastDonationDate: daysAgo(89) }));

    expect(created.status).toBe(200);
    expect(created.body).toEqual({
      profile: {
        bloodGroup: 'O-',
        area: 'kothrud',
        city: 'Pune',
        phone: '9876543210',
        lastDonationDate: daysAgo(89),
        available: true,
      },
      eligibility: { eligible: false, daysUntilEligible: 1 },
    });

    const updated = await donor
      .put('/donors/me')
      .send(profileBody({ area: 'Baner', lastDonationDate: null }));

    expect(updated.body.profile).toMatchObject({
      area: 'baner',
      city: 'Pune',
      lastDonationDate: null,
    });
    expect(updated.body.eligibility).toEqual({ eligible: true, daysUntilEligible: 0 });
    expect(await DonorProfile.countDocuments()).toBe(1);
  });

  test('ignores an attempt to set the profile owner', async () => {
    const donor = await signUp('donor');
    const other = await signUp('donor');

    await donor.put('/donors/me').send(profileBody({ user: other.id }));

    expect((await other.get('/donors/me')).body.profile).toBeNull();
    expect((await donor.get('/donors/me')).body.profile).not.toBeNull();
  });

  test.each([
    ['bloodGroup', 'C+'],
    ['area', '  '],
    ['phone', '12345'],
    ['lastDonationDate', '2026-02-30'],
    ['lastDonationDate', daysAgo(-1)],
    ['available', 'yes'],
  ])('rejects %s "%s"', async (field, value) => {
    const donor = await signUp('donor');
    const res = await donor.put('/donors/me').send(profileBody({ [field]: value }));

    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([{ field, message: expect.any(String) }]);
  });
});

describe('matching requests', () => {
  test('lists open requests the donor can help with', async () => {
    const hospital = await signUp('hospital', 'City Hospital');
    const donor = await signUpDonor({ bloodGroup: 'O-' });
    const base = { hospital: hospital.id, units: 2, urgency: 'high', area: 'kothrud' };
    const match = await Request.create({ ...base, bloodGroup: 'A+', rawText: 'private note' });
    await Request.create({ ...base, bloodGroup: 'A+', area: 'baner' });

    const res = await donor.get('/donors/me/requests');

    expect(res.status).toBe(200);
    expect(res.body.requests).toHaveLength(1);
    expect(res.body.requests[0]).toMatchObject({
      id: match.id,
      hospitalName: 'City Hospital',
      hasResponded: false,
    });
    expect(res.body.requests[0]).not.toHaveProperty('rawText');
    expect(res.body.requests[0]).not.toHaveProperty('responders');
  });

  test('is empty for a donor without a profile', async () => {
    const donor = await signUp('donor');

    expect((await donor.get('/donors/me/requests')).body).toEqual({ requests: [] });
  });
});

test('donor routes need a donor account', async () => {
  const hospital = await signUp('hospital');

  for (const path of ['/donors/me', '/donors/me/requests']) {
    expect((await request(app).get(`/api${path}`)).status).toBe(401);
    expect((await hospital.get(path)).status).toBe(403);
  }
  expect((await hospital.put('/donors/me').send(profileBody())).status).toBe(403);
});
