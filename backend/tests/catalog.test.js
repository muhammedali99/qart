const request = require('supertest');
const db = require('./helpers/db');
const { createApp } = require('../src/app');

const app = createApp();

beforeAll(async () => {
  await db.connect();
  await db.seedCatalogue();
});
afterAll(db.disconnect);

describe('GET /api/health & /api/config', () => {
  test('health reports the database state', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'ok', db: 'up' });
  });

  test('config exposes store rules without secrets', async () => {
    const res = await request(app).get('/api/config');
    expect(res.status).toBe(200);
    expect(res.body.governorates).toHaveLength(24);
    expect(res.body.payment).toMatchObject({ enabled: true, currency: 'tnd' });
    expect(JSON.stringify(res.body)).not.toMatch(/sk_test|whsec/);
  });

  test('banners', async () => {
    const res = await request(app).get('/api/banners');
    expect(res.body).toHaveLength(3);
  });
});

describe('GET /api/categories', () => {
  test('returns the 5 categories sorted by order with product counts', async () => {
    const res = await request(app).get('/api/categories');
    expect(res.status).toBe(200);
    expect(res.body.map((c) => c.slug)).toEqual(['portables', 'composants', 'stockage', 'ecrans', 'accessoires']);
    expect(res.body.find((c) => c.slug === 'portables').productCount).toBe(5);
  });
});

describe('GET /api/products', () => {
  test('paginates with a default limit of 12', async () => {
    const res = await request(app).get('/api/products');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ total: 25, page: 1, pages: 3, limit: 12 });
    expect(res.body.items).toHaveLength(12);
    expect(res.body.items[0]).toHaveProperty('category.slug');
  });

  test('filters by category slug and returns facets for that scope', async () => {
    const res = await request(app).get('/api/products?category=stockage&limit=48');
    expect(res.body.total).toBe(4);
    expect(res.body.category.name).toBe('Stockage');
    expect(res.body.facets.brands).toEqual([{ name: 'Byrsa', count: 4 }]);
    expect(res.body.facets.price).toEqual({ min: 149000, max: 349000 });
  });

  test('404 for an unknown category', async () => {
    const res = await request(app).get('/api/products?category=inconnue');
    expect(res.status).toBe(404);
    expect(res.body.error.message).toMatch(/Catégorie introuvable/);
  });

  test('filters by brand (comma separated) and price range in millimes', async () => {
    const res = await request(app).get('/api/products?brand=Dougga,Zama&maxPrice=200000&limit=48');
    expect(res.body.items.every((p) => ['Dougga', 'Zama'].includes(p.brand) && p.price <= 200000)).toBe(true);
    expect(res.body.total).toBeGreaterThan(0);
  });

  test('sorts by price ascending and descending', async () => {
    const asc = await request(app).get('/api/products?sort=price_asc&limit=48');
    const prices = asc.body.items.map((p) => p.price);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
    const desc = await request(app).get('/api/products?sort=price_desc&limit=1');
    expect(desc.body.items[0].slug).toBe('hamilcar-g17-pro');
  });

  test('accent-insensitive search on name, brand and tags', async () => {
    const res = await request(app).get('/api/products?q=ecran&limit=48');
    const slugs = res.body.items.map((p) => p.slug);
    expect(slugs).toEqual(expect.arrayContaining(['salammbo-v24', 'salammbo-g27', 'salammbo-p27-4k', 'salammbo-c34-ultrawide']));
    const res2 = await request(app).get('/api/products?q=salammbo%2027');
    expect(res2.body.items.map((p) => p.slug).sort()).toEqual(['salammbo-g27', 'salammbo-p27-4k']);
  });

  test('promo filter', async () => {
    const res = await request(app).get('/api/products?promo=true&limit=48');
    expect(res.body.items.map((p) => p.slug).sort()).toEqual(['byrsa-velox-nvme', 'elyssa-book-15', 'salammbo-c34-ultrawide']);
  });

  test('rejects invalid query parameters with a 400', async () => {
    const res = await request(app).get('/api/products?sort=random');
    expect(res.status).toBe(400);
    const res2 = await request(app).get('/api/products?limit=1000');
    expect(res2.status).toBe(400);
  });
});

describe('GET /api/products/featured, /:slug, /:slug/related', () => {
  test('featured products', async () => {
    const res = await request(app).get('/api/products/featured');
    expect(res.body.length).toBe(5);
    expect(res.body.every((p) => p.isFeatured)).toBe(true);
  });

  test('product detail with variants, options and specs', async () => {
    const res = await request(app).get('/api/products/dougga-k75');
    expect(res.status).toBe(200);
    expect(res.body.options.map((o) => o.name)).toEqual(['Disposition', 'Switches', 'Couleur']);
    expect(res.body.variants).toHaveLength(4);
    expect(res.body.variants[0].options).toEqual({ Disposition: 'AZERTY (FR)', Switches: 'Rouges (linéaires)', Couleur: 'Noir' });
    expect(res.body.specs.length).toBeGreaterThan(0);
  });

  test('out-of-stock variant is flagged', async () => {
    const res = await request(app).get('/api/products/magon-pro-14');
    const v = res.body.variants.find((x) => x.label === '32 Go / 1 To SSD');
    expect(v).toMatchObject({ stock: 0, inStock: false });
  });

  test('404 with a French message for an unknown slug', async () => {
    const res = await request(app).get('/api/products/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.message).toMatch(/n'existe pas/);
  });

  test('related products from the same category', async () => {
    const res = await request(app).get('/api/products/dougga-m3/related');
    expect(res.body.length).toBeGreaterThan(0);
    expect(res.body.every((p) => p.category.slug === 'accessoires' && p.slug !== 'dougga-m3')).toBe(true);
  });
});

describe('unknown routes', () => {
  test('return a JSON 404', async () => {
    const res = await request(app).get('/api/nothing-here');
    expect(res.status).toBe(404);
    expect(res.body.error.message).toMatch(/Route introuvable/);
  });
});
