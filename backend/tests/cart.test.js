const request = require('supertest');
const db = require('./helpers/db');
const { CART_ID, line } = require('./helpers/fixtures');
const { createApp } = require('../src/app');
const Cart = require('../src/models/Cart');

const app = createApp();
const api = () => ({
  get: (url) => request(app).get(url).set('X-Cart-Id', CART_ID),
  post: (url, body) => request(app).post(url).set('X-Cart-Id', CART_ID).send(body),
  patch: (url, body) => request(app).patch(url).set('X-Cart-Id', CART_ID).send(body),
  delete: (url) => request(app).delete(url).set('X-Cart-Id', CART_ID),
});

beforeAll(async () => {
  await db.connect();
  await db.seedCatalogue();
});
beforeEach(db.resetDynamic);
afterAll(db.disconnect);

describe('cart API', () => {
  test('an unknown cart is returned empty', async () => {
    const res = await api().get('/api/cart');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ items: [], itemCount: 0, subtotal: 0 });
  });

  test('requires a valid X-Cart-Id header to modify the cart', async () => {
    const { productId, variantSku } = await line('dougga-m3');
    const res = await request(app).post('/api/cart/items').send({ productId, variantSku, quantity: 1 });
    expect(res.status).toBe(400);
    const bad = await request(app).post('/api/cart/items').set('X-Cart-Id', 'bad id!').send({ productId, variantSku });
    expect(bad.status).toBe(400);
  });

  test('adds an item; prices come from the database, never from the client', async () => {
    const { productId, variantSku } = await line('dougga-m3', 'Noir');
    const res = await api().post('/api/cart/items', { productId, variantSku, quantity: 2, price: 1 });
    expect(res.status).toBe(201);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0]).toMatchObject({ unitPrice: 89000, quantity: 2, lineTotal: 178000, variantLabel: 'Noir' });
    expect(res.body.subtotal).toBe(178000);
    expect(res.body.vatIncluded).toBe(178000 - Math.round(178000 / 1.19));
    expect(res.body.shippingEstimate).toBe(8000);
    expect(res.body.amountToFreeShipping).toBe(500000 - 178000);
  });

  test('adding the same variant twice merges the line', async () => {
    const { productId, variantSku } = await line('dougga-m3', 'Noir');
    await api().post('/api/cart/items', { productId, variantSku, quantity: 1 });
    const res = await api().post('/api/cart/items', { productId, variantSku, quantity: 2 });
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].quantity).toBe(3);
  });

  test('free shipping above 500 DT', async () => {
    const { productId, variantSku } = await line('elyssa-air-14');
    const res = await api().post('/api/cart/items', { productId, variantSku, quantity: 1 });
    expect(res.body.shippingEstimate).toBe(0);
    expect(res.body.amountToFreeShipping).toBe(0);
  });

  test('409 with a French message for an out-of-stock variant', async () => {
    const { productId, variantSku } = await line('dougga-m3', 'Sable');
    const res = await api().post('/api/cart/items', { productId, variantSku, quantity: 1 });
    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe('Souris sans fil Dougga M3 · Sable est en rupture de stock.');
  });

  test('409 when asking more than the stock', async () => {
    const { productId, variantSku } = await line('byrsa-vault-hdd', '4 To'); // 1 left
    const res = await api().post('/api/cart/items', { productId, variantSku, quantity: 2 });
    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/Stock insuffisant pour Disque dur externe Byrsa Vault · 4 To/);
    expect(res.body.error.details).toEqual({ available: 1 });
  });

  test('quantity is limited to 5 per line', async () => {
    const { productId, variantSku } = await line('dougga-m3', 'Noir'); // 25 in stock
    const res = await api().post('/api/cart/items', { productId, variantSku, quantity: 6 });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/Maximum 5/);
  });

  test('404 for an unknown variant', async () => {
    const { productId } = await line('dougga-m3');
    const res = await api().post('/api/cart/items', { productId, variantSku: 'QRT-NOPE', quantity: 1 });
    expect(res.status).toBe(404);
  });

  test('updates the quantity of a line (stock checked again)', async () => {
    const { productId, variantSku } = await line('hamilcar-g17-pro'); // 2 left
    await api().post('/api/cart/items', { productId, variantSku, quantity: 1 });
    const ok = await api().patch(`/api/cart/items/${variantSku}`, { quantity: 2 });
    expect(ok.status).toBe(200);
    expect(ok.body.items[0].quantity).toBe(2);
    const ko = await api().patch(`/api/cart/items/${variantSku}`, { quantity: 3 });
    expect(ko.status).toBe(409);
  });

  test('removes a line and clears the cart', async () => {
    const a = await line('dougga-m3', 'Noir');
    const b = await line('dougga-hub-7en1');
    await api().post('/api/cart/items', { productId: a.productId, variantSku: a.variantSku, quantity: 1 });
    await api().post('/api/cart/items', { productId: b.productId, variantSku: b.variantSku, quantity: 1 });
    const removed = await api().delete(`/api/cart/items/${a.variantSku}`);
    expect(removed.body.items.map((i) => i.variantSku)).toEqual([b.variantSku]);
    const missing = await api().delete(`/api/cart/items/${a.variantSku}`);
    expect(missing.status).toBe(404);
    const cleared = await api().delete('/api/cart');
    expect(cleared.body.items).toEqual([]);
  });

  test('each change pushes the expiry 7 days ahead (TTL)', async () => {
    const { productId, variantSku } = await line('dougga-m3', 'Noir');
    await api().post('/api/cart/items', { productId, variantSku, quantity: 1 });
    const cart = await Cart.findOne({ sessionId: CART_ID });
    const days = (cart.expiresAt - Date.now()) / 86400000;
    expect(days).toBeGreaterThan(6.9);
    expect(days).toBeLessThanOrEqual(7);
  });

  test('flags a line whose stock dropped after it was added', async () => {
    const { productId, variantSku, product } = await line('hamilcar-g17-pro');
    await api().post('/api/cart/items', { productId, variantSku, quantity: 2 });
    const Product = require('../src/models/Product');
    await Product.updateOne({ _id: product._id, 'variants.sku': variantSku }, { $set: { 'variants.$.stock': 1 } });
    const res = await api().get('/api/cart');
    expect(res.body.items[0].issue).toBe('insufficient_stock');
    expect(res.body.hasIssues).toBe(true);
    await Product.updateOne({ _id: product._id, 'variants.sku': variantSku }, { $set: { 'variants.$.stock': 2 } });
  });
});
