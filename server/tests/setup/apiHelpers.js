const request = require('supertest');
const app = require('../../src/app');
const { todayInIndia, addDays } = require('../../src/utils/dates');

let count = 0;

// Registers a user through the API and returns a client that is signed in as them.
async function signUp(role, name = `Test ${role}`) {
  count += 1;
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name, email: `user${count}@example.com`, password: 'correct-horse', role });

  const withToken = (method) => (path) =>
    request(app)[method](`/api${path}`).set('Authorization', `Bearer ${res.body.token}`);

  return {
    id: res.body.user.id,
    get: withToken('get'),
    post: withToken('post'),
    put: withToken('put'),
    patch: withToken('patch'),
  };
}

const profileBody = (overrides = {}) => ({
  bloodGroup: 'O-',
  area: 'Kothrud',
  phone: '9876543210',
  ...overrides,
});

async function signUpDonor(profile = {}, name) {
  const donor = await signUp('donor', name);
  const res = await donor.put('/donors/me').send(profileBody(profile));
  if (res.status !== 200) throw new Error(`Profile not saved: ${JSON.stringify(res.body)}`);
  return donor;
}

// A calendar date the given number of days before today, like 2026-12-31.
const daysAgo = (days) => addDays(todayInIndia(), -days).toISOString().slice(0, 10);

module.exports = { signUp, signUpDonor, profileBody, daysAgo };
