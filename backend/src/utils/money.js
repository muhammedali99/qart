/**
 * Money helpers. Every amount in QART is an integer number of millimes (1 DT = 1000 millimes).
 * Never use floats for prices.
 */

const MILLIMES_PER_DINAR = 1000;
const NBSP = String.fromCharCode(0xa0);

/** 2899000 -> "2 899,000 DT" */
function formatTND(millimes) {
  const value = (millimes / MILLIMES_PER_DINAR).toLocaleString('fr-FR', {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  });
  // fr-FR uses a narrow no-break space as thousands separator; normalise to a regular no-break space.
  return `${value.replace(/\u202f/g, NBSP)} DT`;
}

/** VAT included in a TTC amount: total - round(total / (1 + rate)). */
function vatIncluded(totalMillimes, rate = 0.19) {
  return totalMillimes - Math.round(totalMillimes / (1 + rate));
}

/**
 * Converts an order total (millimes) to the amount Stripe expects in the configured currency.
 * - tnd: millimes are the minor unit (3 decimals) and Stripe requires the last digit to be 0.
 * - eur (fallback): converted with TND_TO_EUR_RATE, in cents.
 */
function toStripeAmount(totalMillimes, currency, tndToEurRate) {
  const cur = String(currency).toLowerCase();
  if (cur === 'tnd') {
    return { amount: Math.round(totalMillimes / 10) * 10, currency: 'tnd' };
  }
  if (cur === 'eur') {
    const cents = Math.round((totalMillimes / MILLIMES_PER_DINAR) * tndToEurRate * 100);
    return { amount: cents, currency: 'eur' };
  }
  throw new Error(`Devise Stripe non supportée : ${currency}`);
}

module.exports = { MILLIMES_PER_DINAR, formatTND, vatIncluded, toStripeAmount };
