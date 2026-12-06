const { formatTND, vatIncluded, toStripeAmount } = require('../src/utils/money');
const { accentInsensitive, tokenize } = require('../src/utils/search');
const shipping = require('../src/services/shipping.service');
const { presentSummary, discountPercent } = require('../src/services/product.presenter');
const products = require('../seed-data/products.json');

describe('money utils', () => {
  test('formatTND uses the French 3-decimals format', () => {
    expect(formatTND(2899000)).toBe(`2${String.fromCharCode(0xa0)}899,000 DT`);
    expect(formatTND(8000)).toBe('8,000 DT');
    expect(formatTND(0)).toBe('0,000 DT');
  });

  test('vatIncluded extracts 19 % VAT from a TTC amount with integer maths', () => {
    expect(vatIncluded(119000)).toBe(19000);
    expect(vatIncluded(2899000)).toBe(2899000 - Math.round(2899000 / 1.19));
    expect(Number.isInteger(vatIncluded(123456))).toBe(true);
  });

  test('toStripeAmount keeps millimes for TND and rounds the last digit to 0', () => {
    expect(toStripeAmount(2907000, 'tnd')).toEqual({ amount: 2907000, currency: 'tnd' });
    expect(toStripeAmount(1234567, 'TND')).toEqual({ amount: 1234570, currency: 'tnd' });
  });

  test('toStripeAmount converts to EUR cents in fallback mode', () => {
    expect(toStripeAmount(100000, 'eur', 0.3)).toEqual({ amount: 3000, currency: 'eur' });
  });

  test('toStripeAmount rejects unknown currencies', () => {
    expect(() => toStripeAmount(1000, 'usd', 1)).toThrow(/non supportée/);
  });
});

describe('search utils', () => {
  test('accent-insensitive regex matches accented catalogue names', () => {
    expect(new RegExp(accentInsensitive('ecran'), 'i').test('Écran Salammbô V24')).toBe(true);
    expect(new RegExp(accentInsensitive('salammbo'), 'i').test('Salammbô')).toBe(true);
    expect(new RegExp(accentInsensitive('memoire'), 'i').test('Mémoire Kerkouane DDR5')).toBe(true);
  });

  test('special regex characters are escaped', () => {
    expect(() => new RegExp(accentInsensitive('7-en-1 (usb)+'))).not.toThrow();
    expect(new RegExp(accentInsensitive('a+b'), 'i').test('aab')).toBe(false);
  });

  test('tokenize splits words and caps the number of terms', () => {
    expect(tokenize('  ssd   1 To ')).toEqual(['ssd', '1', 'To']);
    expect(tokenize('a b c d e f g h')).toHaveLength(6);
    expect(tokenize(undefined)).toEqual([]);
  });
});

describe('shipping rules', () => {
  test('standard shipping costs 8 DT under 500 DT and is free from 500 DT', () => {
    expect(shipping.quote('standard', { governorate: 'Sfax', subtotal: 499000 }).price).toBe(8000);
    expect(shipping.quote('standard', { governorate: 'Sfax', subtotal: 500000 }).price).toBe(0);
  });

  test('express is only available in Grand Tunis', () => {
    expect(shipping.quote('express', { governorate: 'Ariana', subtotal: 100000 }).price).toBe(15000);
    expect(() => shipping.quote('express', { governorate: 'Sousse', subtotal: 100000 })).toThrow(/pas disponible/);
  });

  test('pickup is free everywhere', () => {
    expect(shipping.quote('pickup', { governorate: 'Tozeur', subtotal: 1000 }).price).toBe(0);
  });

  test('listMethods flags availability per governorate', () => {
    const methods = shipping.listMethods({ governorate: 'Sousse', subtotal: 10000 });
    expect(methods.find((m) => m.code === 'express').available).toBe(false);
    expect(methods.find((m) => m.code === 'standard').available).toBe(true);
  });

  test('unknown method is rejected', () => {
    expect(() => shipping.quote('drone', { governorate: 'Tunis', subtotal: 0 })).toThrow(/invalide/);
  });
});

describe('product presenter', () => {
  const bySlug = (s) => products.find((p) => p.slug === s);

  test('discountPercent', () => {
    expect(discountPercent(299000, 349000)).toBe(14);
    expect(discountPercent(100, null)).toBe(0);
    expect(discountPercent(100, 90)).toBe(0);
  });

  test('summary flags varying prices for "À partir de"', () => {
    expect(presentSummary(bySlug('elyssa-air-14')).priceVaries).toBe(true);
    expect(presentSummary(bySlug('dougga-m3')).priceVaries).toBe(false);
  });

  test('summary computes the max promo and adds the PROMO badge', () => {
    const s = presentSummary(bySlug('byrsa-velox-nvme'));
    expect(s.maxDiscountPercent).toBe(14);
    expect(s.badges).toContain('PROMO');
    expect(s.compareAtPrice).toBeNull(); // cheapest variant (500 Go) is not discounted
  });

  test('summary exposes compareAtPrice of the cheapest variant', () => {
    const s = presentSummary(bySlug('elyssa-book-15'));
    expect(s.compareAtPrice).toBe(2549000);
    expect(s.price).toBe(2299000);
  });
});
