const crypto = require('crypto');
const Order = require('../models/Order');
const HttpError = require('../utils/HttpError');
const orderService = require('../services/order.service');
const { accentInsensitive } = require('../utils/search');

function safeEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

/**
 * GET /api/orders/:id — readable by its owner, an admin, or a guest holding the order's access
 * token (given at checkout). Answers 404 otherwise so order ids can't be probed.
 */
async function getOrder(req, res) {
  const order = await Order.findById(req.params.id).select('+accessToken');
  if (!order) throw HttpError.notFound('Commande introuvable.');

  const isOwner = req.auth?.userId && order.user && String(order.user) === req.auth.userId;
  const isAdmin = req.auth?.role === 'admin';
  const hasToken = safeEqual(req.validatedQuery?.token, order.accessToken);
  if (!isOwner && !isAdmin && !hasToken) throw HttpError.notFound('Commande introuvable.');

  const synced = await orderService.syncWithStripe(order);
  res.json(orderService.presentOrder(synced));
}

/** GET /api/orders — the logged-in customer's orders (abandoned checkouts are hidden). */
async function myOrders(req, res) {
  const orders = await Order.find({ user: req.auth.userId, status: { $nin: ['pending', 'cancelled'] } })
    .sort({ createdAt: -1 })
    .limit(50);
  res.json(orders.map(orderService.presentOrder));
}

/** GET /api/admin/orders?status=&q= — back-office list; q matches the number, e-mail or customer name. */
async function adminList(req, res) {
  const { status, q } = req.validatedQuery || {};
  const filter = status ? { status } : { status: { $ne: 'cancelled' } };
  if (q) {
    const re = new RegExp(accentInsensitive(q), 'i');
    filter.$or = [{ number: re }, { email: re }, { 'shippingAddress.lastName': re }, { 'shippingAddress.firstName': re }];
  }
  const orders = await Order.find(filter).sort({ createdAt: -1 }).limit(100);
  res.json(orders.map((o) => ({ ...orderService.presentOrder(o), fulfillmentIssues: o.fulfillmentIssues })));
}

const REVENUE_STATUSES = ['paid', 'shipped', 'delivered'];

/** GET /api/admin/stats — counts per status and paid revenue, for the back-office header. */
async function adminStats(_req, res) {
  const rows = await Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 }, total: { $sum: '$total' } } }]);
  const counts = Object.fromEntries(rows.map((r) => [r._id, r.count]));
  const paid = rows.filter((r) => REVENUE_STATUSES.includes(r._id));
  const paidCount = paid.reduce((a, r) => a + r.count, 0);
  const revenue = paid.reduce((a, r) => a + r.total, 0);
  res.json({ counts, revenue, paidCount, averageBasket: paidCount ? Math.round(revenue / paidCount) : 0 });
}

const ADMIN_TRANSITIONS = { paid: ['shipped', 'cancelled'], shipped: ['delivered'], pending: ['cancelled'], failed: ['cancelled'] };

/** PATCH /api/admin/orders/:id/status — { status: 'shipped' | 'delivered' | 'cancelled' } */
async function adminUpdateStatus(req, res) {
  const order = await Order.findById(req.params.id);
  if (!order) throw HttpError.notFound('Commande introuvable.');
  const next = req.body?.status;
  if (!(ADMIN_TRANSITIONS[order.status] || []).includes(next)) {
    throw HttpError.badRequest(`Transition impossible : ${order.status} → ${next}.`);
  }
  order.status = next;
  await order.save();
  res.json(orderService.presentOrder(order));
}

module.exports = { getOrder, myOrders, adminList, adminStats, adminUpdateStatus };
