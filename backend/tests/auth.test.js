const request = require('supertest');
const db = require('./helpers/db');
const { CART_ID, line } = require('./helpers/fixtures');
const { createApp } = require('../src/app');
const User = require('../src/models/User');
const Order = require('../src/models/Order');

const app = createApp();

beforeAll(async () => {
  await db.connect();
  await db.seedCatalogue();
});
beforeEach(db.resetDynamic);
afterAll(db.disconnect);

const newUser = { firstName: 'Karim', lastName: 'Trabelsi', email: 'Karim@QART.test', password: 'Client2026' };

describe('auth', () => {
  test('register returns a token and never the password hash', async () => {
    const res = await request(app).post('/api/auth/register').send(newUser);
    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({ email: 'karim@qart.test', role: 'customer' });
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash/);
  });

  test('register rejects a duplicate e-mail and weak passwords', async () => {
    await request(app).post('/api/auth/register').send(newUser);
    const dup = await request(app).post('/api/auth/register').send(newUser);
    expect(dup.status).toBe(409);
    const weak = await request(app).post('/api/auth/register').send({ ...newUser, email: 'x@qart.test', password: 'short' });
    expect(weak.status).toBe(400);
    expect(weak.body.error.message).toMatch(/au moins 8 caractères/);
  });

  test('login with good and bad credentials', async () => {
    await request(app).post('/api/auth/register').send(newUser);
    const ok = await request(app).post('/api/auth/login').send({ email: 'karim@qart.test', password: 'Client2026' });
    expect(ok.status).toBe(200);
    const ko = await request(app).post('/api/auth/login').send({ email: 'karim@qart.test', password: 'nope' });
    expect(ko.status).toBe(401);
    expect(ko.body.error.message).toBe('E-mail ou mot de passe incorrect.');
  });

  test('/auth/me requires a valid token', async () => {
    const { body } = await request(app).post('/api/auth/register').send(newUser);
    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${body.token}`);
    expect(me.body.user.firstName).toBe('Karim');
    const anon = await request(app).get('/api/auth/me');
    expect(anon.status).toBe(401);
    const bad = await request(app).get('/api/auth/me').set('Authorization', 'Bearer abc.def.ghi');
    expect(bad.status).toBe(401);
  });

  test('logging in merges the anonymous cart into the user cart', async () => {
    const { body } = await request(app).post('/api/auth/register').send(newUser);
    const mouse = await line('dougga-m3', 'Noir');
    await request(app).post('/api/cart/items').set('Authorization', `Bearer ${body.token}`).send({ productId: mouse.productId, variantSku: mouse.variantSku, quantity: 1 });

    await request(app).post('/api/cart/items').set('X-Cart-Id', CART_ID).send({ productId: mouse.productId, variantSku: mouse.variantSku, quantity: 2 });
    const hub = await line('dougga-hub-7en1');
    await request(app).post('/api/cart/items').set('X-Cart-Id', CART_ID).send({ productId: hub.productId, variantSku: hub.variantSku, quantity: 1 });

    const login = await request(app).post('/api/auth/login').set('X-Cart-Id', CART_ID).send({ email: 'karim@qart.test', password: 'Client2026' });
    const cart = await request(app).get('/api/cart').set('Authorization', `Bearer ${login.body.token}`);
    expect(cart.body.items).toHaveLength(2);
    expect(cart.body.items.find((i) => i.variantSku === mouse.variantSku).quantity).toBe(3);
  });

  test('/orders lists only the user orders; another user cannot open them', async () => {
    const a = await request(app).post('/api/auth/register').send(newUser);
    const b = await request(app).post('/api/auth/register').send({ ...newUser, email: 'other@qart.test' });
    const user = await User.findOne({ email: 'karim@qart.test' });
    const mouse = await line('dougga-m3', 'Noir');
    const order = await Order.create({
      user: user._id,
      email: user.email,
      items: [{ product: mouse.productId, variantSku: mouse.variantSku, name: 'Souris', unitPrice: 89000, quantity: 1, lineTotal: 89000 }],
      shippingAddress: { firstName: 'K', lastName: 'T', line1: '5 avenue', city: 'Sousse', governorate: 'Sousse', postalCode: '4000', phone: '98765432' },
      shippingMethod: { code: 'pickup', label: 'Retrait', price: 0 },
      subtotal: 89000,
      shippingTotal: 0,
      total: 89000,
      vatIncluded: 14210,
      status: 'paid',
    });

    const mine = await request(app).get('/api/orders').set('Authorization', `Bearer ${a.body.token}`);
    expect(mine.body.map((o) => o.id)).toEqual([String(order._id)]);
    const own = await request(app).get(`/api/orders/${order._id}`).set('Authorization', `Bearer ${a.body.token}`);
    expect(own.status).toBe(200);
    const other = await request(app).get(`/api/orders/${order._id}`).set('Authorization', `Bearer ${b.body.token}`);
    expect(other.status).toBe(404);
  });

  test('admin routes are restricted to admins', async () => {
    const { body } = await request(app).post('/api/auth/register').send(newUser);
    const res = await request(app).get('/api/admin/orders').set('Authorization', `Bearer ${body.token}`);
    expect(res.status).toBe(403);
  });

  test('PATCH /auth/me updates names and the default address, with French validation', async () => {
    const { body } = await request(app).post('/api/auth/register').send(newUser);
    const auth = { Authorization: `Bearer ${body.token}` };
    const address = { line1: '5 avenue Habib Bourguiba', city: 'Sousse', governorate: 'Sousse', postalCode: '4000', phone: '98 765 432' };

    const ok = await request(app).patch('/api/auth/me').set(auth).send({ firstName: 'Karim', lastName: 'Ben Ali', address });
    expect(ok.status).toBe(200);
    expect(ok.body.user).toMatchObject({ lastName: 'Ben Ali', role: 'customer', address: { city: 'Sousse', phone: '98765432' } });

    const bad = await request(app).patch('/api/auth/me').set(auth).send({ firstName: 'Karim', lastName: 'Ben Ali', address: { ...address, postalCode: '40' } });
    expect(bad.status).toBe(400);
    expect(JSON.stringify(bad.body)).toMatch(/4 chiffres/);

    // A customer cannot promote themselves: unknown fields are dropped.
    await request(app).patch('/api/auth/me').set(auth).send({ firstName: 'Karim', lastName: 'Ben Ali', role: 'admin', address: null });
    const me = await request(app).get('/api/auth/me').set(auth);
    expect(me.body.user.role).toBe('customer');
    expect(me.body.user.address).toBeNull();

    expect((await request(app).patch('/api/auth/me').send({ firstName: 'Karim', lastName: 'X' })).status).toBe(401);
  });

  test('admin: stats per status and search by number, e-mail or accent-free name', async () => {
    await User.create({ firstName: 'Admin', lastName: 'QART', email: 'admin@qart.test', role: 'admin', passwordHash: await User.hashPassword('Admin#2026') });
    const { body } = await request(app).post('/api/auth/login').send({ email: 'admin@qart.test', password: 'Admin#2026' });
    const auth = { Authorization: `Bearer ${body.token}` };
    const mouse = await line('dougga-m3', 'Noir');
    const make = (status, email, lastName, total) =>
      Order.create({
        email,
        items: [{ product: mouse.productId, variantSku: mouse.variantSku, name: 'Souris', unitPrice: total, quantity: 1, lineTotal: total }],
        shippingAddress: { firstName: 'A', lastName, line1: '5 avenue', city: 'Sousse', governorate: 'Sousse', postalCode: '4000', phone: '98765432' },
        shippingMethod: { code: 'pickup', label: 'Retrait', price: 0 },
        subtotal: total,
        shippingTotal: 0,
        total,
        vatIncluded: 0,
        status,
      });
    await make('paid', 'ines@example.tn', 'Gharbi', 100000);
    await make('delivered', 'sami@example.tn', 'Jlassi', 300000);
    const failed = await make('failed', 'sami@example.tn', 'Jlassi', 50000);

    const stats = await request(app).get('/api/admin/stats').set(auth);
    expect(stats.body).toEqual({ counts: { paid: 1, delivered: 1, failed: 1 }, revenue: 400000, paidCount: 2, averageBasket: 200000 });

    const bySami = await request(app).get('/api/admin/orders?q=SAMI@').set(auth);
    expect(bySami.body).toHaveLength(2);
    const byNumber = await request(app).get(`/api/admin/orders?q=${failed.number.slice(-6)}`).set(auth);
    expect(byNumber.body.map((o) => o.id)).toEqual([String(failed._id)]);
    const both = await request(app).get('/api/admin/orders?status=failed&q=jlassi').set(auth);
    expect(both.body).toHaveLength(1);
    expect((await request(app).get('/api/admin/orders?status=nope').set(auth)).status).toBe(400);
  });
});
