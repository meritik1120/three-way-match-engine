function authMiddleware(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, headerToken] = header.split(' ');

  // Plain <iframe>/<img> previews can't set an Authorization header, so we
  // also accept the token as a `token` query param on GET requests
  // (used only by the /documents/:id/file preview endpoint on the frontend).
  const queryToken = req.method === 'GET' ? req.query.token : null;
  const token = scheme === 'Bearer' ? headerToken : queryToken;

  if (!token) {
    return res.status(401).json({ error: 'Missing or malformed Authorization header' });
  }

  const expected = process.env.AUTH_TOKEN || 'devtoken123';
  if (token !== expected) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }

  next();
}

module.exports = authMiddleware;
