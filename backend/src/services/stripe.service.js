const Stripe = require('stripe');
const env = require('../config/env');
const HttpError = require('../utils/HttpError');

let client = null;

/** Lazily-created Stripe client. Throws a 503 with a clear message when keys are missing. */
function getStripe() {
  if (!env.stripeEnabled) {
    throw HttpError.unavailable(
      "Le paiement en ligne n'est pas configuré sur ce serveur (STRIPE_SECRET_KEY manquante).",
      { code: 'STRIPE_NOT_CONFIGURED' }
    );
  }
  if (!client) {
    client = new Stripe(env.STRIPE_SECRET_KEY, { maxNetworkRetries: 2, appInfo: { name: 'QART' } });
  }
  return client;
}

function constructWebhookEvent(rawBody, signature) {
  if (!env.STRIPE_WEBHOOK_SECRET) {
    throw HttpError.unavailable('STRIPE_WEBHOOK_SECRET manquant.', { code: 'WEBHOOK_NOT_CONFIGURED' });
  }
  return getStripe().webhooks.constructEvent(rawBody, signature, env.STRIPE_WEBHOOK_SECRET);
}

module.exports = { getStripe, constructWebhookEvent, isEnabled: () => env.stripeEnabled };
