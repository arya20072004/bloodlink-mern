const mongoose = require('mongoose');
const { User, DonorProfile, Request } = require('../../src/models');
const { findMatchingDonors } = require('../../src/services/matchingService');
const { seed, DONORS, SEED_PASSWORD } = require('../../src/seed');
const { checkPassword } = require('../../src/utils/password');
const { useTestDb } = require('../setup/testDb');

useTestDb();

const NOW = new Date('2026-12-21T12:00:00Z');

test('adds one hospital and the sample donors, all able to log in', async () => {
  const result = await seed(NOW);

  expect(result.removed).toBe(0);
  expect(await User.countDocuments({ role: 'hospital' })).toBe(1);
  expect(await DonorProfile.countDocuments()).toBe(DONORS.length);

  const hospital = await User.findOne({ email: result.hospital.email }).select('+passwordHash');
  expect(await checkPassword(SEED_PASSWORD, hospital.passwordHash)).toBe(true);
});

test('gives a mix that matching can tell apart', async () => {
  await seed(NOW);
  const request = new Request({
    hospital: new mongoose.Types.ObjectId(),
    bloodGroup: 'A+',
    units: 1,
    area: 'kothrud',
    urgency: 'high',
  });

  const names = (await findMatchingDonors(request, NOW)).map(({ user }) => user.name).sort();

  // Compatible with A+ in Kothrud and eligible today. Arjun (89 days), Meera (B+),
  // Vikram (unavailable) and Priya (Baner) are left out.
  expect(names).toEqual(['Asha Patil', 'Rahul Deshmukh', 'Sneha Joshi']);
});

test('running it again replaces only its own accounts and leaves real data alone', async () => {
  const realHospital = await User.create({ name: 'Real', email: 'real@hospital.example', passwordHash: 'x', role: 'hospital' });
  await seed(NOW);
  const firstDonor = await User.findOne({ email: /@seed\.bloodlink\.test$/, role: 'donor' });
  const realRequest = await Request.create({
    hospital: realHospital._id,
    bloodGroup: 'O-',
    units: 1,
    area: 'kothrud',
    urgency: 'high',
    responders: [{ donor: firstDonor._id }],
  });

  const second = await seed(NOW);

  expect(second.removed).toBe(DONORS.length + 1);
  expect(await User.countDocuments()).toBe(DONORS.length + 2);
  expect(await User.exists({ _id: realHospital._id })).toBeTruthy();
  // The real request stays, minus the response from the replaced sample donor.
  const kept = await Request.findById(realRequest._id);
  expect(kept).not.toBeNull();
  expect(kept.responders).toHaveLength(0);
});
