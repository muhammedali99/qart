const checkoutService = require('../services/checkout.service');
const shipping = require('../services/shipping.service');
const cartService = require('../services/cart.service');

async function createPaymentIntent(req, res) {
  const result = await checkoutService.createPaymentIntent(req.cartOwner, req.body);
  res.status(201).json(result);
}

/** GET /api/checkout/shipping-methods?governorate=Tunis — prices computed from the live cart. */
async function shippingMethods(req, res) {
  const cart = await cartService.getCart(req.cartOwner);
  res.json(shipping.listMethods({ governorate: req.query.governorate || null, subtotal: cart.subtotal }));
}

module.exports = { createPaymentIntent, shippingMethods };
