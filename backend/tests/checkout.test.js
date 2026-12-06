const request = require('supertest');
const Stripe = require('stripe');
const db = require('./helpers/db');
const { CART_ID, line, ADDRESS } = require('./helpers/fixtures');
const { createApp } = require('../src/app');
const stripeService = require('../src/services/stripe.service');
const Order = require('../src/models/Order');
const Product = require('../src/models/Product');
const Cart = require('../src/models/Cart');

const app = createApp();
const stripe = stripeService.getStripe();

/** Stripe is never called over the network: PaymentIntent calls are mocked. */
let piCounter = 0;
function mockStripe() {
  jest.spyOn(stripe.paymentIntents, 'create').mockImplementation(async (params) => ({
    id: `pi_test_${++piCounter}`,
    client_secret: `pi_test_${piCounter}_secret_abc`,
    status: 'requires_payment_method',
    amount: params.amount,
    currency: params.currency,
    metadata: params.metadata,
  }));
  jest.spyOn(stripe.paymentIntents, 'update').mockImplementation(async (id, params) => ({
    id,
    client_secret: `${id}_secret_abc`,
    status: 'requires_payment_method',
    amount: params.amount,
    metadata: params.metadata,
  }));
}

async function addToCart(slug, label, quantity = 1) {
  const { productId, variantSku } = await line(slug, label);
  return request(app).post('/api/cart/items').set('X-Cart-Id', CART_ID).send({ productId, variantSku, quantity });
}

function checkout(body = {}) {
  return request(app)
    .post('/api/checkout/payment-intent')
    .set('X-Cart-Id', CART_ID)
    .send({ email: 'yasmine@qart.test', shippingAddress: ADDRESS, shippingMethod: 'standard', ...body });
}

function signedWebhook(event) {
  const payload = JSON.stringify(event);
  const header = Stripe.webhooks.generateTestHeaderString({ payload, secret: process.env.STRIPE_WEBHOOK_SECRET });
  return request(app).post('/api/webhooks/stripe').set('Stripe-Signature', header).set('Content-Type', 'application/json').send(payload);
}

function piEvent(type, order, extra = {}) {
  return {
    id: `evt_${Math.random().toString(36).slice(2)}`,
    type,
    data: { object: { id: order.stripePaymentIntentId, amount: order.charge.amount, metadata: { orderId: String(order._id) }, ...extra } },
  };
}

beforeAll(async () => {
  await db.connect();
});
beforeEach(async () => {
  await db.seedCatalogue();
  await db.resetDynamic();
  jest.restoreAllMocks();
  mockStripe();
});
afterAll(db.disconnect);

describe('POST /api/checkout/payment-intent', () => {
  test('creates a pending order with server-computed totals and a TND PaymentIntent', async () => {
    await addToCart('dougga-m3', 'Noir', 2); // 2 × 89 000
    const res = await checkout();
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      clientSecret: expect.stringMatching(/_secret_/),
      subtotal: 178000,
      shippingTotal: 8000,
      total: 186000,
      charge: { amount: 186000, currency: 'tnd' },
    });
    expect(res.body.accessToken).toMatch(/^[a-f\d]{48}$/);

    const order = await Order.findById(res.body.orderId);
    expect(order.status).toBe('pending');
    expect(order.items[0]).toMatchObject({ name: 'Souris sans fil Dougga M3', variantLabel: 'Noir', unitPrice: 89000, quantity: 2, lineTotal: 178000 });
    expect(order.vatIncluded).toBe(186000 - Math.round(186000 / 1.19));

    const params = stripe.paymentIntents.create.mock.calls[0][0];
    expect(params).toMatchObject({ amount: 186000, currency: 'tnd', metadata: { orderId: String(order._id) } });
  });

  test('free standard shipping from 500 DT', async () => {
    await addToCart('elyssa-air-14');
    const res = await checkout();
    expect(res.body.shippingTotal).toBe(0);
    expect(res.body.total).toBe(2899000);
  });

  test('express is refused outside Grand Tunis', async () => {
    await addToCart('dougga-m3', 'Noir');
    const res = await checkout({ shippingMethod: 'express', shippingAddress: { ...ADDRESS, governorate: 'Sfax' } });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/pas disponible pour le gouvernorat Sfax/);
  });

  test('validates the address with French messages', async () => {
    await addToCart('dougga-m3', 'Noir');
    const res = await checkout({ shippingAddress: { ...ADDRESS, postalCode: '123', phone: '12' } });
    expect(res.status).toBe(400);
    const messages = res.body.error.details.map((d) => d.message);
    expect(messages).toContain('Le code postal doit contenir 4 chiffres.');
    expect(messages).toContain('Numéro de téléphone tunisien invalide (8 chiffres).');
  });

  test('400 when the cart is empty', async () => {
    const res = await checkout();
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Votre panier est vide.');
  });

  test('409 when stock became insufficient before paying', async () => {
    const { product, variantSku } = await line('hamilcar-g17-pro');
    await addToCart('hamilcar-g17-pro', undefined, 2);
    await Product.updateOne({ _id: product._id, 'variants.sku': variantSku }, { $set: { 'variants.$.stock': 1 } });
    const res = await checkout();
    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe('Stock insuffisant pour Hamilcar G17 Pro · 32 Go / 1 To SSD');
    expect(stripe.paymentIntents.create).not.toHaveBeenCalled();
  });

  test('reuses the pending order and updates the PaymentIntent on a second call', async () => {
    await addToCart('dougga-m3', 'Noir');
    const first = await checkout();
    await addToCart('dougga-hub-7en1');
    const second = await checkout({ shippingMethod: 'pickup' });
    expect(second.body.orderId).toBe(first.body.orderId);
    expect(second.body.total).toBe(89000 + 99000);
    expect(stripe.paymentIntents.create).toHaveBeenCalledTimes(1);
    expect(stripe.paymentIntents.update).toHaveBeenCalledTimes(1);
    expect(await Order.countDocuments()).toBe(1);
  });

  test('502 and cancelled order when Stripe fails', async () => {
    stripe.paymentIntents.create.mockRejectedValueOnce(new Error('network down'));
    await addToCart('dougga-m3', 'Noir');
    const res = await checkout();
    expect(res.status).toBe(502);
    const order = await Order.findOne();
    expect(order.status).toBe('cancelled');
  });
});

describe('POST /api/webhooks/stripe', () => {
  async function createPendingOrder() {
    await addToCart('byrsa-vault-hdd', '4 To', 1); // last unit
    await addToCart('dougga-m3', 'Noir', 2);
    const res = await checkout();
    return Order.findById(res.body.orderId);
  }

  test('rejects an invalid signature', async () => {
    const res = await request(app)
      .post('/api/webhooks/stripe')
      .set('Stripe-Signature', 't=1,v1=bad')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ type: 'payment_intent.succeeded' }));
    expect(res.status).toBe(400);
  });

  test('payment_intent.succeeded marks the order paid, decrements stock and empties the cart', async () => {
    const order = await createPendingOrder();
    const res = await signedWebhook(piEvent('payment_intent.succeeded', order));
    expect(res.status).toBe(200);

    const updated = await Order.findById(order._id);
    expect(updated.status).toBe('paid');
    expect(updated.paidAt).toBeInstanceOf(Date);
    expect(updated.fulfillmentIssues).toEqual([]);

    const hdd = await Product.findOne({ slug: 'byrsa-vault-hdd' }).lean();
    expect(hdd.variants.find((v) => v.label === '4 To').stock).toBe(0);
    expect(hdd.stock).toBe(8);
    const mouse = await Product.findOne({ slug: 'dougga-m3' }).lean();
    expect(mouse.variants.find((v) => v.label === 'Noir').stock).toBe(23);

    const cart = await Cart.findOne({ sessionId: CART_ID });
    expect(cart.items).toHaveLength(0);
    expect(cart.pendingOrder).toBeNull();
  });

  test('is idempotent: a replayed event does not decrement stock twice', async () => {
    const order = await createPendingOrder();
    const event = piEvent('payment_intent.succeeded', order);
    await signedWebhook(event);
    await signedWebhook(event);
    const mouse = await Product.findOne({ slug: 'dougga-m3' }).lean();
    expect(mouse.variants.find((v) => v.label === 'Noir').stock).toBe(23);
  });

  test('records an issue instead of overselling when stock ran out meanwhile', async () => {
    const order = await createPendingOrder();
    await Product.updateOne({ slug: 'byrsa-vault-hdd', 'variants.label': '4 To' }, { $set: { 'variants.$.stock': 0 } });
    await signedWebhook(piEvent('payment_intent.succeeded', order));
    const updated = await Order.findById(order._id);
    expect(updated.status).toBe('paid');
    expect(updated.fulfillmentIssues[0]).toMatch(/Stock insuffisant/);
    const hdd = await Product.findOne({ slug: 'byrsa-vault-hdd' }).lean();
    expect(hdd.variants.find((v) => v.label === '4 To').stock).toBe(0);
  });

  test('payment_intent.payment_failed marks the order failed (and never downgrades a paid order)', async () => {
    const order = await createPendingOrder();
    await signedWebhook(piEvent('payment_intent.payment_failed', order, { last_payment_error: { message: 'Fonds insuffisants' } }));
    let updated = await Order.findById(order._id);
    expect(updated.status).toBe('failed');
    expect(updated.failureReason).toBe('Fonds insuffisants');

    // The customer retries with another card on the same PaymentIntent.
    await signedWebhook(piEvent('payment_intent.succeeded', order));
    updated = await Order.findById(order._id);
    expect(updated.status).toBe('paid');

    await signedWebhook(piEvent('payment_intent.payment_failed', order));
    updated = await Order.findById(order._id);
    expect(updated.status).toBe('paid');
  });

  test('ignores unrelated events', async () => {
    const res = await signedWebhook({ id: 'evt_1', type: 'customer.created', data: { object: {} } });
    expect(res.status).toBe(200);
  });
});

describe('GET /api/orders/:id', () => {
  test('is readable with the access token, hidden otherwise', async () => {
    await addToCart('dougga-m3', 'Noir');
    const { body } = await checkout();
    jest.spyOn(stripe.paymentIntents, 'retrieve').mockResolvedValue({ id: 'pi', status: 'requires_payment_method' });

    const ok = await request(app).get(`/api/orders/${body.orderId}?token=${body.accessToken}`);
    expect(ok.status).toBe(200);
    expect(ok.body).toMatchObject({ number: body.orderNumber, status: 'pending', statusLabel: 'En attente de paiement' });
    expect(ok.body).not.toHaveProperty('accessToken');

    const noToken = await request(app).get(`/api/orders/${body.orderId}`);
    expect(noToken.status).toBe(404);
    const wrong = await request(app).get(`/api/orders/${body.orderId}?token=${'0'.repeat(48)}`);
    expect(wrong.status).toBe(404);
  });

  test('reconciles with Stripe when the webhook has not arrived yet', async () => {
    await addToCart('dougga-m3', 'Noir');
    const { body } = await checkout();
    const order = await Order.findById(body.orderId);
    jest.spyOn(stripe.paymentIntents, 'retrieve').mockResolvedValue({ id: order.stripePaymentIntentId, status: 'succeeded', amount: order.charge.amount });

    const res = await request(app).get(`/api/orders/${body.orderId}?token=${body.accessToken}`);
    expect(res.body.status).toBe('paid');
    expect(res.body.statusLabel).toBe('Payée');
  });
});
