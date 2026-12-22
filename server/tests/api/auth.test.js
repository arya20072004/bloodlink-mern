const bcrypt = require('bcrypt');
const express = require('express');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const app = require('../../src/app');
const auth = require('../../src/middleware/auth');
const requireRole = require('../../src/middleware/requireRole');
const { errorHandler } = require('../../src/middleware/errorHandler');
const { User } = require('../../src/models');
const { useTestDb } = require('../setup/testDb');

useTestDb();

const hospital = {
  name: 'City Hospital',
  email: 'desk@cityhospital.example',
  password: 'correct-horse',
  role: 'hospital',
};

const register = (overrides = {}) =>
  request(app)
    .post('/api/auth/register')
    .send({ ...hospital, ...overrides });

const login = (body) => request(app).post('/api/auth/login').send(body);

const me = (token) => request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);

describe('register, login and me', () => {
  test('a new user can register, log in and fetch their account', async () => {
    const registered = await register();
    const loggedIn = await login({ email: hospital.email, password: hospital.password });
    const account = await me(loggedIn.body.token);

    expect(registered.status).toBe(201);
    expect(loggedIn.status).toBe(200);
    expect(account.status).toBe(200);
    expect(account.body.user).toEqual({
      id: registered.body.user.id,
      name: hospital.name,
      email: hospital.email,
      role: 'hospital',
    });
    expect((await me(registered.body.token)).status).toBe(200);
  });

  test('stores a bcrypt hash and never returns it', async () => {
    const res = await register();
    const saved = await User.findOne({ email: hospital.email }).select('+passwordHash');

    expect(saved.passwordHash).toMatch(/^\$2b\$10\$/);
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
  });

  test('treats emails as the same regardless of case', async () => {
    await register();

    const duplicate = await register({ email: 'DESK@CityHospital.example' });
    const loggedIn = await login({
      email: ' Desk@CityHospital.example ',
      password: hospital.password,
    });

    expect(duplicate.status).toBe(409);
    expect(loggedIn.status).toBe(200);
  });

  test('gives the same answer for an unknown email and a wrong password', async () => {
    await register();

    const wrongPassword = await login({ email: hospital.email, password: 'wrong-password' });
    const unknownEmail = await login({ email: 'nobody@example.com', password: 'wrong-password' });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body).toEqual(wrongPassword.body);
  });

  test('still checks a password for an unknown email, so timing does not reveal accounts', async () => {
    const compare = jest.spyOn(bcrypt, 'compare');
    try {
      const res = await login({ email: 'nobody@example.com', password: hospital.password });

      expect(res.status).toBe(401);
      expect(compare).toHaveBeenCalledTimes(1);
    } finally {
      compare.mockRestore();
    }
  });
});

describe('validation', () => {
  test.each([
    ['name', '   '],
    ['email', 'not-an-email'],
    ['password', 'short'],
    ['password', 'a'.repeat(73)],
    ['role', 'admin'],
  ])('register rejects %s "%s"', async (field, value) => {
    const res = await register({ [field]: value });

    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([{ field, message: expect.any(String) }]);
  });

  test('register without a body lists every missing field', async () => {
    const res = await request(app).post('/api/auth/register');

    expect(res.status).toBe(400);
    expect(res.body.error.details.map(({ field }) => field)).toEqual([
      'name',
      'email',
      'password',
      'role',
    ]);
  });

  test('login rejects a query object in place of a string', async () => {
    await register();

    const res = await login({ email: { $gt: '' }, password: hospital.password });

    expect(res.status).toBe(400);
  });
});

describe('token check', () => {
  test('rejects a missing or malformed token', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    expect((await me('not-a-token')).status).toBe(401);
  });

  test('rejects an expired token and one signed with another secret', async () => {
    const { user } = (await register()).body;
    const expired = jwt.sign({}, process.env.JWT_SECRET, { subject: user.id, expiresIn: -1 });
    const forged = jwt.sign({}, 'some-other-secret', { subject: user.id });

    expect((await me(expired)).status).toBe(401);
    expect((await me(forged)).status).toBe(401);
  });

  test('rejects the token of a deleted account', async () => {
    const { token, user } = (await register()).body;
    await User.deleteOne({ _id: user.id });

    expect((await me(token)).status).toBe(401);
  });
});

describe('requireRole', () => {
  // A small app, because no role-restricted route exists until the donor and request APIs.
  const guarded = express();
  guarded.get('/hospital-only', auth, requireRole('hospital'), (req, res) => res.json({ ok: true }));
  guarded.use(errorHandler);

  const visit = (token) =>
    request(guarded).get('/hospital-only').set('Authorization', `Bearer ${token}`);

  test('allows the right role and refuses the other with 403', async () => {
    const asHospital = await register();
    const asDonor = await register({ email: 'donor@example.com', role: 'donor' });

    expect((await visit(asHospital.body.token)).status).toBe(200);
    expect((await visit(asDonor.body.token)).status).toBe(403);
  });
});
