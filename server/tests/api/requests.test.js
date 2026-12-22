const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../../src/app');
const { Request, User } = require('../../src/models');
const { useTestDb } = require('../setup/testDb');
const { signUp, signUpDonor, profileBody, daysAgo } = require('../setup/apiHelpers');

useTestDb();

const PHONE = '9123456780';
const OTHER_PHONE = '9000000001';
// Everything a donor may see of a request, and nothing else.
const DONOR_VIEW_KEYS = [
  'area',
  'bloodGroup',
  'createdAt',
  'hasResponded',
  'hospitalName',
  'id',
  'neededBy',
  'status',
  'units',
  'urgency',
];

const requestBody = (overrides = {}) => ({
  rawText: 'need 2 units A positive near Kothrud by tonight',
  bloodGroup: 'A+',
  units: 2,
  area: 'Kothrud',
  urgency: 'high',
  neededBy: new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString(),
  parsedByAI: true,
  ...overrides,
});

async function createRequest(hospital, overrides) {
  const res = await hospital.post('/requests').send(requestBody(overrides));
  if (res.status !== 201) throw new Error(`Request not created: ${JSON.stringify(res.body)}`);
  return res.body.request;
}

test('the full flow: create, match, respond, see the phone number, fulfil', async () => {
  const hospital = await signUp('hospital', 'City Hospital');
  const donor = await signUpDonor({ phone: PHONE }, 'Asha');
  await signUpDonor({ bloodGroup: 'B+' });
  await signUpDonor({ lastDonationDate: daysAgo(10) });

  // Creating the request returns the matching donor's name and area, without a phone number or exact blood group.
  const created = await hospital.post('/requests').send(requestBody());
  const { id } = created.body.request;
  const expectedMatch = { id: donor.id, name: 'Asha', area: 'kothrud' };
  expect(created.status).toBe(201);
  expect(created.body.request).toMatchObject({ status: 'open', area: 'kothrud', parsedByAI: true });
  expect(created.body.matches).toEqual([expectedMatch]);
  expect((await hospital.get(`/requests/${id}/matches`)).body.matches).toEqual([expectedMatch]);
  expect((await hospital.get(`/requests/${id}`)).body.request.responders).toEqual([]);

  // The donor responds.
  const responded = await donor.post(`/requests/${id}/respond`);
  expect(responded.status).toBe(200);
  expect(responded.body.request).toMatchObject({ hasResponded: true, hospitalName: 'City Hospital' });
  expect(responded.body.request).not.toHaveProperty('responders');

  // Only now does the hospital see the phone number and blood group.
  const detail = await hospital.get(`/requests/${id}`);
  expect(detail.body.request.responders).toEqual([
    { ...expectedMatch, bloodGroup: 'O-', phone: PHONE, respondedAt: expect.any(String) },
  ]);

  const closed = await hospital.patch(`/requests/${id}/status`).send({ status: 'fulfilled' });
  expect(closed.status).toBe(200);
  expect(closed.body.request.status).toBe('fulfilled');

  const mine = await hospital.get('/requests/mine');
  expect(mine.body.requests).toEqual([
    expect.objectContaining({ id, status: 'fulfilled', responderCount: 1 }),
  ]);
});

describe('responding', () => {
  test('counts once, even when two responses arrive together', async () => {
    const donor = await signUpDonor();
    const { id } = await createRequest(await signUp('hospital'));

    const results = await Promise.all([
      donor.post(`/requests/${id}/respond`),
      donor.post(`/requests/${id}/respond`),
    ]);
    const later = await donor.post(`/requests/${id}/respond`);

    expect(results.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect(later.status).toBe(409);
    expect((await Request.findById(id)).responders).toHaveLength(1);
  });

  test('is refused once the request is closed', async () => {
    const hospital = await signUp('hospital');
    const donor = await signUpDonor();
    const { id } = await createRequest(hospital);
    await hospital.patch(`/requests/${id}/status`).send({ status: 'cancelled' });

    expect((await donor.post(`/requests/${id}/respond`)).status).toBe(409);
  });

  test('a matching donor and a responder can still see that a request was closed', async () => {
    const hospital = await signUp('hospital');
    const responder = await signUpDonor();
    const matching = await signUpDonor();
    const { id } = await createRequest(hospital);
    await responder.post(`/requests/${id}/respond`);
    await hospital.patch(`/requests/${id}/status`).send({ status: 'cancelled' });

    for (const donor of [responder, matching]) {
      const res = await donor.get(`/requests/${id}`);
      expect(res.status).toBe(200);
      expect(res.body.request.status).toBe('cancelled');
      expect(res.body.request).not.toHaveProperty('responders');
    }
  });

  test('is refused for a donor who does not match or has no profile', async () => {
    const { id } = await createRequest(await signUp('hospital'));
    const donors = [
      await signUpDonor({ bloodGroup: 'B+' }),
      await signUpDonor({ area: 'Baner' }),
      await signUpDonor({ lastDonationDate: daysAgo(89) }),
      await signUpDonor({ available: false }),
      await signUp('donor'),
    ];

    for (const donor of donors) {
      expect((await donor.post(`/requests/${id}/respond`)).status).toBe(403);
      expect((await donor.get(`/requests/${id}`)).status).toBe(403);
    }
  });
});

describe('access', () => {
  test('another hospital cannot view, match or close the request', async () => {
    const { id } = await createRequest(await signUp('hospital'));
    const other = await signUp('hospital');

    expect((await other.get(`/requests/${id}`)).status).toBe(403);
    expect((await other.get(`/requests/${id}/matches`)).status).toBe(403);
    expect((await other.patch(`/requests/${id}/status`).send({ status: 'cancelled' })).status).toBe(403);
    expect((await other.get('/requests/mine')).body.requests).toEqual([]);
    expect((await Request.findById(id)).status).toBe('open');
  });

  test('each route accepts only its own role', async () => {
    const hospital = await signUp('hospital');
    const donor = await signUpDonor();
    const { id } = await createRequest(hospital);

    expect((await donor.post('/requests').send(requestBody())).status).toBe(403);
    expect((await donor.get('/requests/mine')).status).toBe(403);
    expect((await donor.get(`/requests/${id}/matches`)).status).toBe(403);
    expect((await donor.patch(`/requests/${id}/status`).send({ status: 'fulfilled' })).status).toBe(403);
    expect((await hospital.post(`/requests/${id}/respond`)).status).toBe(403);
  });

  test('a matching donor can view the request without the hospital-only fields', async () => {
    const donor = await signUpDonor();
    const { id } = await createRequest(await signUp('hospital'));

    const res = await donor.get(`/requests/${id}`);

    expect(res.status).toBe(200);
    expect(res.body.request).not.toHaveProperty('rawText');
    expect(res.body.request).not.toHaveProperty('responders');
  });

  test('an unknown request is 404 and a bad id is 400', async () => {
    const hospital = await signUp('hospital');

    expect((await hospital.get(`/requests/${new mongoose.Types.ObjectId()}`)).status).toBe(404);
    expect((await hospital.get('/requests/123')).status).toBe(400);
  });
});

describe('validation and status', () => {
  test.each([
    ['bloodGroup', 'C+'],
    ['units', 0],
    ['units', 1.5],
    ['area', ''],
    ['urgency', 'whenever'],
    ['neededBy', '2020-01-01T10:00:00Z'],
    ['neededBy', '2099-01-01T10:00:00'],
    ['neededBy', '2099-02-30T10:00:00Z'],
    ['rawText', 'a'.repeat(1001)],
  ])('create rejects %s "%s"', async (field, value) => {
    const hospital = await signUp('hospital');
    const res = await hospital.post('/requests').send(requestBody({ [field]: value }));

    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([{ field, message: expect.any(String) }]);
  });

  test('the client cannot set the owner, status or responders', async () => {
    const hospital = await signUp('hospital');
    const other = await signUp('hospital');
    const { id } = await createRequest(hospital, {
      hospital: other.id,
      status: 'fulfilled',
      responders: [{ donor: other.id }],
    });

    const saved = await Request.findById(id);

    expect(saved.hospital.toString()).toBe(hospital.id);
    expect(saved.status).toBe('open');
    expect(saved.responders).toHaveLength(0);
  });

  test('a closed request cannot be reopened or changed', async () => {
    const hospital = await signUp('hospital');
    const { id } = await createRequest(hospital);
    const setStatus = (status) => hospital.patch(`/requests/${id}/status`).send({ status });

    expect((await setStatus('fulfilled')).status).toBe(200);
    expect((await setStatus('cancelled')).status).toBe(409);
    expect((await setStatus('open')).status).toBe(400);
  });
});

describe('gaps found in review', () => {
  test('matches donor and request areas regardless of case and spaces', async () => {
    const hospital = await signUp('hospital');
    const donor = await signUpDonor({ area: 'KOTHRUD' });

    const created = await hospital.post('/requests').send(requestBody({ area: '  kOtHrUd ' }));

    expect(created.status).toBe(201);
    expect(created.body.matches.map(({ id }) => id)).toEqual([donor.id]);
    expect((await donor.post(`/requests/${created.body.request.id}/respond`)).status).toBe(200);
  });

  test('a donor who responded keeps access after they stop matching, and cannot respond again', async () => {
    const donor = await signUpDonor();
    const { id } = await createRequest(await signUp('hospital'));
    expect((await donor.post(`/requests/${id}/respond`)).status).toBe(200);

    // Donating today makes them ineligible for the next 90 days.
    const updated = await donor.put('/donors/me').send(profileBody({ lastDonationDate: daysAgo(0) }));
    expect(updated.body.eligibility.eligible).toBe(false);

    const view = await donor.get(`/requests/${id}`);
    expect(view.status).toBe(200);
    expect(view.body.request.hasResponded).toBe(true);
    expect((await donor.post(`/requests/${id}/respond`)).status).toBe(409);
  });

  test('a donor sees exactly the donor fields, never other responders or hospital-only fields', async () => {
    const first = await signUpDonor();
    const second = await signUpDonor();
    const { id } = await createRequest(await signUp('hospital'));

    const responded = await first.post(`/requests/${id}/respond`);
    const view = await second.get(`/requests/${id}`);
    const listed = await second.get('/donors/me/requests');

    expect(Object.keys(responded.body.request).sort()).toEqual(DONOR_VIEW_KEYS);
    expect(view.status).toBe(200);
    expect(Object.keys(view.body.request).sort()).toEqual(DONOR_VIEW_KEYS);
    expect(view.body.request.hasResponded).toBe(false);
    expect(Object.keys(listed.body.requests[0]).sort()).toEqual(DONOR_VIEW_KEYS);
  });

  test('the hospital sees the phone number of responders only, in every response', async () => {
    const hospital = await signUp('hospital');
    const responder = await signUpDonor({ phone: PHONE });
    const silent = await signUpDonor({ phone: OTHER_PHONE });
    const { id } = await createRequest(hospital);
    await responder.post(`/requests/${id}/respond`);

    const detail = await hospital.get(`/requests/${id}`);
    const matches = await hospital.get(`/requests/${id}/matches`);
    const mine = await hospital.get('/requests/mine');
    const closed = await hospital.patch(`/requests/${id}/status`).send({ status: 'fulfilled' });

    expect(detail.body.request.responders).toEqual([
      expect.objectContaining({ id: responder.id, phone: PHONE }),
    ]);
    expect(matches.body.matches.map((match) => match.id)).toEqual([responder.id, silent.id]);
    expect(matches.body.matches.every((match) => !('phone' in match))).toBe(true);
    expect(closed.body.request.responders).toEqual(detail.body.request.responders);
    for (const res of [detail, matches, mine, closed]) {
      expect(JSON.stringify(res.body)).not.toContain(OTHER_PHONE);
    }
    expect(JSON.stringify(mine.body)).not.toContain(PHONE);
  });

  test('two status changes at the same moment: only one is applied', async () => {
    const hospital = await signUp('hospital');
    const { id } = await createRequest(hospital);

    const results = await Promise.all([
      hospital.patch(`/requests/${id}/status`).send({ status: 'fulfilled' }),
      hospital.patch(`/requests/${id}/status`).send({ status: 'cancelled' }),
    ]);

    expect(results.map(({ status }) => status).sort()).toEqual([200, 409]);
    const winner = results.find(({ status }) => status === 200).body.request.status;
    expect((await Request.findById(id)).status).toBe(winner);
  });

  test('an unknown request is 404 on every route that takes an id', async () => {
    const hospital = await signUp('hospital');
    const donor = await signUpDonor();
    const id = new mongoose.Types.ObjectId();

    expect((await hospital.get(`/requests/${id}/matches`)).status).toBe(404);
    expect((await hospital.patch(`/requests/${id}/status`).send({ status: 'fulfilled' })).status).toBe(404);
    expect((await donor.post(`/requests/${id}/respond`)).status).toBe(404);
  });

  test('every request route needs a login', async () => {
    const id = new mongoose.Types.ObjectId();
    const calls = [
      request(app).post('/api/requests/parse').send({ rawText: 'need blood' }),
      request(app).post('/api/requests').send(requestBody()),
      request(app).get('/api/requests/mine'),
      request(app).get(`/api/requests/${id}`),
      request(app).get(`/api/requests/${id}/matches`),
      request(app).post(`/api/requests/${id}/respond`),
      request(app).patch(`/api/requests/${id}/status`).send({ status: 'fulfilled' }),
    ];

    for (const res of await Promise.all(calls)) {
      expect(res.status).toBe(401);
    }
  });

  test('a hand-filled request without text, deadline or AI flag, with units as text, is accepted', async () => {
    const hospital = await signUp('hospital');

    const res = await hospital
      .post('/requests')
      .send({ bloodGroup: 'A+', units: '2', area: 'Kothrud', urgency: 'medium', neededBy: null });

    expect(res.status).toBe(201);
    expect(res.body.request).toMatchObject({ units: 2, rawText: '', parsedByAI: false, neededBy: null });
  });

  test('a donor whose account was deleted is left out of matches and responders without errors', async () => {
    const hospital = await signUp('hospital');
    const kept = await signUpDonor();
    const deleted = await signUpDonor();
    const { id } = await createRequest(hospital);
    await kept.post(`/requests/${id}/respond`);
    await deleted.post(`/requests/${id}/respond`);
    await User.deleteOne({ _id: deleted.id });

    const matches = await hospital.get(`/requests/${id}/matches`);
    const detail = await hospital.get(`/requests/${id}`);

    expect(matches.status).toBe(200);
    expect(matches.body.matches.map((match) => match.id)).toEqual([kept.id]);
    expect(detail.status).toBe(200);
    expect(detail.body.request.responders.map((responder) => responder.id)).toEqual([kept.id]);
    expect(detail.body.request.responderCount).toBe(1);
  });
});
