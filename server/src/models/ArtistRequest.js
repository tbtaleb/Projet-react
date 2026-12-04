import mongoose from 'mongoose'

const artistRequestSchema = new mongoose.Schema(
  {
    requestedArtist: {
      type: String,
      trim: true,
      default: '',
    },
    requestedAlbum: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: ['new', 'reviewing', 'completed', 'declined'],
      default: 'new',
    },
  },
  { timestamps: true },
)

export const ArtistRequest = mongoose.model('ArtistRequest', artistRequestSchema)
