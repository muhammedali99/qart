const crypto = require('crypto');
const { Schema, model } = require('mongoose');

const ORDER_STATUSES = ['pending', 'paid', 'failed', 'cancelled', 'shipped', 'delivered'];

const orderItemSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    variantSku: { type: String, required: true },
    slug: String,
    name: { type: String, required: true },
    variantLabel: String,
    image: String,
    unitPrice: { type: Number, required: true },
    quantity: { type: Number, required: true, min: 1 },
    lineTotal: { type: Number, required: true },
  },
  { _id: false }
);

const addressSchema = new Schema(
  {
    firstName: { type: String, required: true },
    lastName: { type: String, required: true },
    line1: { type: String, required: true },
    city: { type: String, required: true },
    governorate: { type: String, required: true },
    postalCode: { type: String, required: true },
    phone: { type: String, required: true },
  },
  { _id: false }
);

const orderSchema = new Schema(
  {
    number: { type: String, unique: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    items: { type: [orderItemSchema], validate: (v) => v.length > 0 },
    shippingAddress: { type: addressSchema, required: true },
    shippingMethod: {
      code: { type: String, required: true },
      label: { type: String, required: true },
      price: { type: Number, required: true },
    },
    subtotal: { type: Number, required: true },
    shippingTotal: { type: Number, required: true },
    total: { type: Number, required: true },
    vatIncluded: { type: Number, required: true },
    currency: { type: String, default: 'TND' },
    /** What was actually charged at Stripe (may differ from TND in the EUR fallback). */
    charge: { amount: Number, currency: String },
    stripePaymentIntentId: { type: String, index: true },
    status: { type: String, enum: ORDER_STATUSES, default: 'pending', index: true },
    paidAt: Date,
    failureReason: String,
    /** Problems met while decrementing stock after payment (oversold item…), for back-office follow-up. */
    fulfillmentIssues: { type: [String], default: [] },
    cartRef: { type: Schema.Types.ObjectId, ref: 'Cart' },
    /** Secret that lets a guest open their own order page. Never returned in listings. */
    accessToken: { type: String, select: false },
  },
  { timestamps: true }
);

orderSchema.pre('validate', function assignIdentifiers(next) {
  if (!this.number) {
    const d = new Date();
    const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    this.number = `QRT-${ymd}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  }
  if (!this.accessToken) this.accessToken = crypto.randomBytes(24).toString('hex');
  next();
});

module.exports = model('Order', orderSchema);
module.exports.ORDER_STATUSES = ORDER_STATUSES;
