const stripeService = require('../services/stripe.service');
const orderService = require('../services/order.service');
const env = require('../config/env');

/**
 * POST /api/webhooks/stripe — receives the raw body (see app.js) so the signature can be verified.
 * Always answers 2xx once the event is authenticated, so Stripe doesn't retry handled events.
 */
async function stripeWebhook(req, res) {
  let event;
  try {
    event = stripeService.constructWebhookEvent(req.body, req.get('stripe-signature'));
  } catch (err) {
    if (err.status === 503) return res.status(503).json({ error: { message: err.message } });
    return res.status(400).json({ error: { message: `Signature du webhook invalide : ${err.message}` } });
  }

  const pi = event.data?.object;
  const orderId = pi?.metadata?.orderId;

  try {
    switch (event.type) {
      case 'payment_intent.succeeded':
        if (orderId) await orderService.fulfillPaidOrder(orderId, pi);
        break;
      case 'payment_intent.payment_failed':
        if (orderId) await orderService.markFailed(orderId, pi.last_payment_error?.message);
        break;
      case 'payment_intent.canceled':
        if (orderId) await orderService.markCancelled(orderId);
        break;
      default:
        break;
    }
  } catch (err) {
    if (!env.isTest) console.error('[webhook]', event.type, err);
    // 500 lets Stripe retry later; fulfilment is idempotent so retries are safe.
    return res.status(500).json({ error: { message: 'Traitement du webhook échoué.' } });
  }

  return res.json({ received: true });
}

module.exports = { stripeWebhook };
