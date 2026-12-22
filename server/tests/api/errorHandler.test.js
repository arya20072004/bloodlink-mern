const express = require('express');
const mongoose = require('mongoose');
const request = require('supertest');
const { errorHandler } = require('../../src/middleware/errorHandler');
const validate = require('../../src/middleware/validate');
const { idRule } = require('../../src/utils/rules');
const { DonorProfile, User } = require('../../src/models');
const { useTestDb } = require('../setup/testDb');

useTestDb();

// Sends whatever the given function throws through the real error handler.
async function responseTo(run) {
  const app = express();
  app.get('/', async () => {
    await run();
  });
  app.use(errorHandler);
  return request(app).get('/');
}

const user = { name: 'Asha', email: 'asha@example.com', passwordHash: 'x', role: 'donor' };

describe('error handler', () => {
  test('a Mongoose validation error becomes 400 with one detail per field', async () => {
    const res = await responseTo(() => DonorProfile.create({ user: 'bad', phone: '123' }));

    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual(
      expect.arrayContaining([
        { field: 'phone', message: 'Phone must be a 10-digit number' },
        { field: 'user', message: 'Invalid value' },
      ])
    );
  });

  test('a cast error becomes 400', async () => {
    const res = await responseTo(() => User.findById('not-an-id'));

    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([{ field: '_id', message: 'Invalid value' }]);
  });

  test('a duplicate key becomes 409', async () => {
    await User.create(user);

    expect((await responseTo(() => User.create(user))).status).toBe(409);
  });

  test('an unexpected error becomes 500, is logged and hides its message', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    const res = await responseTo(() => {
      throw new Error('secret connection details');
    });

    expect(res.status).toBe(500);
    expect(res.body.error.details).toEqual([]);
    expect(JSON.stringify(res.body)).not.toContain('secret');
    expect(log).toHaveBeenCalledTimes(1);
    log.mockRestore();
  });
});

describe('database unreachable', () => {
  const UNREACHABLE = {
    message: "Can't reach the database right now. Please try again in a moment.",
    details: [],
  };
  let log;

  beforeEach(() => {
    log = jest.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => log.mockRestore());

  test('a query that times out waiting for a connection becomes 503', async () => {
    // A connection that never opens, like the server after Atlas stops accepting it.
    const offline = mongoose.createConnection();
    const Thing = offline.model('Thing', new mongoose.Schema({ name: String }, { bufferTimeoutMS: 50 }));
    try {
      const res = await responseTo(() => Thing.findOne({ name: 'x' }));

      expect(res.status).toBe(503);
      expect(res.body.error).toEqual(UNREACHABLE);
      expect(log.mock.calls[0][0]).toMatch(/^Database unreachable: MongooseError: .*buffering timed out/);
    } finally {
      await offline.close();
    }
  });

  test('a server that cannot be reached becomes 503', async () => {
    const res = await responseTo(() =>
      mongoose.createConnection('mongodb://127.0.0.1:1/none', { serverSelectionTimeoutMS: 200 }).asPromise()
    );

    expect(res.status).toBe(503);
    expect(res.body.error).toEqual(UNREACHABLE);
    expect(log.mock.calls[0][0]).toMatch(/^Database unreachable: MongooseServerSelectionError/);
  });

  test('other Mongoose errors are not mistaken for it', async () => {
    const res = await responseTo(() => {
      throw new mongoose.Error('something else went wrong');
    });

    expect(res.status).toBe(500);
  });
});

describe('id validation', () => {
  const app = express();
  app.get('/:id', validate([idRule()]), (req, res) => res.json({ ok: true }));
  app.use(errorHandler);

  test('accepts a valid id and rejects others with 400', async () => {
    const valid = await request(app).get(`/${new mongoose.Types.ObjectId()}`);
    const invalid = await request(app).get('/123');
    const malformed = await request(app).get('/%E0%A4%A');

    expect(valid.status).toBe(200);
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.details).toEqual([{ field: 'id', message: 'Invalid id' }]);
    expect(malformed.status).toBe(400);
  });
});
