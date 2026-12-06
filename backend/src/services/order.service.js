const Order = require('../models/Order');
const Product = require('../models/Product');
const Cart = require('../models/Cart');
const store = require('../config/store');
const stripeService = require('./stripe.service');

const STATUS_LABELS = Object.fromEntries(store.orderStatuses.map((s) => [s.code, s.label]));

/**
 * Marks an order as paid and decrements stock. Idempotent: the status transition is atomic, so a
 * replayed webhook (or a webhook racing with a status sync) only decrements stock once.
 */
async function fulfillPaidOrder(orderId, paymentIntent) {
  const order = await Order.findOneAndUpdate(
    { _id: orderId, status: { $in: ['pending', 'failed'] } },
    { $set: { status: 'paid', paidAt: new Date(), failureReason: null } },
    { new: true }
  );
  if (!order) return { processed: false };

  const issues = [];
  if (paymentIntent?.amount != null && order.charge?.amount != null && paymentIntent.amount !== order.charge.amount) {
    issues.push(`Montant payé (${paymentIntent.amount}) différent du montant attendu (${order.charge.amount}).`);
  }

  for (const item of order.items) {
    // Atomic, conditional decrement: never lets a variant go below zero.
    const res = await Product.updateOne(
      { _id: item.product, variants: { $elemMatch: { sku: item.variantSku, stock: { $gte: item.quantity } } } },
      { $inc: { 'variants.$.stock': -item.quantity, stock: -item.quantity } }
    );
    if (res.modifiedCount === 0) {
      issues.push(`Stock insuffisant au moment du paiement pour ${item.name} (${item.variantSku}) × ${item.quantity}.`);
    }
  }

  if (issues.length) {
    order.fulfillmentIssues.push(...issues);
    await order.save();
  }

  if (order.cartRef) {
    await Cart.updateOne({ _id: order.cartRef, pendingOrder: order._id }, { $set: { items: [], pendingOrder: null } });
  }
  return { processed: true, order };
}

async function markFailed(orderId, reason) {
  await Order.updateOne(
    { _id: orderId, status: 'pending' },
    { $set: { status: 'failed', failureReason: reason || 'Paiement refusé.' } }
  );
}

async function markCancelled(orderId) {
  await Order.updateOne({ _id: orderId, status: { $in: ['pending', 'failed'] } }, { $set: { status: 'cancelled' } });
}

/**
 * Reconciles a pending order with Stripe (useful when the webhook is delayed or not configured
 * locally). Safe to call often: it relies on the same idempotent fulfilment.
 */
async function syncWithStripe(order) {
  if (!['pending', 'failed'].includes(order.status) || !order.stripePaymentIntentId || !stripeService.isEnabled()) {
    return order;
  }
  try {
    const pi = await stripeService.getStripe().paymentIntents.retrieve(order.stripePaymentIntentId);
    if (pi.status === 'succeeded') {
      const { order: updated } = await fulfillPaidOrder(order._id, pi);
      return updated || (await Order.findById(order._id));
    }
    if (pi.status === 'requires_payment_method' && pi.last_payment_error && order.status === 'pending') {
      await markFailed(order._id, pi.last_payment_error.message);
      return Order.findById(order._id);
    }
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') console.warn('[stripe sync]', err.message);
  }
  return order;
}

function presentOrder(order) {
  const o = order.toObject ? order.toObject() : order;
  return {
    id: String(o._id),
    number: o.number,
    email: o.email,
    status: o.status,
    statusLabel: STATUS_LABELS[o.status] || o.status,
    items: o.items.map((i) => ({
      productId: String(i.product),
      variantSku: i.variantSku,
      slug: i.slug,
      name: i.name,
      variantLabel: i.variantLabel,
      image: i.image,
      unitPrice: i.unitPrice,
      quantity: i.quantity,
      lineTotal: i.lineTotal,
    })),
    shippingAddress: o.shippingAddress,
    shippingMethod: o.shippingMethod,
    subtotal: o.subtotal,
    shippingTotal: o.shippingTotal,
    total: o.total,
    vatIncluded: o.vatIncluded,
    currency: o.currency,
    charge: o.charge,
    paidAt: o.paidAt,
    failureReason: o.status === 'failed' ? o.failureReason : undefined,
    createdAt: o.createdAt,
    updatedAt: o.updatedAt,
  };
}

module.exports = { fulfillPaidOrder, markFailed, markCancelled, syncWithStripe, presentOrder, STATUS_LABELS };
