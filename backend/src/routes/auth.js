const express = require('express');
const router = express.Router();

// POST /auth/login
// Mock auth: validates against env-configured static credentials and
// returns a static bearer token. No real identity provider needed per spec.
router.post('/login', (req, res) => {
  const { username, password } = req.body || {};

  const expectedUser = process.env.AUTH_USERNAME || 'admin';
  const expectedPass = process.env.AUTH_PASSWORD || 'admin123';

  if (username !== expectedUser || password !== expectedPass) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  return res.json({ token: process.env.AUTH_TOKEN || 'devtoken123' });
});

module.exports = router;
