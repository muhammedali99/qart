const jwt = require('jsonwebtoken');
const env = require('../config/env');
const HttpError = require('../utils/HttpError');

function signToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN });
}

function readToken(req) {
  const header = req.get('authorization') || '';
  const [scheme, token] = header.split(' ');
  return scheme === 'Bearer' && token ? token : null;
}

/** Attaches req.auth = { userId, role } when a valid token is present; never rejects. */
function optionalAuth(req, _res, next) {
  const token = readToken(req);
  if (token) {
    try {
      const payload = jwt.verify(token, env.JWT_SECRET);
      req.auth = { userId: payload.sub, role: payload.role };
    } catch {
      req.auth = null;
    }
  }
  next();
}

function requireAuth(req, _res, next) {
  const token = readToken(req);
  if (!token) return next(HttpError.unauthorized());
  try {
    const payload = jwt.verify(token, env.JWT_SECRET);
    req.auth = { userId: payload.sub, role: payload.role };
    return next();
  } catch {
    return next(HttpError.unauthorized('Session expirée. Veuillez vous reconnecter.'));
  }
}

function requireAdmin(req, res, next) {
  requireAuth(req, res, (err) => {
    if (err) return next(err);
    if (req.auth.role !== 'admin') return next(HttpError.forbidden());
    return next();
  });
}

module.exports = { signToken, optionalAuth, requireAuth, requireAdmin };
