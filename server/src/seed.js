import mongoose from 'mongoose'
import { connectDatabase } from './database.js'
import { Genre } from './models/Genre.js'
import { Pack } from './models/Pack.js'
import { Product } from './models/Product.js'

const genreSeeds = [
  { name: 'Pop', slug: 'pop' },
  { name: 'Rock', slug: 'rock' },
  { name: 'Metal', slug: 'metal' },
  { name: 'Shoegaze', slug: 'shoegaze' },
]

const posterSeeds = [
  {
    id: 'demo-afterglow',
    title: 'Afterglow',
    artist: 'Neon Pilots',
    album: 'Night Frequency',
    song: 'Afterglow',
    genre: 'pop',
    size: 'A3',
  },
  {
    id: 'demo-streetlight-static',
    title: 'Streetlight Static',
    artist: 'The Side Streets',
    album: 'Long Way Home',
    song: 'Last Train',
    genre: 'rock',
    size: 'A4',
  },
  {
    id: 'demo-garden-of-sparks',
    title: 'Garden of Sparks',
    artist: 'Iron Bloom',
    album: 'Heavy Weather',
    song: 'Garden of Sparks',
    genre: 'metal',
    size: 'A3',
  },
  {
    id: 'demo-glass-horizon',
    title: 'Glass Horizon',
    artist: 'Velvet Static',
    album: 'Soft Signal',
    song: 'Glass Horizon',
    genre: 'shoegaze',
    size: 'A4',
  },
]

try {
  await connectDatabase()

  const genres = new Map()
  for (const genreSeed of genreSeeds) {
    const genre = await Genre.findOneAndUpdate(
      { slug: genreSeed.slug },
      { $setOnInsert: genreSeed },
      { upsert: true, returnDocument: 'after' },
    )
    genres.set(genre.slug, genre)
  }

  const posters = []
  for (const posterSeed of posterSeeds) {
    let poster = await Product.findOne({ id: posterSeed.id })
    if (!poster) {
      const { genre: genreSlug, ...posterDetails } = posterSeed
      poster = await Product.create({
        ...posterDetails,
        genre: genres.get(genreSlug)._id,
        priceMillimes: posterDetails.size === 'A3' ? 8000 : 4000,
      })
    }
    posters.push(poster)
  }

  const existingPack = await Pack.findOne({ title: 'First Encore' })
  if (!existingPack) {
    await Pack.create({
      title: 'First Encore',
      description: 'Four sounds, one little collection. Free stickers included.',
      posters: posters.map(({ _id }) => _id),
    })
  }

  console.log(`Catalog ready: ${genres.size} genres, ${posters.length} sample posters.`)
} catch (error) {
  console.error('Failed to seed the catalog:', error)
  process.exitCode = 1
} finally {
  await mongoose.disconnect()
}
