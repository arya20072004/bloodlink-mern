const express = require('express');
const helmet = require('helmet');
const { notFound, errorHandler } = require('./middleware/errorHandler');

// Builds the app without listening, so tests can import it directly.
const app = express();

app.use(helmet());
app.use(express.json({ limit: '20kb' }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use(notFound);
app.use(errorHandler);

module.exports = app;
