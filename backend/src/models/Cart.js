const { Schema, model } = require('mongoose');

const CART_TTL_DAYS = 7;

const cartItemSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    variantSku: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1, max: 99, validate: Number.isInteger },
  },
  { _id: false }
);

const cartSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    sessionId: { type: String, default: null },
    items: { type: [cartItemSchema], default: [] },
    /** Pending order created for this cart (reused while the customer is on the payment step). */
    pendingOrder: { type: Schema.Types.ObjectId, ref: 'Order', default: null },
    expiresAt: { type: Date, default: () => Cart.nextExpiry() },
  },
  { timestamps: true }
);

// MongoDB removes the document once `expiresAt` is reached.
cartSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
cartSchema.index({ sessionId: 1 }, { unique: true, partialFilterExpression: { sessionId: { $type: 'string' } } });
cartSchema.index({ user: 1 }, { unique: true, partialFilterExpression: { user: { $type: 'objectId' } } });

cartSchema.statics.nextExpiry = function nextExpiry() {
  return new Date(Date.now() + CART_TTL_DAYS * 24 * 60 * 60 * 1000);
};

cartSchema.methods.touch = function touch() {
  this.expiresAt = Cart.nextExpiry();
};

const Cart = model('Cart', cartSchema);
module.exports = Cart;
module.exports.CART_TTL_DAYS = CART_TTL_DAYS;
