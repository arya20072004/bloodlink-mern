// Runs before each test file, ahead of any application code.
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = process.env.TEST_MONGODB_URI;
process.env.JWT_SECRET = 'test-only-secret-not-used-anywhere-else';
process.env.GEMINI_API_KEY = '';
