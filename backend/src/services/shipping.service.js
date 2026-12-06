const store = require('../config/store');
const HttpError = require('../utils/HttpError');

function isAvailableFor(method, governorate) {
  if (method.governorates === 'all') return true;
  if (!governorate) return false;
  return method.governorates.includes(governorate);
}

function priceFor(method, subtotal) {
  if (method.freeFrom != null && subtotal >= method.freeFrom) return 0;
  return method.price;
}

/** All shipping methods with their computed price and availability for a governorate/subtotal. */
function listMethods({ governorate, subtotal }) {
  return store.shippingMethods.map((m) => ({
    code: m.code,
    label: m.label,
    basePrice: m.price,
    price: priceFor(m, subtotal),
    freeFrom: m.freeFrom,
    available: isAvailableFor(m, governorate),
    governorates: m.governorates,
  }));
}

/** Server-side quote for one method. Throws a French 400 when the method can't be used. */
function quote(code, { governorate, subtotal }) {
  const method = store.shippingMethods.find((m) => m.code === code);
  if (!method) throw HttpError.badRequest('Mode de livraison invalide.');
  if (!isAvailableFor(method, governorate)) {
    throw HttpError.badRequest(`« ${method.label} » n'est pas disponible pour le gouvernorat ${governorate}.`, {
      code: 'SHIPPING_UNAVAILABLE',
    });
  }
  return { code: method.code, label: method.label, price: priceFor(method, subtotal) };
}

/** Standard shipping threshold, used for the "free shipping" progress in the cart. */
function freeShippingThreshold() {
  return store.shippingMethods.find((m) => m.code === 'standard')?.freeFrom ?? null;
}

module.exports = { listMethods, quote, freeShippingThreshold, priceFor, isAvailableFor };
