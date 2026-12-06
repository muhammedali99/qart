const { Schema, model } = require('mongoose');

const intMillimes = {
  type: Number,
  validate: { validator: Number.isInteger, message: 'Le montant doit être un entier en millimes.' },
};

const variantSchema = new Schema(
  {
    sku: { type: String, required: true, trim: true },
    label: { type: String, required: true },
    options: { type: Map, of: String, default: {} },
    price: { ...intMillimes, required: true, min: 0 },
    compareAtPrice: { ...intMillimes, default: null },
    stock: { type: Number, required: true, min: 0, validate: Number.isInteger },
    image: { type: String, default: '' },
    images: { type: [String], default: [] },
  },
  { _id: false }
);

const productSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    name: { type: String, required: true, trim: true },
    brand: { type: String, required: true, trim: true },
    category: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    subcategory: { type: String, required: true },
    shortDescription: { type: String, default: '' },
    description: { type: String, default: '' },
    price: { ...intMillimes, required: true, min: 0 },
    compareAtPrice: { ...intMillimes, default: null },
    currency: { type: String, default: 'TND' },
    stock: { type: Number, required: true, min: 0, default: 0 },
    image: { type: String, default: '' },
    images: { type: [String], default: [] },
    specs: { type: [{ _id: false, label: String, value: String }], default: [] },
    tags: { type: [String], default: [] },
    badges: { type: [String], default: [] },
    isFeatured: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    warrantyMonths: { type: Number, default: 12 },
    options: { type: [{ _id: false, name: String, values: [String] }], default: [] },
    defaultVariantSku: { type: String },
    variants: {
      type: [variantSchema],
      validate: { validator: (v) => Array.isArray(v) && v.length > 0, message: 'Au moins une variante est requise.' },
    },
  },
  { timestamps: true }
);

productSchema.index({ 'variants.sku': 1 }, { unique: true });
productSchema.index({ category: 1, price: 1 });
productSchema.index({ isFeatured: 1, isActive: 1 });

/** Keeps the denormalised listing fields (price = cheapest variant, stock = sum) in sync. */
productSchema.pre('validate', function syncDenormalised(next) {
  if (this.variants?.length) {
    this.price = Math.min(...this.variants.map((v) => v.price));
    this.stock = this.variants.reduce((acc, v) => acc + v.stock, 0);
    if (!this.defaultVariantSku) this.defaultVariantSku = this.variants[0].sku;
  }
  next();
});

productSchema.methods.findVariant = function findVariant(sku) {
  return this.variants.find((v) => v.sku === sku) || null;
};

module.exports = model('Product', productSchema);
