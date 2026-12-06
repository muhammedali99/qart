const HttpError = require('../utils/HttpError');

const CART_ID_PATTERN = /^[A-Za-z0-9-]{16,64}$/;

/**
 * Identifies the cart owner: the logged-in user (JWT) or an anonymous session id sent by the
 * client in the `X-Cart-Id` header (a random UUID kept in localStorage). A header is used rather
 * than a cookie so the API works cross-origin (Vercel ↔ Render) without third-party cookies.
 */
function cartIdentity({ required = true } = {}) {
  return (req, _res, next) => {
    const sessionId = req.get('x-cart-id') || null;
    if (sessionId && !CART_ID_PATTERN.test(sessionId)) {
      return next(HttpError.badRequest('Identifiant de panier invalide.'));
    }
    req.cartOwner = { userId: req.auth?.userId || null, sessionId };
    if (required && !req.cartOwner.userId && !sessionId) {
      return next(HttpError.badRequest('En-tête X-Cart-Id manquant.'));
    }
    return next();
  };
}

module.exports = cartIdentity;
