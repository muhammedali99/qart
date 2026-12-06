const Product = require('../../src/models/Product');

const CART_ID = 'test-cart-0000000000000001';

async function productBySlug(slug) {
  return Product.findOne({ slug }).lean();
}

/** Returns { productId, variantSku } for a product slug and an optional variant label. */
async function line(slug, label) {
  const p = await productBySlug(slug);
  const v = label ? p.variants.find((x) => x.label === label) : p.variants.find((x) => x.sku === p.defaultVariantSku);
  if (!v) throw new Error(`variant ${label} not found for ${slug}`);
  return { productId: String(p._id), variantSku: v.sku, variant: v, product: p };
}

const ADDRESS = {
  firstName: 'Yasmine',
  lastName: 'Ben Salah',
  line1: '12 rue de Carthage',
  city: 'La Marsa',
  governorate: 'Tunis',
  postalCode: '2070',
  phone: '+216 22 123 456',
};

module.exports = { CART_ID, productBySlug, line, ADDRESS };
