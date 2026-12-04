import mongoose from 'mongoose'

const purchasePosterSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    genreName: { type: String, required: true },
    genreSlug: { type: String, required: true },
    size: { type: String, required: true, enum: ['A3', 'A4'] },
    priceMillimes: { type: Number, required: true, min: 1 },
    quantity: { type: Number, required: true, min: 1 },
  },
  { _id: false },
)

const purchaseItemSchema = new mongoose.Schema(
  {
    type: { type: String, required: true, enum: ['poster', 'pack'] },
    itemId: { type: mongoose.Schema.Types.ObjectId, required: true },
    title: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPriceMillimes: { type: Number, required: true, min: 1 },
    posters: { type: [purchasePosterSchema], required: true },
  },
  { _id: false },
)

const purchaseSchema = new mongoose.Schema(
  {
    customer: {
      name: { type: String, required: true, trim: true },
      phone: { type: String, required: true, trim: true },
      address: { type: String, required: true, trim: true },
    },
    items: {
      type: [purchaseItemSchema],
      required: true,
      validate: {
        validator: (items) => items.length > 0,
        message: 'A purchase must contain at least one item.',
      },
    },
    totalMillimes: { type: Number, required: true, min: 1 },
    status: {
      type: String,
      enum: ['pending_payment', 'confirmed', 'preparing', 'shipped', 'completed', 'cancelled'],
      default: 'confirmed',
    },
    paymentStatus: {
      type: String,
      enum: ['offline', 'pending', 'paid', 'expired', 'failed'],
      default: 'offline',
      required: true,
    },
    stripeAmountCents: { type: Number, min: 1 },
    stripeCurrency: { type: String, enum: ['usd'], lowercase: true },
    stripeSessionId: { type: String, unique: true, sparse: true },
  },
  { timestamps: true },
)

export const Purchase = mongoose.model('Purchase', purchaseSchema)
