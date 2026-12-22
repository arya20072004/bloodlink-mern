const path = require('path');
const dotenv = require('dotenv');

// Tests set their own values, so they can never reach the real database or AI key.
if (process.env.NODE_ENV !== 'test') {
  dotenv.config({ path: path.join(__dirname, '../../.env') });
}

const REQUIRED = ['MONGODB_URI', 'JWT_SECRET'];

// Anyone who guesses the secret can sign their own tokens, so a short one is refused.
const MIN_JWT_SECRET_LENGTH = 32;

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
  if (process.env.JWT_SECRET.length < MIN_JWT_SECRET_LENGTH) {
    throw new Error(
      `JWT_SECRET must be at least ${MIN_JWT_SECRET_LENGTH} characters long. ` +
        'Generate one with: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"'
    );
  }
}

module.exports = { env, assertRequiredEnv, MIN_JWT_SECRET_LENGTH };
