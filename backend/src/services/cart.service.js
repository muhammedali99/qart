const Cart = require('../models/Cart');
const Product = require('../models/Product');
const store = require('../config/store');
const HttpError = require('../utils/HttpError');
const { vatIncluded } = require('../utils/money');
const { plainOptions } = require('./product.presenter');
const shipping = require('./shipping.service');

const MAX_QTY = store.cart.maxQuantityPerLine;

function ownerFilter({ userId, sessionId }) {
  if (userId) return { user: userId };
  if (sessionId) return { sessionId };
  throw HttpError.badRequest('Panier introuvable.');
}

async function findCart(owner) {
  return Cart.findOne(ownerFilter(owner));
}

async function findOrCreateCart(owner) {
  const filter = ownerFilter(owner);
  // Upsert avoids a race when two first requests arrive together.
  return Cart.findOneAndUpdate(
    filter,
    { $setOnInsert: { ...filter, items: [], expiresAt: Cart.nextExpiry() } },
    { new: true, upsert: true }
  );
}

/** Human label for a product line: "Souris sans fil Dougga M3 · Sable" ("Standard" is omitted). */
function lineLabel(productName, variantLabel) {
  return variantLabel && variantLabel !== 'Standard' ? `${productName} · ${variantLabel}` : productName;
}

async function loadProducts(items) {
  const ids = [...new Set(items.map((i) => String(i.product)))];
  const products = await Product.find({ _id: { $in: ids } }).lean();
  return new Map(products.map((p) => [String(p._id), p]));
}

/**
 * Builds the cart payload with live prices and stock from the database.
 * The server is the price authority: the client never sends prices.
 */
async function presentCart(cart) {
  const items = cart?.items || [];
  const products = await loadProducts(items);

  const lines = items.map((item) => {
    const product = products.get(String(item.product));
    const variant = product?.variants.find((v) => v.sku === item.variantSku);
    if (!product || !variant || product.isActive === false) {
      return {
        productId: String(item.product),
        variantSku: item.variantSku,
        quantity: item.quantity,
        name: product?.name || 'Article indisponible',
        unitPrice: 0,
        lineTotal: 0,
        stock: 0,
        maxQuantity: 0,
        issue: 'unavailable',
      };
    }
    let issue = null;
    if (variant.stock === 0) issue = 'out_of_stock';
    else if (item.quantity > variant.stock) issue = 'insufficient_stock';

    return {
      productId: String(product._id),
      slug: product.slug,
      name: product.name,
      brand: product.brand,
      variantSku: variant.sku,
      variantLabel: variant.label,
      options: plainOptions(variant.options),
      image: variant.image || product.image,
      unitPrice: variant.price,
      compareAtPrice: variant.compareAtPrice > variant.price ? variant.compareAtPrice : null,
      quantity: item.quantity,
      lineTotal: variant.price * item.quantity,
      stock: variant.stock,
      maxQuantity: Math.min(MAX_QTY, variant.stock),
      issue,
    };
  });

  const subtotal = lines.reduce((acc, l) => acc + l.lineTotal, 0);
  const itemCount = lines.reduce((acc, l) => acc + l.quantity, 0);
  const threshold = shipping.freeShippingThreshold();
  const standard = store.shippingMethods.find((m) => m.code === 'standard');

  return {
    id: cart?._id ? String(cart._id) : null,
    items: lines,
    itemCount,
    subtotal,
    vatIncluded: vatIncluded(subtotal, store.vatRate),
    shippingEstimate: lines.length ? shipping.priceFor(standard, subtotal) : 0,
    freeShippingThreshold: threshold,
    amountToFreeShipping: threshold == null ? null : Math.max(0, threshold - subtotal),
    hasIssues: lines.some((l) => l.issue),
    maxQuantityPerLine: MAX_QTY,
    expiresAt: cart?.expiresAt || null,
  };
}

async function getCart(owner) {
  const cart = await findCart(owner);
  return presentCart(cart);
}

async function loadVariantOrThrow(productId, variantSku) {
  const product = await Product.findOne({ _id: productId, isActive: { $ne: false } }).lean();
  if (!product) throw HttpError.notFound('Produit introuvable.');
  const variant = product.variants.find((v) => v.sku === variantSku);
  if (!variant) throw HttpError.notFound('Cette variante du produit est introuvable.');
  return { product, variant };
}

function assertStock(product, variant, quantity) {
  const label = lineLabel(product.name, variant.label);
  if (variant.stock <= 0) {
    throw HttpError.conflict(`${label} est en rupture de stock.`, { code: 'OUT_OF_STOCK' });
  }
  if (quantity > variant.stock) {
    throw HttpError.conflict(
      `Stock insuffisant pour ${label} : ${variant.stock} disponible${variant.stock > 1 ? 's' : ''}.`,
      { code: 'INSUFFICIENT_STOCK', details: { available: variant.stock } }
    );
  }
  if (quantity > MAX_QTY) {
    throw HttpError.conflict(`Maximum ${MAX_QTY} exemplaires par article.`, { code: 'MAX_QUANTITY' });
  }
}

async function addItem(owner, { productId, variantSku, quantity }) {
  const { product, variant } = await loadVariantOrThrow(productId, variantSku);
  const cart = await findOrCreateCart(owner);
  const existing = cart.items.find((i) => i.variantSku === variantSku);
  const nextQty = (existing?.quantity || 0) + quantity;
  assertStock(product, variant, nextQty);

  if (existing) existing.quantity = nextQty;
  else cart.items.push({ product: product._id, variantSku, quantity });
  cart.touch();
  await cart.save();
  return presentCart(cart);
}

async function updateItem(owner, variantSku, { quantity }) {
  const cart = await findCart(owner);
  const line = cart?.items.find((i) => i.variantSku === variantSku);
  if (!line) throw HttpError.notFound("Cet article n'est plus dans votre panier.");
  const { product, variant } = await loadVariantOrThrow(line.product, variantSku);
  assertStock(product, variant, quantity);
  line.quantity = quantity;
  cart.touch();
  await cart.save();
  return presentCart(cart);
}

async function removeItem(owner, variantSku) {
  const cart = await findCart(owner);
  if (!cart) return presentCart(null);
  const before = cart.items.length;
  cart.items = cart.items.filter((i) => i.variantSku !== variantSku);
  if (cart.items.length === before) throw HttpError.notFound("Cet article n'est plus dans votre panier.");
  cart.touch();
  await cart.save();
  return presentCart(cart);
}

async function clearCart(owner) {
  const cart = await findCart(owner);
  if (cart) {
    cart.items = [];
    cart.pendingOrder = null;
    cart.touch();
    await cart.save();
  }
  return presentCart(cart);
}

/** After login: moves the anonymous cart lines into the user's cart (quantities capped by stock). */
async function mergeSessionIntoUser(sessionId, userId) {
  if (!sessionId) return;
  const guest = await Cart.findOne({ sessionId });
  if (!guest || guest.items.length === 0) return;

  const userCart = await findOrCreateCart({ userId });
  const products = await loadProducts([...guest.items, ...userCart.items]);
  for (const item of guest.items) {
    const product = products.get(String(item.product));
    const variant = product?.variants.find((v) => v.sku === item.variantSku);
    if (!variant || variant.stock <= 0) continue;
    const existing = userCart.items.find((i) => i.variantSku === item.variantSku);
    const cap = Math.min(MAX_QTY, variant.stock);
    if (existing) existing.quantity = Math.min(cap, existing.quantity + item.quantity);
    else userCart.items.push({ product: item.product, variantSku: item.variantSku, quantity: Math.min(cap, item.quantity) });
  }
  userCart.touch();
  await userCart.save();
  await Cart.deleteOne({ _id: guest._id });
}

module.exports = {
  findCart,
  findOrCreateCart,
  presentCart,
  getCart,
  addItem,
  updateItem,
  removeItem,
  clearCart,
  mergeSessionIntoUser,
  lineLabel,
  MAX_QTY,
};
