const { assertRequiredEnv } = require('../../src/config/env');

describe('assertRequiredEnv', () => {
  const original = { ...process.env };

  afterEach(() => {
    process.env.MONGODB_URI = original.MONGODB_URI;
    process.env.JWT_SECRET = original.JWT_SECRET;
  });

  test('passes when the required values are set, even without a Gemini key', () => {
    process.env.GEMINI_API_KEY = '';

    expect(() => assertRequiredEnv()).not.toThrow();
  });

  test('names every missing value', () => {
    delete process.env.MONGODB_URI;
    process.env.JWT_SECRET = '';

    expect(() => assertRequiredEnv()).toThrow(/MONGODB_URI, JWT_SECRET/);
  });
});
