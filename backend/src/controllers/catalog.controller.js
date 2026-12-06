const Category = require('../models/Category');
const Product = require('../models/Product');
const HttpError = require('../utils/HttpError');
const { accentInsensitive, tokenize } = require('../utils/search');
const { presentSummary, presentDetail } = require('../services/product.presenter');

const SORTS = {
  relevance: { isFeatured: -1, _id: 1 },
  price_asc: { price: 1, _id: 1 },
  price_desc: { price: -1, _id: 1 },
  newest: { createdAt: -1, _id: -1 },
  name: { name: 1, _id: 1 },
};

const SEARCH_FIELDS = ['name', 'brand', 'subcategory', 'tags', 'shortDescription'];

async function listCategories(_req, res) {
  const [categories, counts] = await Promise.all([
    Category.find().sort({ order: 1 }).lean(),
    Product.aggregate([{ $match: { isActive: { $ne: false } } }, { $group: { _id: '$category', count: { $sum: 1 } } }]),
  ]);
  const countBy = new Map(counts.map((c) => [String(c._id), c.count]));
  res.json(
    categories.map((c) => ({
      id: String(c._id),
      slug: c.slug,
      name: c.name,
      description: c.description,
      image: c.image,
      order: c.order,
      productCount: countBy.get(String(c._id)) || 0,
    }))
  );
}

/** Scope filter (category + text search) used both for results and for facets. */
async function buildScope({ category, q }) {
  const filter = { isActive: { $ne: false } };
  let categoryDoc = null;
  if (category) {
    categoryDoc = await Category.findOne({ slug: category }).lean();
    if (!categoryDoc) throw HttpError.notFound('Catégorie introuvable.');
    filter.category = categoryDoc._id;
  }
  const terms = tokenize(q);
  if (terms.length) {
    filter.$and = terms.map((t) => {
      const regex = new RegExp(accentInsensitive(t), 'i');
      return { $or: SEARCH_FIELDS.map((f) => ({ [f]: regex })) };
    });
  }
  return { filter, categoryDoc };
}

async function listProducts(req, res) {
  const { category, brand, minPrice, maxPrice, inStock, promo, q, sort, page, limit } = req.validatedQuery;
  const { filter: scope, categoryDoc } = await buildScope({ category, q });

  const filter = { ...scope };
  if (brand.length) filter.brand = { $in: brand };
  if (minPrice != null || maxPrice != null) {
    filter.price = {};
    if (minPrice != null) filter.price.$gte = minPrice;
    if (maxPrice != null) filter.price.$lte = maxPrice;
  }
  if (inStock) filter.stock = { $gt: 0 };
  if (promo) filter.$or = [{ badges: 'PROMO' }, { 'variants.compareAtPrice': { $gt: 0 } }];

  const [items, total, facetAgg] = await Promise.all([
    Product.find(filter)
      .sort(SORTS[sort] || SORTS.relevance)
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('category', 'slug name')
      .lean(),
    Product.countDocuments(filter),
    Product.aggregate([
      { $match: scope },
      {
        $facet: {
          brands: [{ $group: { _id: '$brand', count: { $sum: 1 } } }, { $sort: { _id: 1 } }],
          price: [{ $group: { _id: null, min: { $min: '$price' }, max: { $max: '$price' } } }],
        },
      },
    ]),
  ]);

  const facets = facetAgg[0] || { brands: [], price: [] };
  res.json({
    items: items.map(presentSummary),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
    limit,
    category: categoryDoc
      ? { id: String(categoryDoc._id), slug: categoryDoc.slug, name: categoryDoc.name, description: categoryDoc.description, image: categoryDoc.image }
      : null,
    facets: {
      brands: facets.brands.map((b) => ({ name: b._id, count: b.count })),
      price: facets.price[0] ? { min: facets.price[0].min, max: facets.price[0].max } : { min: 0, max: 0 },
    },
  });
}

async function featuredProducts(_req, res) {
  const items = await Product.find({ isFeatured: true, isActive: { $ne: false } })
    .sort({ _id: 1 })
    .limit(12)
    .populate('category', 'slug name')
    .lean();
  res.json(items.map(presentSummary));
}

async function productBySlug(req, res) {
  const product = await Product.findOne({ slug: req.params.slug, isActive: { $ne: false } })
    .populate('category', 'slug name')
    .lean();
  if (!product) throw HttpError.notFound("Ce produit n'existe pas ou n'est plus en vente.");
  res.json(presentDetail(product));
}

async function relatedProducts(req, res) {
  const product = await Product.findOne({ slug: req.params.slug }).select('category brand').lean();
  if (!product) throw HttpError.notFound('Produit introuvable.');
  const items = await Product.find({ category: product.category, _id: { $ne: product._id }, isActive: { $ne: false } })
    .sort({ isFeatured: -1, stock: -1 })
    .limit(4)
    .populate('category', 'slug name')
    .lean();
  res.json(items.map(presentSummary));
}

module.exports = { listCategories, listProducts, featuredProducts, productBySlug, relatedProducts };
