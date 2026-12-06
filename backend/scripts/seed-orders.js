/**
 * Demo order history, so the customer account and the back-office have something to show
 * before Stripe keys are configured.
 *
 * Run automatically by `node scripts/seed.js` (skip with --no-orders), or alone from backend/:
 *   node scripts/seed-orders.js
 *
 * - Lines use the real catalogue (SKU, label, price read from the database), and shipping is
 *   quoted by the same service as the checkout: no invented price or rule.
 * - Every inserted order carries `demo: true`; re-running the script replaces only those orders.
 * - Stock is NOT decremented: these orders describe the past, the catalogue stock is the present.
 */
require('dotenv').config({ quiet: true });
const crypto = require('crypto');
const mongoose = require('mongoose');
const Order = require('../src/models/Order');
const shipping = require('../src/services/shipping.service');
const { vatIncluded } = require('../src/utils/money');

const DAY = 24 * 60 * 60 * 1000;

const ADDRESSES = {
  yasmine: { firstName: 'Yasmine', lastName: 'Ben Salah', line1: '12 rue de Carthage', city: 'La Marsa', governorate: 'Tunis', postalCode: '2070', phone: '+216 22123456' },
  karim: { firstName: 'Karim', lastName: 'Trabelsi', line1: '5 avenue Habib Bourguiba', city: 'Sousse', governorate: 'Sousse', postalCode: '4000', phone: '+216 98765432' },
  sami: { firstName: 'Sami', lastName: 'Jlassi', line1: '8 rue de la Corniche', city: 'Bizerte', governorate: 'Bizerte', postalCode: '7000', phone: '+216 55443322' },
  ines: { firstName: 'Inès', lastName: 'Gharbi', line1: '3 rue Ibn Khaldoun', city: 'Ariana', governorate: 'Ariana', postalCode: '2080', phone: '+216 21987654' },
};

/** status, age in days, customer, shipping method, lines [sku, qty] */
const ORDERS = [
  { status: 'delivered', daysAgo: 38, who: 'yasmine', email: 'yasmine@qart.test', method: 'standard', lines: [['QRT-PRT-ELYSSA-AIR-14-16GO512G-ARGENT', 1], ['QRT-ACC-DOUGGA-M3-NOIR', 1]] },
  { status: 'delivered', daysAgo: 21, who: 'sami', email: 'sami.jlassi@example.tn', guest: true, method: 'pickup', lines: [['QRT-CMP-UTICA-8G-STANDARD', 1]] },
  { status: 'shipped', daysAgo: 4, who: 'yasmine', email: 'yasmine@qart.test', method: 'express', lines: [['QRT-STO-BYRSA-VELOX-NV-1TO', 1], ['QRT-ACC-DOUGGA-K75-AZERTYFR-ROUGESLI-NOIR', 1]] },
  { status: 'paid', daysAgo: 2, who: 'karim', email: 'karim@qart.test', method: 'standard', lines: [['QRT-PRT-HAMILCAR-G15-16GO512G', 1]] },
  { status: 'paid', daysAgo: 1, who: 'yasmine', email: 'yasmine@qart.test', method: 'standard', lines: [['QRT-ACC-DOUGGA-HUB-7EN-STD', 1], ['QRT-ACC-DOUGGA-M3-SABLE', 2]] },
  { status: 'paid', daysAgo: 0.2, who: 'ines', email: 'ines.gharbi@example.tn', guest: true, method: 'express', lines: [['QRT-ECR-SALAMMBO-V24-STD', 1], ['QRT-ACC-DOUGGA-C1-WEBC-1080P30I', 1]] },
  { status: 'failed', daysAgo: 3, who: 'karim', email: 'karim@qart.test', method: 'standard', lines: [['QRT-ACC-DOUGGA-H7-POURPRE', 1]], failureReason: 'Votre carte a été refusée.' },
  { status: 'pending', daysAgo: 0.05, who: 'sami', email: 'sami.jlassi@example.tn', guest: true, method: 'standard', lines: [['QRT-CMP-KERKOUANE-DDR5-16GO2856', 1]] },
];

const ymd = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;

/** Replaces the demo orders. `db` is a connected native Db (mongoose.connection.db). */
async function insertDemoOrders(db) {
  const skus = ORDERS.flatMap((o) => o.lines.map(([sku]) => sku));
  const products = await db.collection('products').find({ 'variants.sku': { $in: skus } }).toArray();
  const bySku = new Map();
  for (const p of products) for (const v of p.variants) bySku.set(v.sku, { p, v });

  const emails = [...new Set(ORDERS.filter((o) => !o.guest).map((o) => o.email))];
  const users = await db.collection('users').find({ email: { $in: emails } }).toArray();
  const userId = Object.fromEntries(users.map((u) => [u.email, u._id]));

  const now = Date.now();
  const docs = ORDERS.map((spec) => {
    const items = spec.lines.map(([sku, quantity]) => {
      const hit = bySku.get(sku);
      if (!hit) throw new Error(`Unknown SKU ${sku}: run scripts/seed.js first`);
      const { p, v } = hit;
      return {
        product: p._id,
        variantSku: v.sku,
        slug: p.slug,
        name: p.name,
        variantLabel: v.label,
        image: v.image || p.image,
        unitPrice: v.price,
        quantity,
        lineTotal: v.price * quantity,
      };
    });
    const address = ADDRESSES[spec.who];
    const subtotal = items.reduce((a, i) => a + i.lineTotal, 0);
    const method = shipping.quote(spec.method, { governorate: address.governorate, subtotal });
    const total = subtotal + method.price;
    const createdAt = new Date(now - spec.daysAgo * DAY);
    const paid = ['paid', 'shipped', 'delivered'].includes(spec.status);
    const updatedAt = spec.status === 'delivered' ? new Date(createdAt.getTime() + 3 * DAY) : spec.status === 'shipped' ? new Date(createdAt.getTime() + DAY) : createdAt;

    const doc = {
      number: `QRT-${ymd(createdAt)}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      user: spec.guest ? null : userId[spec.email] ?? null,
      email: spec.email,
      items,
      shippingAddress: address,
      shippingMethod: method,
      subtotal,
      shippingTotal: method.price,
      total,
      vatIncluded: vatIncluded(total),
      currency: 'TND',
      charge: { amount: total, currency: 'tnd' },
      status: spec.status,
      paidAt: paid ? new Date(createdAt.getTime() + 60 * 1000) : undefined,
      failureReason: spec.failureReason,
      fulfillmentIssues: [],
      accessToken: crypto.randomBytes(24).toString('hex'),
      demo: true,
      createdAt,
      updatedAt,
    };
    const err = new Order(doc).validateSync();
    if (err) throw err;
    return doc;
  });

  await db.collection('orders').deleteMany({ demo: true });
  await db.collection('orders').insertMany(docs);
  console.log(`Demo orders: ${docs.length} inserted (${docs.filter((d) => d.user).length} linked to test accounts).`);
}

module.exports = { insertDemoOrders };

if (require.main === module) {
  (async () => {
    if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI missing in .env');
    await mongoose.connect(process.env.MONGODB_URI);
    await insertDemoOrders(mongoose.connection.db);
    await mongoose.disconnect();
  })().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
