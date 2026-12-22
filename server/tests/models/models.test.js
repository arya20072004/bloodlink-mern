const mongoose = require('mongoose');
const { User, DonorProfile, Request } = require('../../src/models');
const { useTestDb } = require('../setup/testDb');

useTestDb();

const newId = () => new mongoose.Types.ObjectId();

const userData = (overrides = {}) => ({
  name: 'Asha',
  email: 'asha@example.com',
  passwordHash: 'not-a-real-hash',
  role: 'donor',
  ...overrides,
});

const profileData = (overrides = {}) => ({
  user: newId(),
  bloodGroup: 'O-',
  area: 'Kothrud',
  phone: '9876543210',
  ...overrides,
});

const requestData = (overrides = {}) => ({
  hospital: newId(),
  bloodGroup: 'O-',
  units: 2,
  area: 'Kothrud',
  urgency: 'high',
  ...overrides,
});

describe('User', () => {
  test('stores the email in lowercase and rejects a duplicate', async () => {
    const user = await User.create(userData({ email: ' Asha@Example.com ' }));

    expect(user.email).toBe('asha@example.com');
    await expect(User.create(userData())).rejects.toMatchObject({ code: 11000 });
  });

  test('keeps the password hash out of queries and JSON', async () => {
    const created = await User.create(userData());
    const found = await User.findById(created._id);
    const withHash = await User.findById(created._id).select('+passwordHash');

    expect(created.toJSON()).not.toHaveProperty('passwordHash');
    expect(found.passwordHash).toBeUndefined();
    expect(withHash.passwordHash).toBe('not-a-real-hash');
  });

  test('rejects an unknown role', async () => {
    await expect(User.create(userData({ role: 'admin' }))).rejects.toThrow(/role/);
  });
});

describe('DonorProfile', () => {
  test('applies defaults and stores the area trimmed and in lowercase', async () => {
    const profile = await DonorProfile.create(profileData({ area: '  Kothrud ' }));

    expect(profile.area).toBe('kothrud');
    expect(profile.available).toBe(true);
    expect(profile.lastDonationDate).toBeNull();
  });

  test('allows one profile per user', async () => {
    const user = newId();
    await DonorProfile.create(profileData({ user }));

    await expect(DonorProfile.create(profileData({ user }))).rejects.toMatchObject({
      code: 11000,
    });
  });

  test.each([
    ['phone', '12345'],
    ['phone', '98765432101'],
    ['bloodGroup', 'C+'],
  ])('rejects %s "%s"', async (field, value) => {
    await expect(DonorProfile.create(profileData({ [field]: value }))).rejects.toThrow(
      mongoose.Error.ValidationError
    );
  });
});

describe('Request', () => {
  test('applies defaults and stores the area in lowercase', async () => {
    const request = await Request.create(requestData());

    expect(request.area).toBe('kothrud');
    expect(request.status).toBe('open');
    expect(request.parsedByAI).toBe(false);
    expect(request.responders).toHaveLength(0);
  });

  test('records when a donor responded', async () => {
    const request = await Request.create(requestData({ responders: [{ donor: newId() }] }));

    expect(request.responders[0].respondedAt).toBeInstanceOf(Date);
  });

  test.each([
    ['units', 0],
    ['units', 1.5],
    ['bloodGroup', 'C+'],
    ['urgency', 'whenever'],
    ['status', 'lost'],
  ])('rejects %s %p', async (field, value) => {
    await expect(Request.create(requestData({ [field]: value }))).rejects.toThrow(
      mongoose.Error.ValidationError
    );
  });
});
