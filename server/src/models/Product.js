import mongoose from 'mongoose'

const productSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    artist: {
      type: String,
      trim: true,
    },
    album: {
      type: String,
      trim: true,
    },
    song: {
      type: String,
      trim: true,
    },
    genre: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Genre',
      required: true,
    },
    size: {
      type: String,
      required: true,
      enum: ['A3', 'A4'],
    },
    priceMillimes: {
      type: Number,
      required: true,
      min: 1,
    },
    imageUrl: {
      type: String,
      default: null,
    },
  },
  { timestamps: true },
)

productSchema.pre('validate', function setPriceFromSize() {
  this.priceMillimes = this.size === 'A3' ? 8000 : this.size === 'A4' ? 4000 : undefined
})

export const Product = mongoose.model('Product', productSchema)
