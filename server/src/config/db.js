const mongoose = require('mongoose');

async function connectDB(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });

  // Wait for the indexes: the unique ones enforce rules such as one account per email.
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));

  return mongoose.connection;
}

async function disconnectDB() {
  await mongoose.disconnect();
}

module.exports = { connectDB, disconnectDB };
