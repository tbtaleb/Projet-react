import mongoose from 'mongoose'

const packSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    posters: {
      type: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Product',
      }],
      required: true,
      validate: {
        validator: (posters) => posters.length > 0 && posters.length <= 5,
        message: 'A pack must contain between one and five posters.',
      },
    },
  },
  { timestamps: true },
)

export const Pack = mongoose.model('Pack', packSchema)
