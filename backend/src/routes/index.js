const { Router } = require('express');
const rateLimit = require('express-rate-limit');
const mongoose = require('mongoose');

const env = require('../config/env');
const store = require('../config/store');
const banners = require('../../seed-data/banners.json');
const validate = require('../middleware/validate');
const cartIdentity = require('../middleware/cartIdentity');
const { optionalAuth, requireAuth, requireAdmin } = require('../middleware/auth');
const schemas = require('../validation/schemas');

const catalog = require('../controllers/catalog.controller');
const cart = require('../controllers/cart.controller');
const checkout = require('../controllers/checkout.controller');
const orders = require('../controllers/order.controller');
const auth = require('../controllers/auth.controller');

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.isTest ? 1000 : 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { message: 'Trop de tentatives. Réessayez dans quelques minutes.' } },
});

const checkoutLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: env.isTest ? 1000 : 15,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { message: 'Trop de tentatives de paiement. Patientez une minute.' } },
});

// --- Health & configuration -------------------------------------------------
router.get('/health', (_req, res) => {
  res.json({ status: 'ok', db: mongoose.connection.readyState === 1 ? 'up' : 'down', uptime: Math.round(process.uptime()) });
});

router.get('/config', (_req, res) => {
  res.set('Cache-Control', 'public, max-age=300');
  res.json({
    ...store,
    payment: {
      enabled: env.stripeEnabled,
      currency: env.STRIPE_CURRENCY,
      tndToEurRate: env.STRIPE_CURRENCY === 'eur' ? env.TND_TO_EUR_RATE : null,
    },
  });
});

router.get('/banners', (_req, res) => {
  res.set('Cache-Control', 'public, max-age=300');
  res.json(banners);
});

// --- Catalogue ----------------------------------------------------------------
router.get('/categories', catalog.listCategories);
router.get('/products', validate(schemas.productQuery, 'query'), catalog.listProducts);
router.get('/products/featured', catalog.featuredProducts);
router.get('/products/:slug', catalog.productBySlug);
router.get('/products/:slug/related', catalog.relatedProducts);

// --- Cart (anonymous via X-Cart-Id, or linked to the logged-in user) ----------
const withCart = [optionalAuth, cartIdentity()];
router.get('/cart', optionalAuth, cartIdentity({ required: false }), cart.getCart);
router.delete('/cart', ...withCart, cart.clearCart);
router.post('/cart/items', ...withCart, validate(schemas.addItem), cart.addItem);
router.patch('/cart/items/:variantSku', ...withCart, validate(schemas.updateItem), cart.updateItem);
router.delete('/cart/items/:variantSku', ...withCart, cart.removeItem);

// --- Checkout -------------------------------------------------------------------
router.get('/checkout/shipping-methods', optionalAuth, cartIdentity({ required: false }), checkout.shippingMethods);
router.post('/checkout/payment-intent', checkoutLimiter, ...withCart, validate(schemas.paymentIntent), checkout.createPaymentIntent);

// --- Orders ---------------------------------------------------------------------
router.get('/orders', requireAuth, orders.myOrders);
router.get('/orders/:id', optionalAuth, validate(schemas.orderAccess, 'query'), orders.getOrder);

// --- Auth (bonus JWT) -------------------------------------------------------------
router.post('/auth/register', authLimiter, validate(schemas.register), auth.register);
router.post('/auth/login', authLimiter, validate(schemas.login), auth.login);
router.get('/auth/me', requireAuth, auth.me);
router.patch('/auth/me', requireAuth, validate(schemas.updateProfile), auth.updateMe);

// --- Back-office (bonus) ------------------------------------------------------------
router.get('/admin/stats', requireAdmin, orders.adminStats);
router.get('/admin/orders', requireAdmin, validate(schemas.adminOrderQuery, 'query'), orders.adminList);
router.patch('/admin/orders/:id/status', requireAdmin, orders.adminUpdateStatus);

module.exports = router;
