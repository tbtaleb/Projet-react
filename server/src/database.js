import 'dotenv/config'
import mongoose from 'mongoose'

export async function connectDatabase() {
  const uri = process.env.MONGODB_URI
  if (!uri) {
    throw new Error('MONGODB_URI is required. Set it in server/.env before starting the API.')
  }

  await mongoose.connect(uri)
  console.log('Connected to MongoDB.')
}
