const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../../src/app');
const { useTestDb } = require('../setup/testDb');

useTestDb();

describe('server basics', () => {
  test('GET /api/health reports that the server is up', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  test('connects to the test database', () => {
    expect(mongoose.connection.readyState).toBe(mongoose.ConnectionStates.connected);
    expect(mongoose.connection.name).toBe('bloodlink-test');
  });

  test('an unknown route returns 404 in the standard error format', async () => {
    const res = await request(app).get('/api/nope');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { message: 'Route not found', details: [] } });
  });

  test('a malformed JSON body returns 400', async () => {
    const res = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{"broken":');

    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Request body is not valid JSON');
  });
});
