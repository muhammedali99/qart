/**
 * Turns Product documents (lean) into API payloads.
 * Variant `options` may be a Map (hydrated doc) or a plain object (lean / seeded data).
 */

function plainOptions(options) {
  if (!options) return {};
  if (options instanceof Map) return Object.fromEntries(options);
  return { ...options };
}

function discountPercent(price, compareAtPrice) {
  if (!compareAtPrice || compareAtPrice <= price) return 0;
  return Math.round(((compareAtPrice - price) / compareAtPrice) * 100);
}

function presentVariant(v) {
  return {
    sku: v.sku,
    label: v.label,
    options: plainOptions(v.options),
    price: v.price,
    compareAtPrice: v.compareAtPrice > v.price ? v.compareAtPrice : null,
    discountPercent: discountPercent(v.price, v.compareAtPrice),
    stock: v.stock,
    inStock: v.stock > 0,
    image: v.image,
    images: v.images?.length ? v.images : [v.image].filter(Boolean),
  };
}

function presentCategory(cat) {
  if (!cat || !cat.slug) return null;
  return { id: String(cat._id), slug: cat.slug, name: cat.name };
}

/** Lightweight shape for listings and cards. */
function presentSummary(p) {
  const variants = p.variants || [];
  const prices = variants.map((v) => v.price);
  const cheapest = variants.reduce((best, v) => (!best || v.price < best.price ? v : best), null);
  const maxDiscount = Math.max(0, ...variants.map((v) => discountPercent(v.price, v.compareAtPrice)));
  const badges = new Set(p.badges || []);
  if (maxDiscount > 0) badges.add('PROMO');

  return {
    id: String(p._id),
    slug: p.slug,
    name: p.name,
    brand: p.brand,
    category: presentCategory(p.category),
    subcategory: p.subcategory,
    shortDescription: p.shortDescription,
    price: p.price,
    compareAtPrice: cheapest && cheapest.compareAtPrice > cheapest.price ? cheapest.compareAtPrice : null,
    priceVaries: new Set(prices).size > 1,
    maxDiscountPercent: maxDiscount,
    image: p.image,
    badges: [...badges],
    stock: p.stock,
    inStock: p.stock > 0,
    variantCount: variants.length,
    defaultVariantSku: p.defaultVariantSku || variants[0]?.sku,
    warrantyMonths: p.warrantyMonths,
    isFeatured: Boolean(p.isFeatured),
  };
}

/** Full product for the product page. */
function presentDetail(p) {
  return {
    ...presentSummary(p),
    description: p.description,
    images: p.images,
    specs: (p.specs || []).map(({ label, value }) => ({ label, value })),
    tags: p.tags || [],
    options: (p.options || []).map(({ name, values }) => ({ name, values: [...values] })),
    variants: (p.variants || []).map(presentVariant),
  };
}

module.exports = { presentSummary, presentDetail, presentVariant, presentCategory, plainOptions, discountPercent };
