const { MongoMemoryServer } = require('mongodb-memory-server');

module.exports = async () => {
  const mongo = await MongoMemoryServer.create();
  globalThis.__MONGO__ = mongo;
  // Test files run in this process or its children, so they inherit this value.
  process.env.TEST_MONGODB_URI = mongo.getUri('bloodlink-test');
};
