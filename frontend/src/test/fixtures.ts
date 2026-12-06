import type { Cart, CartLine, ProductDetail, ProductSummary, StoreConfig, Variant } from '@/types';

const v = (sku: string, options: Record<string, string>, price: number, stock: number, extra: Partial<Variant> = {}): Variant => ({
  sku,
  label: Object.values(options).join(' · ') || 'Standard',
  options,
  price,
  compareAtPrice: null,
  discountPercent: 0,
  stock,
  inStock: stock > 0,
  image: `/images/${sku}.webp`,
  images: [`/images/${sku}-1.webp`, `/images/${sku}-2.webp`],
  ...extra,
});

/** Mirrors the catalogue's Dougga K75: 3 options but only 4 of the 8 combinations exist. */
export const keyboard: ProductDetail = {
  id: 'p-k75',
  slug: 'dougga-k75',
  name: 'Clavier mécanique Dougga K75',
  brand: 'Dougga',
  category: { id: 'c-acc', slug: 'accessoires', name: 'Accessoires' },
  subcategory: 'Clavier',
  shortDescription: 'Clavier 75 %',
  description: 'Compact et silencieux.',
  price: 219000,
  compareAtPrice: null,
  priceVaries: true,
  maxDiscountPercent: 0,
  image: '/images/k75.webp',
  images: ['/images/k75.webp'],
  badges: [],
  stock: 20,
  inStock: true,
  variantCount: 4,
  defaultVariantSku: 'AZ-RED-BLACK',
  warrantyMonths: 24,
  isFeatured: true,
  specs: [{ label: 'Format', value: '75 %' }],
  tags: [],
  options: [
    { name: 'Disposition', values: ['AZERTY (FR)', 'QWERTY (US)'] },
    { name: 'Switches', values: ['Rouges', 'Marrons'] },
    { name: 'Couleur', values: ['Noir', 'Pourpre'] },
  ],
  variants: [
    v('AZ-RED-BLACK', { Disposition: 'AZERTY (FR)', Switches: 'Rouges', Couleur: 'Noir' }, 219000, 8),
    v('AZ-BROWN-BLACK', { Disposition: 'AZERTY (FR)', Switches: 'Marrons', Couleur: 'Noir' }, 219000, 5),
    v('US-RED-BLACK', { Disposition: 'QWERTY (US)', Switches: 'Rouges', Couleur: 'Noir' }, 219000, 3),
    v('AZ-RED-PURPLE', { Disposition: 'AZERTY (FR)', Switches: 'Rouges', Couleur: 'Pourpre' }, 239000, 0),
  ],
};

export const summary = (over: Partial<ProductSummary> = {}): ProductSummary => ({
  id: 'p1',
  slug: 'dougga-hub-7en1',
  name: 'Hub USB-C Dougga 7-en-1',
  brand: 'Dougga',
  category: { id: 'c-acc', slug: 'accessoires', name: 'Accessoires' },
  subcategory: 'Hub & adaptateur',
  shortDescription: '',
  price: 99000,
  compareAtPrice: null,
  priceVaries: false,
  maxDiscountPercent: 0,
  image: '/images/hub.webp',
  badges: [],
  stock: 18,
  inStock: true,
  variantCount: 1,
  defaultVariantSku: 'QRT-ACC-DOUGGA-HUB-7EN-STD',
  warrantyMonths: 12,
  isFeatured: false,
  ...over,
});

export const line = (over: Partial<CartLine> = {}): CartLine => ({
  productId: 'p-m3',
  slug: 'dougga-m3',
  name: 'Souris sans fil Dougga M3',
  brand: 'Dougga',
  variantSku: 'QRT-ACC-DOUGGA-M3-NOIR',
  variantLabel: 'Noir',
  image: '/images/m3.webp',
  unitPrice: 89000,
  quantity: 2,
  lineTotal: 178000,
  stock: 25,
  maxQuantity: 5,
  issue: null,
  ...over,
});

export const cartWith = (lines: CartLine[]): Cart => {
  const subtotal = lines.reduce((a, l) => a + l.lineTotal, 0);
  return {
    id: 'cart1',
    items: lines,
    itemCount: lines.reduce((a, l) => a + l.quantity, 0),
    subtotal,
    vatIncluded: subtotal - Math.round(subtotal / 1.19),
    shippingEstimate: lines.length && subtotal < 500000 ? 8000 : 0,
    freeShippingThreshold: 500000,
    amountToFreeShipping: Math.max(0, 500000 - subtotal),
    hasIssues: lines.some((l) => l.issue),
    maxQuantityPerLine: 5,
    expiresAt: null,
  };
};

export const emptyCart = cartWith([]);

export const storeConfig: StoreConfig = {
  storeName: 'QART',
  tagline: 'Le port de la tech.',
  currency: 'TND',
  vatRate: 0.19,
  cart: { expiresAfterDays: 7, maxQuantityPerLine: 5 },
  shippingMethods: [
    { code: 'standard', label: 'Livraison standard (2 à 4 jours ouvrés)', price: 8000, freeFrom: 500000, governorates: 'all' },
    { code: 'express', label: 'Express Grand Tunis (24 h)', price: 15000, freeFrom: null, governorates: ['Tunis', 'Ariana', 'Ben Arous', 'La Manouba'] },
    { code: 'pickup', label: 'Retrait en boutique', price: 0, freeFrom: null, governorates: 'all' },
  ],
  governorates: ['Ariana', 'Sfax', 'Sousse', 'Tunis'],
  address: { postalCodePattern: '^\\d{4}$', phonePattern: '^(\\+216)?\\s?[2-9]\\d{7}$' },
  orderStatuses: [],
  stripeTestCards: [{ number: '4242 4242 4242 4242', result: 'Paiement accepté' }],
  contact: { email: '[contact@qart.tn]', phone: '[+216 XX XXX XXX]', address: '[Adresse]' },
  payment: { enabled: true, currency: 'tnd', tndToEurRate: null },
};
