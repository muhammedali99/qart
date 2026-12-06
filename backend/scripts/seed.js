/**
 * QART seed script.
 * Usage (from backend/):
 *   node scripts/seed.js            -> wipes categories/products(/users) and inserts the catalogue
 *   node scripts/seed.js --dry-run  -> validates the data files, touches nothing
 *   node scripts/seed.js --no-users -> skips the test users (and the demo orders)
 *   node scripts/seed.js --no-orders -> skips the demo orders (scripts/seed-orders.js)
 * Needs: MONGODB_URI in .env, packages mongoose, dotenv, bcryptjs.
 * Data folder: backend/seed-data/ (copy of the pack's data/ folder).
 */
require('dotenv').config({ quiet: true });
const fs = require('fs');
const path = require('path');

const DATA_DIR = process.env.SEED_DATA_DIR || path.join(__dirname, '..', 'seed-data');
const args = new Set(process.argv.slice(2));
const read = (f) => JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf8'));

function validate(categories, products) {
  const errors = [];
  const catSlugs = new Set(categories.map((c) => c.slug));
  const skus = new Set();
  for (const p of products) {
    if (!catSlugs.has(p.categorySlug)) errors.push(`${p.slug}: unknown category ${p.categorySlug}`);
    if (!p.variants?.length) errors.push(`${p.slug}: no variants`);
    for (const v of p.variants || []) {
      if (skus.has(v.sku)) errors.push(`duplicate sku ${v.sku}`);
      skus.add(v.sku);
      if (!Number.isInteger(v.price) || v.price <= 0 || v.price % 10 !== 0) errors.push(`${v.sku}: price must be a positive integer in millimes, multiple of 10`);
      if (!Number.isInteger(v.stock) || v.stock < 0) errors.push(`${v.sku}: bad stock`);
    }
    const min = Math.min(...p.variants.map((v) => v.price));
    const sum = p.variants.reduce((a, v) => a + v.stock, 0);
    if (p.price !== min) errors.push(`${p.slug}: price should equal cheapest variant (${min})`);
    if (p.stock !== sum) errors.push(`${p.slug}: stock should equal sum of variant stock (${sum})`);
  }
  return errors;
}

/** Reads and validates the data files. Throws with the list of problems. */
function loadData({ withUsers = true } = {}) {
  const categories = read('categories.json');
  const products = read('products.json');
  const users = withUsers ? read('users.json') : [];
  const errors = validate(categories, products);
  if (errors.length) throw new Error('Data errors:\n - ' + errors.join('\n - '));
  return { categories, products, users };
}

/**
 * Wipes categories/products (and the test users) and inserts the catalogue, then the demo orders.
 * `db` is a connected native Db (mongoose.connection.db). Used by the CLI below and by the
 * server's AUTO_SEED on an empty database.
 */
async function seedDatabase(db, { withUsers = true, withOrders = true } = {}) {
  const { categories, products, users } = loadData({ withUsers });
  const now = new Date();

  await db.collection('categories').deleteMany({});
  await db.collection('products').deleteMany({});
  const catDocs = categories.map((c) => ({ ...c, createdAt: now, updatedAt: now }));
  const { insertedIds } = await db.collection('categories').insertMany(catDocs);
  const catId = Object.fromEntries(categories.map((c, i) => [c.slug, insertedIds[i]]));

  const prodDocs = products.map(({ categorySlug, ...p }) => ({ ...p, category: catId[categorySlug], createdAt: now, updatedAt: now }));
  await db.collection('products').insertMany(prodDocs);
  await db.collection('products').createIndex({ slug: 1 }, { unique: true });
  await db.collection('products').createIndex({ 'variants.sku': 1 }, { unique: true });
  await db.collection('products').createIndex({ category: 1, price: 1 });
  await db.collection('products').createIndex({ name: 'text', brand: 'text', tags: 'text', shortDescription: 'text' }, { default_language: 'french' });
  await db.collection('categories').createIndex({ slug: 1 }, { unique: true });

  if (users.length) {
    const bcrypt = require('bcryptjs');
    await db.collection('users').deleteMany({ email: { $in: users.map((u) => u.email) } });
    const userDocs = await Promise.all(users.map(async ({ password, ...u }) => ({ ...u, passwordHash: await bcrypt.hash(password, 10), createdAt: now, updatedAt: now })));
    await db.collection('users').insertMany(userDocs);
  }

  // Demo order history for the test accounts and the back-office (needs the users above).
  if (users.length && withOrders) await require('./seed-orders').insertDemoOrders(db);
  return { categories: categories.length, products: products.length, users: users.length };
}

async function main() {
  const { categories, products, users } = loadData({ withUsers: !args.has('--no-users') });
  const nVariants = products.reduce((a, p) => a + p.variants.length, 0);
  console.log(`Data OK: ${categories.length} categories, ${products.length} products, ${nVariants} variants, ${users.length} users`);
  if (args.has('--dry-run')) return;

  const mongoose = require('mongoose');
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI missing in .env');
  await mongoose.connect(process.env.MONGODB_URI);
  await seedDatabase(mongoose.connection.db, { withUsers: !args.has('--no-users'), withOrders: !args.has('--no-orders') });
  console.log('Seed done.');
  await mongoose.disconnect();
}

module.exports = { seedDatabase, loadData };

if (require.main === module) {
  main().catch((e) => {
    console.error(e.message || e);
    process.exit(1);
  });
}
