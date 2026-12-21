const mongoose = require('mongoose');
const { Request } = require('../../src/models');
const { useTestDb } = require('../setup/testDb');
const { signUp, signUpDonor, daysAgo } = require('../setup/apiHelpers');

useTestDb();

const PHONE = '9123456780';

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

  // Creating the request returns the matching donor, without a phone number.
  const created = await hospital.post('/requests').send(requestBody());
  const { id } = created.body.request;
  const expectedMatch = { id: donor.id, name: 'Asha', bloodGroup: 'O-', area: 'kothrud' };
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

  // Only now does the hospital see the phone number.
  const detail = await hospital.get(`/requests/${id}`);
  expect(detail.body.request.responders).toEqual([
    { ...expectedMatch, phone: PHONE, respondedAt: expect.any(String) },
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
