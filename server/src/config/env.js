const path = require('path');
const dotenv = require('dotenv');

// Tests set their own values, so they can never reach the real database or AI key.
if (process.env.NODE_ENV !== 'test') {
  dotenv.config({ path: path.join(__dirname, '../../.env') });
}

const REQUIRED = ['MONGODB_URI', 'JWT_SECRET'];

const env = {
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  aiTimeoutMs: Number(process.env.AI_TIMEOUT_MS) || 8000,
};

function assertRequiredEnv() {
  const missing = REQUIRED.filter((name) => !process.env[name]);
  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}. ` +
        'Copy server/.env.example to server/.env and fill them in.'
    );
  }
}

module.exports = { env, assertRequiredEnv };
