require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const authMiddleware = require('./middleware/auth');

const authRoutes = require('./routes/auth');
const documentsRoutes = require('./routes/documents');
const matchRoutes = require('./routes/match');
const summaryRoutes = require('./routes/summary');
const mastersRoutes = require('./routes/masters');

const app = express();

app.use(cors());
app.use(express.json());

// Public
app.use('/auth', authRoutes);

// Protected
app.use('/documents', authMiddleware, documentsRoutes);
app.use('/match', authMiddleware, matchRoutes);
app.use('/summary', authMiddleware, summaryRoutes);
app.use('/masters', authMiddleware, mastersRoutes);

app.get('/health', (req, res) => res.json({ ok: true }));

// Central error handler — never leak stack traces or secrets.
app.use((err, req, res, next) => {
  console.error(err);
  if (err.message && err.message.includes('Unsupported file type')) {
    return res.status(400).json({ error: err.message });
  }
  return res.status(500).json({ error: 'Internal server error' });
});

const PORT = process.env.PORT || 4000;

connectDB().then(() => {
  app.listen(PORT, () => console.log(`[server] listening on port ${PORT}`));
});

module.exports = app;
