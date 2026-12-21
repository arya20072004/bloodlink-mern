const { env, assertRequiredEnv } = require('./config/env');
const { connectDB } = require('./config/db');
require('./models'); // Registered before connecting, so connectDB can build their indexes.
const app = require('./app');

async function start() {
  assertRequiredEnv();
  await connectDB(env.mongoUri);
  console.log('Connected to MongoDB');

  const server = app.listen(env.port, () => {
    console.log(`BloodLink API listening on http://localhost:${env.port}`);
  });
  server.on('error', fail);
}

function fail(err) {
  console.error(`Could not start the server: ${err.message}`);
  process.exit(1);
}

start().catch(fail);
