const jwt = require('jsonwebtoken');

function verify(req) {
  const header = req.headers.authorization;
  if (!header) return null;
  try {
    return jwt.verify(header.split(' ')[1], process.env.JWT_SECRET);
  } catch (err) {
    return null;
  }
}

function auth(req, res, next) {
  const decoded = verify(req);
  if (!decoded) return res.status(401).json({ error: 'Login zaroori hai' });
  req.userId = decoded.userId;
  req.role = decoded.role;
  next();
}

function adminOnly(req, res, next) {
  const decoded = verify(req);
  if (!decoded) return res.status(401).json({ error: 'Login zaroori hai' });
  if (decoded.role !== 'admin') {
    return res.status(403).json({ error: 'Sirf admin ye kar sakta hai' });
  }
  req.userId = decoded.userId;
  req.role = decoded.role;
  next();
}

module.exports = { auth, adminOnly };