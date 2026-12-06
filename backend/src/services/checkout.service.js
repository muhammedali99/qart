const Order = require('../models/Order');
const Product = require('../models/Product');
const env = require('../config/env');
const store = require('../config/store');
const HttpError = require('../utils/HttpError');
const { vatIncluded, toStripeAmount } = require('../utils/money');
const cartService = require('./cart.service');
const shipping = require('./shipping.service');
const stripeService = require('./stripe.service');

/**
 * Re-reads every cart line from the database and builds the order snapshot.
 * Throws 409 with a French message when stock is no longer sufficient.
 */
async function buildOrderLines(cart) {
  if (!cart || cart.items.length === 0) throw HttpError.badRequest('Votre panier est vide.', { code: 'EMPTY_CART' });

  const ids = cart.items.map((i) => i.product);
  const products = new Map((await Product.find({ _id: { $in: ids } }).lean()).map((p) => [String(p._id), p]));

  return cart.items.map((item) => {
    const product = products.get(String(item.product));
    const variant = product?.variants.find((v) => v.sku === item.variantSku);
    if (!product || !variant || product.isActive === false) {
      throw HttpError.conflict("Un article de votre panier n'est plus disponible. Retirez-le pour continuer.", {
        code: 'UNAVAILABLE',
        details: { variantSku: item.variantSku },
      });
    }
    if (variant.stock < item.quantity) {
      throw HttpError.conflict(`Stock insuffisant pour ${cartService.lineLabel(product.name, variant.label)}`, {
        code: 'INSUFFICIENT_STOCK',
        details: { variantSku: variant.sku, available: variant.stock },
      });
    }
    return {
      product: product._id,
      variantSku: variant.sku,
      slug: product.slug,
      name: product.name,
      variantLabel: variant.label,
      image: variant.image || product.image,
      unitPrice: variant.price,
      quantity: item.quantity,
      lineTotal: variant.price * item.quantity,
    };
  });
}

/**
 * POST /api/checkout/payment-intent
 * Creates (or refreshes) the pending order for the cart and its Stripe PaymentIntent.
 */
async function createPaymentIntent(owner, { email, shippingAddress, shippingMethod }) {
  const stripe = stripeService.getStripe();
  const cart = await cartService.findCart(owner);
  const items = await buildOrderLines(cart);

  const subtotal = items.reduce((acc, l) => acc + l.lineTotal, 0);
  const method = shipping.quote(shippingMethod, { governorate: shippingAddress.governorate, subtotal });
  const total = subtotal + method.price;
  const charge = toStripeAmount(total, env.STRIPE_CURRENCY, env.TND_TO_EUR_RATE);

  const orderFields = {
    user: owner.userId || null,
    email,
    items,
    shippingAddress,
    shippingMethod: method,
    subtotal,
    shippingTotal: method.price,
    total,
    vatIncluded: vatIncluded(total, store.vatRate),
    currency: 'TND',
    charge,
    cartRef: cart._id,
  };

  const piParams = {
    amount: charge.amount,
    currency: charge.currency,
    receipt_email: email,
    description: `Commande QART`,
  };

  // Reuse the pending order of this cart so that going back and forth doesn't pile up orders.
  if (cart.pendingOrder) {
    const existing = await Order.findOne({ _id: cart.pendingOrder, status: { $in: ['pending', 'failed'] } }).select('+accessToken');
    if (existing?.stripePaymentIntentId) {
      try {
        const pi = await stripe.paymentIntents.update(existing.stripePaymentIntentId, {
          ...piParams,
          description: `Commande QART ${existing.number}`,
          metadata: { orderId: String(existing._id), orderNumber: existing.number },
        });
        if (pi.status !== 'succeeded' && pi.status !== 'canceled') {
          existing.set({ ...orderFields, status: 'pending', failureReason: null });
          await existing.save();
          return result(existing, pi);
        }
      } catch {
        // PaymentIntent can no longer be updated (already confirmed, canceled…): create a fresh one.
      }
    }
  }

  const order = await Order.create({ ...orderFields, status: 'pending' });
  let pi;
  try {
    pi = await stripe.paymentIntents.create(
      {
        ...piParams,
        description: `Commande QART ${order.number}`,
        automatic_payment_methods: { enabled: true },
        metadata: { orderId: String(order._id), orderNumber: order.number },
      },
      { idempotencyKey: `order-${order._id}` }
    );
  } catch (err) {
    // Logged so the real Stripe cause (bad key, unsupported currency…) shows up in the host's logs.
    console.error(`[stripe] PaymentIntent refusé pour ${order.number}: ${err.type || 'Error'} ${err.code || ''} ${err.message}`);
    await Order.updateOne({ _id: order._id }, { $set: { status: 'cancelled', failureReason: err.message } });
    throw new HttpError(502, 'Le service de paiement est momentanément indisponible. Réessayez dans un instant.', {
      code: 'STRIPE_ERROR',
    });
  }

  order.stripePaymentIntentId = pi.id;
  await order.save();
  cart.pendingOrder = order._id;
  await cart.save();

  const withToken = await Order.findById(order._id).select('+accessToken');
  return result(withToken, pi);
}

function result(order, pi) {
  return {
    clientSecret: pi.client_secret,
    orderId: String(order._id),
    orderNumber: order.number,
    accessToken: order.accessToken,
    subtotal: order.subtotal,
    shippingTotal: order.shippingTotal,
    total: order.total,
    vatIncluded: order.vatIncluded,
    charge: order.charge,
  };
}

module.exports = { createPaymentIntent, buildOrderLines };
