const fs = require('fs');
const os = require('os');
const path = require('path');
const request = require('supertest');
const db = require('./helpers/db');
const { createApp } = require('../src/app');
const { seedDatabase } = require('../scripts/seed');
const Product = require('../src/models/Product');
const Order = require('../src/models/Order');
const User = require('../src/models/User');

beforeAll(db.connect);
afterAll(db.disconnect);

describe('single service: the API also serves the built frontend', () => {
  const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'qart-dist-'));
  fs.mkdirSync(path.join(dist, 'assets'));
  fs.writeFileSync(path.join(dist, 'index.html'), '<!doctype html><div id="root"></div>');
  fs.writeFileSync(path.join(dist, 'assets', 'index-abc123.js'), 'console.log(1)');
  const app = createApp({ frontendDist: dist });

  test('client-side routes get the SPA shell, never cached', async () => {
    for (const url of ['/', '/produit/elyssa-air-14', '/commande/abc?token=x']) {
      const res = await request(app).get(url);
      expect(res.status).toBe(200);
      expect(res.text).toContain('<div id="root">');
      expect(res.headers['cache-control']).toBe('no-cache');
    }
  });

  test('hashed assets are cached for a year; a missing file is a 404, not the shell', async () => {
    const asset = await request(app).get('/assets/index-abc123.js');
    expect(asset.headers['cache-control']).toContain('immutable');
    expect((await request(app).get('/assets/missing.js')).status).toBe(404);
  });

  test('the API keeps answering JSON, including its 404s', async () => {
    expect((await request(app).get('/api/health')).body.status).toBe('ok');
    const missing = await request(app).get('/api/nope');
    expect(missing.status).toBe(404);
    expect(missing.body.error).toBeDefined();
  });

  test('the CSP lets Stripe.js and Google Fonts load', async () => {
    const csp = (await request(app).get('/')).headers['content-security-policy'];
    expect(csp).toContain('https://js.stripe.com');
    expect(csp).toContain('https://fonts.googleapis.com');
  });

  test('without a build, the API root stays a JSON description', async () => {
    const res = await request(createApp({ frontendDist: '' })).get('/');
    expect(res.body.name).toBe('QART API');
  });
});

describe('seedDatabase (used by AUTO_SEED on an empty database)', () => {
  test('imports the catalogue, the test accounts and the demo orders', async () => {
    const r = await seedDatabase(require('mongoose').connection.db);
    expect(r).toEqual({ categories: 5, products: 25, users: 3 });
    expect(await Product.countDocuments()).toBe(25);
    expect(await User.exists({ email: 'admin@qart.test', role: 'admin' })).toBeTruthy();
    expect(await Order.countDocuments({ demo: true })).toBe(8);
  });
});
