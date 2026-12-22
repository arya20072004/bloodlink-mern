const mongoose = require('mongoose');
const { env } = require('../../src/config/env');
const { connectDB, disconnectDB } = require('../../src/config/db');

// Call once at the top of a test file that needs the database.
function useTestDb() {
  beforeAll(() => connectDB(env.mongoUri));

  // Empties the collections but keeps their indexes.
  afterEach(async () => {
    const collections = Object.values(mongoose.connection.collections);
    await Promise.all(collections.map((collection) => collection.deleteMany({})));
  });

  afterAll(() => disconnectDB());
}

module.exports = { useTestDb };
