const path = require('path');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const Category = require('../../src/models/Category');
const Product = require('../../src/models/Product');
const Cart = require('../../src/models/Cart');
const Order = require('../../src/models/Order');
const User = require('../../src/models/User');

const DATA = path.join(__dirname, '..', '..', 'seed-data');
let mongod;

async function connect() {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await Promise.all([Category, Product, Cart, Order, User].map((m) => m.init()));
}

/** Loads the real catalogue the same way scripts/seed.js does. */
async function seedCatalogue() {
  const categories = require(path.join(DATA, 'categories.json'));
  const products = JSON.parse(JSON.stringify(require(path.join(DATA, 'products.json'))));
  await Category.deleteMany({});
  await Product.deleteMany({});
  const cats = await Category.insertMany(categories);
  const bySlug = Object.fromEntries(cats.map((c) => [c.slug, c._id]));
  await Product.collection.insertMany(
    products.map(({ categorySlug, ...p }) => ({ ...p, category: bySlug[categorySlug], createdAt: new Date(), updatedAt: new Date() }))
  );
}

async function resetDynamic() {
  await Promise.all([Cart.deleteMany({}), Order.deleteMany({}), User.deleteMany({})]);
}

async function disconnect() {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
}

module.exports = { connect, seedCatalogue, resetDynamic, disconnect };
