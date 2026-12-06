const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const morgan = require('morgan');

const env = require('./config/env');
const routes = require('./routes');
const { stripeWebhook } = require('./controllers/webhook.controller');
const { notFound, errorHandler } = require('./middleware/errorHandler');

/**
 * Content-Security-Policy for the storefront when the API also serves it:
 * Stripe.js (script + iframes + API), Google Fonts, product images.
 */
const CSP = {
  useDefaults: true,
  directives: {
    'script-src': ["'self'", 'https://js.stripe.com', 'https://*.js.stripe.com'],
    'frame-src': ['https://js.stripe.com', 'https://*.js.stripe.com', 'https://hooks.stripe.com'],
    'connect-src': ["'self'", 'https://api.stripe.com'],
    'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
    'font-src': ["'self'", 'https://fonts.gstatic.com', 'data:'],
    'img-src': ["'self'", 'data:', 'blob:', 'https://*.stripe.com'],
  },
};

/** @param {{ frontendDist?: string }} [options] */
function createApp({ frontendDist = env.FRONTEND_DIST } = {}) {
  const app = express();
  const serveFrontend = Boolean(frontendDist) && fs.existsSync(path.join(frontendDist, 'index.html'));

  app.disable('x-powered-by');
  app.set('trust proxy', 1); // Render / Railway sit behind a proxy (needed for rate limiting by IP).

  app.use(helmet(serveFrontend ? { contentSecurityPolicy: CSP } : {}));
  app.use(
    cors({
      origin(origin, cb) {
        // Same-origin / server-to-server requests have no Origin header.
        if (!origin || env.clientOrigins.includes(origin) || env.clientOrigins.includes('*')) return cb(null, true);
        return cb(null, false);
      },
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Cart-Id'],
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      maxAge: 600,
    })
  );
  app.use(compression());
  if (!env.isTest) app.use(morgan(env.isProd ? 'combined' : 'dev'));

  // Stripe needs the exact raw bytes to verify the signature: register BEFORE express.json().
  app.post('/api/webhooks/stripe', express.raw({ type: 'application/json' }), stripeWebhook);

  app.use(express.json({ limit: '100kb' }));

  app.use('/api', routes);

  if (serveFrontend) {
    // Hashed Vite assets never change: cache them for a year. index.html must always be revalidated.
    app.use(
      express.static(frontendDist, {
        index: false,
        setHeaders(res, file) {
          if (file.includes(`${path.sep}assets${path.sep}`)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        },
      })
    );
    // Client-side routes (/produit/…, /panier…) get the SPA shell; unknown /api/… stays a JSON 404.
    app.get(/^(?!\/api\/).*/, (req, res, next) => {
      if (path.extname(req.path)) return next(); // a missing file, not a page
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(frontendDist, 'index.html'));
    });
  } else {
    app.get('/', (_req, res) => res.json({ name: 'QART API', docs: '/api/health' }));
  }

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
