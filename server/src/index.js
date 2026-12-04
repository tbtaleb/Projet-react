import cookieParser from 'cookie-parser'
import express from 'express'
import { randomUUID } from 'node:crypto'
import { mkdir, unlink, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { rateLimit } from 'express-rate-limit'
import multer from 'multer'
import mongoose from 'mongoose'
import path from 'node:path'
import Stripe from 'stripe'
import {
  ensureInitialAdmin,
  loginAdmin,
  logoutAdmin,
  requireAdmin,
  requireStaff,
  serializeUser,
} from './adminAuth.js'
import { createClientCorsMiddleware } from './cors.js'
import { connectDatabase } from './database.js'
import { ArtistRequest } from './models/ArtistRequest.js'
import { Genre } from './models/Genre.js'
import { Pack } from './models/Pack.js'
import { Purchase } from './models/Purchase.js'
import { Product } from './models/Product.js'
import { User } from './models/User.js'
import { hashPassword } from './passwords.js'
import {
  stripeTestConfigurationError,
  testUsdCentsFromMillimes,
} from './stripeTestPayments.js'

const app = express()
const port = Number(process.env.PORT || 4000)
app.use(createClientCorsMiddleware(process.env.CLIENT_URL || 'http://localhost:5173'))
const uploadDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../uploads')
const pricesBySize = { A3: 8000, A4: 4000 }
const extensionsByMimeType = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
}
const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_request, file, callback) => {
    if (!extensionsByMimeType[file.mimetype]) {
      callback(new Error('Upload a PNG, JPEG, or WebP image.'))
      return
    }
    callback(null, true)
  },
})
const adminLoginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many sign-in attempts. Try again later.' },
})
const checkoutSessionLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many checkout attempts. Try again later.' },
})

app.post('/api/payments/webhook', express.raw({ type: 'application/json' }), async (request, response) => {
  const secretKey = process.env.STRIPE_SECRET_KEY
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET
  const configurationError = stripeTestConfigurationError(secretKey, webhookSecret)
  if (configurationError) {
    response.status(503).json({ error: configurationError })
    return
  }

  const stripe = new Stripe(secretKey)
  let event
  try {
    event = stripe.webhooks.constructEvent(
      request.body,
      request.headers['stripe-signature'],
      webhookSecret,
    )
  } catch {
    response.status(400).json({ error: 'Invalid Stripe webhook signature.' })
    return
  }
  if (event.livemode) {
    response.status(400).json({ error: 'Live Stripe events are not accepted by this test-mode integration.' })
    return
  }

  const session = event.data.object
  const purchaseId = session.metadata?.purchaseId
  if (
    ![
      'checkout.session.completed',
      'checkout.session.async_payment_succeeded',
      'checkout.session.async_payment_failed',
      'checkout.session.expired',
    ].includes(event.type) ||
    typeof purchaseId !== 'string' ||
    !mongoose.isValidObjectId(purchaseId)
  ) {
    response.json({ received: true })
    return
  }

  let update
  if (
    (event.type === 'checkout.session.completed' ||
      event.type === 'checkout.session.async_payment_succeeded') &&
    session.payment_status === 'paid'
  ) {
    update = { paymentStatus: 'paid', status: 'confirmed' }
  } else if (event.type === 'checkout.session.expired') {
    update = { paymentStatus: 'expired' }
  } else if (event.type === 'checkout.session.async_payment_failed') {
    update = { paymentStatus: 'failed' }
  }

  if (update) {
    const purchase = await Purchase.findOneAndUpdate(
      {
        _id: purchaseId,
        stripeSessionId: session.id,
        paymentStatus: 'pending',
      },
      { $set: update },
      { returnDocument: 'after', runValidators: true },
    )
    if (!purchase && !await Purchase.exists({ _id: purchaseId, stripeSessionId: session.id })) {
      console.error(`Stripe event ${event.id} references an unknown Nerdvana purchase.`)
    }
  }
  response.json({ received: true })
})

app.use(express.json())
app.use(cookieParser())
app.use('/uploads', express.static(uploadDirectory))

function slugify(value) {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function serializePoster(product) {
  return {
    id: product._id.toString(),
    title: product.title,
    artist: product.artist ?? '',
    album: product.album ?? '',
    song: product.song ?? '',
    genre: {
      id: product.genre._id.toString(),
      name: product.genre.name,
      slug: product.genre.slug,
    },
    size: product.size,
    priceMillimes: product.priceMillimes,
    imageUrl: product.imageUrl,
  }
}

function serializePack(pack) {
  const posters = pack.posters.map(serializePoster)
  return {
    id: pack._id.toString(),
    title: pack.title,
    description: pack.description,
    posters,
    priceMillimes: posters.reduce((total, poster) => total + poster.priceMillimes, 0),
    includesFreeStickers: true,
  }
}

function serializePurchase(purchase) {
  return {
    id: purchase._id.toString(),
    customer: purchase.customer,
    items: purchase.items.map((item) => ({
      type: item.type,
      itemId: item.itemId.toString(),
      title: item.title,
      quantity: item.quantity,
      unitPriceMillimes: item.unitPriceMillimes,
      posters: item.posters,
    })),
    totalMillimes: purchase.totalMillimes,
    status: purchase.status,
    paymentStatus: purchase.paymentStatus ?? 'offline',
    stripeAmountCents: purchase.stripeAmountCents ?? null,
    stripeCurrency: purchase.stripeCurrency ?? null,
    createdAt: purchase.createdAt,
  }
}

function serializeArtistRequest(artistRequest) {
  return {
    id: artistRequest._id.toString(),
    requestedArtist: artistRequest.requestedArtist,
    requestedAlbum: artistRequest.requestedAlbum,
    status: artistRequest.status,
    createdAt: artistRequest.createdAt,
  }
}

function snapshotPoster(poster) {
  return {
    title: poster.title,
    genreName: poster.genre.name,
    genreSlug: poster.genre.slug,
    size: poster.size,
    priceMillimes: poster.priceMillimes,
    quantity: 1,
  }
}

async function buildPurchaseData(body) {
  const { customer, items: requestedItems } = body ?? {}
  const name = typeof customer?.name === 'string' ? customer.name.trim() : ''
  const phone = typeof customer?.phone === 'string' ? customer.phone.trim() : ''
  const address = typeof customer?.address === 'string' ? customer.address.trim() : ''
  if (
    name.length < 2 || name.length > 120 ||
    phone.length > 30 || phone.replace(/\D/g, '').length < 7 ||
    address.length < 4 || address.length > 500
  ) {
    return { error: 'Enter a name, valid phone number, and delivery address.' }
  }
  if (
    !Array.isArray(requestedItems) ||
    requestedItems.length < 1 ||
    requestedItems.length > 50 ||
    !requestedItems.every((item) =>
      item &&
      ['poster', 'pack'].includes(item.type) &&
      typeof item.itemId === 'string' &&
      mongoose.isValidObjectId(item.itemId) &&
      Number.isSafeInteger(item.quantity) &&
      item.quantity >= 1 &&
      item.quantity <= 99,
    )
  ) {
    return { error: 'Your bag contains invalid items or quantities.' }
  }

  const requestedPosterIds = requestedItems
    .filter((item) => item.type === 'poster')
    .map((item) => item.itemId)
  const requestedPackIds = requestedItems
    .filter((item) => item.type === 'pack')
    .map((item) => item.itemId)
  const [products, packs] = await Promise.all([
    Product.find({ _id: { $in: requestedPosterIds }, genre: { $type: 'objectId' } })
      .populate('genre', 'name slug'),
    Pack.find({ _id: { $in: requestedPackIds } }).populate({
      path: 'posters',
      populate: { path: 'genre', select: 'name slug' },
    }),
  ])
  const productsById = new Map(products.map((product) => [product._id.toString(), product]))
  const packsById = new Map(packs.map((pack) => [pack._id.toString(), pack]))
  const purchaseItems = []

  for (const item of requestedItems) {
    if (item.type === 'poster') {
      const poster = productsById.get(item.itemId)
      if (!poster) {
        return { error: 'One or more posters are no longer available.' }
      }
      purchaseItems.push({
        type: 'poster',
        itemId: poster._id,
        title: poster.title,
        quantity: item.quantity,
        unitPriceMillimes: poster.priceMillimes,
        posters: [snapshotPoster(poster)],
      })
      continue
    }

    const pack = packsById.get(item.itemId)
    if (!pack || pack.posters.length < 1 || pack.posters.some((poster) => !poster.genre)) {
      return { error: 'One or more packs are no longer available.' }
    }
    const packPosters = pack.posters.map(snapshotPoster)
    purchaseItems.push({
      type: 'pack',
      itemId: pack._id,
      title: pack.title,
      quantity: item.quantity,
      unitPriceMillimes: packPosters.reduce((total, poster) => total + poster.priceMillimes, 0),
      posters: packPosters,
    })
  }

  return {
    data: {
      customer: { name, phone, address },
      items: purchaseItems,
      totalMillimes: purchaseItems.reduce(
        (total, item) => total + item.unitPriceMillimes * item.quantity,
        0,
      ),
    },
  }
}

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok' })
})

app.get('/api/genres', async (_request, response) => {
  const genres = await Genre.find().sort({ name: 1 }).lean()
  response.json(genres.map(({ _id, name, slug }) => ({ id: _id.toString(), name, slug })))
})

app.get('/api/products', async (_request, response) => {
  const products = await Product.find({
    title: { $exists: true },
    genre: { $type: 'objectId' },
  })
    .populate('genre', 'name slug')
    .sort({ createdAt: -1 })

  response.json(products.map(serializePoster))
})

app.get('/api/packs', async (_request, response) => {
  const packs = await Pack.find()
    .populate({
      path: 'posters',
      populate: { path: 'genre', select: 'name slug' },
    })
    .sort({ createdAt: -1 })

  response.json(packs.map(serializePack))
})

app.post('/api/admin/login', adminLoginLimit, loginAdmin)

app.get('/api/admin/session', requireStaff, (request, response) => {
  response.json(request.user)
})

app.post('/api/admin/logout', logoutAdmin)

app.post('/api/payments/checkout-session', checkoutSessionLimit, async (request, response) => {
  const secretKey = process.env.STRIPE_SECRET_KEY
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET
  const configurationError = stripeTestConfigurationError(secretKey, webhookSecret)
  if (configurationError) {
    response.status(503).json({ error: configurationError })
    return
  }

  const result = await buildPurchaseData(request.body)
  if (result.error) {
    response.status(400).json({ error: result.error })
    return
  }

  const dinarsPerUsd = Number(process.env.STRIPE_TEST_DINARS_PER_USD || 3)
  const amountCents = testUsdCentsFromMillimes(result.data.totalMillimes, dinarsPerUsd)
  if (amountCents < 50) {
    response.status(400).json({ error: 'The order total is below Stripe’s minimum test payment.' })
    return
  }

  let clientOrigin
  let stripe
  try {
    const clientUrl = new URL(process.env.CLIENT_URL || 'http://localhost:5173')
    if (!['http:', 'https:'].includes(clientUrl.protocol)) {
      throw new Error('CLIENT_URL must use HTTP or HTTPS.')
    }
    clientOrigin = clientUrl.origin
    stripe = new Stripe(secretKey)
  } catch {
    response.status(503).json({ error: 'Stripe checkout configuration is invalid. Check CLIENT_URL and STRIPE_SECRET_KEY.' })
    return
  }

  const purchase = await Purchase.create({
    ...result.data,
    status: 'pending_payment',
    paymentStatus: 'pending',
    stripeAmountCents: amountCents,
    stripeCurrency: 'usd',
  })
  const lineDescription = purchase.items
    .map((item) => `${item.quantity} × ${item.title}`)
    .join(', ')
    .slice(0, 500)

  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: 'usd',
            product_data: {
              name: 'Nerdvana order',
              description: lineDescription,
            },
            unit_amount: amountCents,
          },
          quantity: 1,
        },
      ],
      client_reference_id: purchase._id.toString(),
      metadata: { purchaseId: purchase._id.toString() },
      success_url: `${clientOrigin}/?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${clientOrigin}/?checkout=cancelled`,
    }, { idempotencyKey: `nerdvana-purchase-${purchase._id}` })

    if (!session.url) {
      throw new Error('Stripe did not return a Checkout URL.')
    }
    purchase.stripeSessionId = session.id
    await purchase.save()
    response.status(201).json({ checkoutUrl: session.url })
  } catch (error) {
    await Purchase.updateOne(
      { _id: purchase._id, paymentStatus: 'pending' },
      { $set: { paymentStatus: 'failed' } },
    )
    throw error
  }
})

app.get('/api/payments/sessions/:sessionId', async (request, response) => {
  const sessionId = request.params.sessionId
  if (typeof sessionId !== 'string' || sessionId.length > 255) {
    response.status(400).json({ error: 'A valid Stripe Checkout session ID is required.' })
    return
  }
  const purchase = await Purchase.findOne({ stripeSessionId: sessionId }).select('_id paymentStatus')
  if (!purchase) {
    response.status(404).json({ error: 'Checkout session not found.' })
    return
  }
  response.json({
    purchaseId: purchase._id.toString(),
    paymentStatus: purchase.paymentStatus,
  })
})

app.post('/api/purchases', (_request, response) => {
  response.status(410).json({ error: 'Use Stripe Checkout to submit a purchase.' })
})

app.post('/api/requests', async (request, response) => {
  const requestedArtist =
    typeof request.body?.requestedArtist === 'string' ? request.body.requestedArtist.trim() : ''
  const requestedAlbum =
    typeof request.body?.requestedAlbum === 'string' ? request.body.requestedAlbum.trim() : ''
  if (
    (!requestedArtist && !requestedAlbum) ||
    requestedArtist.length > 120 ||
    requestedAlbum.length > 120
  ) {
    response.status(400).json({ error: 'Enter an artist, an album, or both (up to 120 characters each).' })
    return
  }

  const artistRequest = await ArtistRequest.create({ requestedArtist, requestedAlbum })
  response.status(201).json(serializeArtistRequest(artistRequest))
})

app.get('/api/admin/purchases', requireStaff, async (_request, response) => {
  const purchases = await Purchase.find().sort({ createdAt: -1 }).limit(100).lean()
  response.json(purchases.map(serializePurchase))
})

app.patch('/api/admin/purchases/:id', requireStaff, async (request, response) => {
  const statuses = ['confirmed', 'preparing', 'shipped', 'completed', 'cancelled']
  if (!mongoose.isValidObjectId(request.params.id) || !statuses.includes(request.body?.status)) {
    response.status(400).json({ error: 'Choose a valid purchase status.' })
    return
  }

  const purchase = await Purchase.findById(request.params.id)
  if (!purchase) {
    response.status(404).json({ error: 'Purchase not found.' })
    return
  }
  if (
    ['pending', 'expired', 'failed'].includes(purchase.paymentStatus) ||
    (purchase.paymentStatus === 'paid' && request.body.status === 'cancelled')
  ) {
    response.status(409).json({
      error: purchase.paymentStatus === 'paid'
        ? 'Refunds are not handled by this test-mode checkout.'
        : 'An order cannot enter fulfillment until Stripe confirms payment.',
    })
    return
  }
  purchase.status = request.body.status
  await purchase.save()
  response.json(serializePurchase(purchase))
})

app.get('/api/admin/requests', requireStaff, async (_request, response) => {
  const requests = await ArtistRequest.find().sort({ createdAt: -1 }).limit(100).lean()
  response.json(requests.map(serializeArtistRequest))
})

app.patch('/api/admin/requests/:id', requireStaff, async (request, response) => {
  const statuses = ['new', 'reviewing', 'completed', 'declined']
  if (!mongoose.isValidObjectId(request.params.id) || !statuses.includes(request.body?.status)) {
    response.status(400).json({ error: 'Choose a valid request status.' })
    return
  }

  const artistRequest = await ArtistRequest.findByIdAndUpdate(
    request.params.id,
    { status: request.body.status },
    { returnDocument: 'after', runValidators: true },
  )
  if (!artistRequest) {
    response.status(404).json({ error: 'Artist/album request not found.' })
    return
  }
  response.json(serializeArtistRequest(artistRequest))
})

app.get('/api/admin/analytics', requireStaff, async (_request, response) => {
  const [summary, cancelledOrders, genreSales] = await Promise.all([
    Purchase.aggregate([
      { $match: { paymentStatus: 'paid', status: { $ne: 'cancelled' } } },
      {
        $group: {
          _id: null,
          paidOrders: { $sum: 1 },
          revenueMillimes: { $sum: '$totalMillimes' },
        },
      },
    ]),
    Purchase.countDocuments({ status: 'cancelled' }),
    Purchase.aggregate([
      { $match: { paymentStatus: 'paid', status: { $ne: 'cancelled' } } },
      { $unwind: '$items' },
      { $unwind: '$items.posters' },
      {
        $group: {
          _id: '$items.posters.genreName',
          postersSold: {
            $sum: { $multiply: ['$items.quantity', '$items.posters.quantity'] },
          },
        },
      },
      { $sort: { postersSold: -1, _id: 1 } },
      { $project: { _id: 0, genre: '$_id', postersSold: 1 } },
    ]),
  ])
  response.json({
    paidOrders: summary[0]?.paidOrders ?? 0,
    cancelledOrders,
    revenueMillimes: summary[0]?.revenueMillimes ?? 0,
    genreSales,
  })
})

app.get('/api/admin/users', requireAdmin, async (_request, response) => {
  const users = await User.find().sort({ createdAt: 1 })
  response.json(users.map(serializeUser))
})

app.post('/api/admin/users', requireAdmin, async (request, response) => {
  const name = typeof request.body?.name === 'string' ? request.body.name.trim() : ''
  const email = typeof request.body?.email === 'string' ? request.body.email.trim().toLowerCase() : ''
  const password = request.body?.password
  const role = request.body?.role
  if (
    name.length < 2 ||
    name.length > 120 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    typeof password !== 'string' ||
    password.length < 10 ||
    !['admin', 'staff'].includes(role)
  ) {
    response.status(400).json({
      error: 'Enter a name, valid email, password of at least 10 characters, and valid role.',
    })
    return
  }

  const user = await User.create({
    name,
    email,
    passwordHash: hashPassword(password),
    role,
  })
  response.status(201).json(serializeUser(user))
})

app.patch('/api/admin/users/:id', requireAdmin, async (request, response) => {
  const { role, isActive } = request.body ?? {}
  if (
    !mongoose.isValidObjectId(request.params.id) ||
    !['admin', 'staff'].includes(role) ||
    typeof isActive !== 'boolean'
  ) {
    response.status(400).json({ error: 'Choose a valid role and active status.' })
    return
  }

  const user = await User.findById(request.params.id)
  if (!user) {
    response.status(404).json({ error: 'User not found.' })
    return
  }
  if (user._id.toString() === request.user.id && (role !== 'admin' || !isActive)) {
    response.status(400).json({ error: 'You cannot deactivate or demote your own account.' })
    return
  }
  if (user.role === 'admin' && (role !== 'admin' || !isActive)) {
    const activeAdminCount = await User.countDocuments({ role: 'admin', isActive: true })
    if (activeAdminCount <= 1) {
      response.status(409).json({ error: 'At least one active admin account must remain.' })
      return
    }
  }

  user.role = role
  user.isActive = isActive
  await user.save()
  response.json(serializeUser(user))
})

app.post('/api/admin/genres', requireAdmin, async (request, response) => {
  const name = typeof request.body.name === 'string' ? request.body.name.trim() : ''
  const slug = slugify(name)
  if (!name || !slug) {
    response.status(400).json({ error: 'A valid genre name is required.' })
    return
  }

  const genre = await Genre.create({ name, slug })
  response.status(201).json({ id: genre._id.toString(), name: genre.name, slug: genre.slug })
})

app.post('/api/admin/products', requireAdmin, imageUpload.single('image'), async (request, response) => {
  const { title, artist, album, song, genreId, size } = request.body
  if (typeof title !== 'string' || !title.trim() || !mongoose.isValidObjectId(genreId)) {
    response.status(400).json({ error: 'A poster title and valid genre are required.' })
    return
  }
  if (!Object.hasOwn(pricesBySize, size)) {
    response.status(400).json({ error: 'Poster size must be A3 or A4.' })
    return
  }
  if (!request.file) {
    response.status(400).json({ error: 'Choose a poster image to upload.' })
    return
  }

  const genre = await Genre.findById(genreId)
  if (!genre) {
    response.status(400).json({ error: 'Choose an existing genre.' })
    return
  }

  const imageName = `${randomUUID()}${extensionsByMimeType[request.file.mimetype]}`
  const imagePath = path.join(uploadDirectory, imageName)
  await writeFile(imagePath, request.file.buffer, { flag: 'wx' })

  try {
    const product = await Product.create({
      id: `${slugify(title)}-${randomUUID().slice(0, 8)}`,
      title: title.trim(),
      artist: typeof artist === 'string' ? artist.trim() : '',
      album: typeof album === 'string' ? album.trim() : '',
      song: typeof song === 'string' ? song.trim() : '',
      genre: genre._id,
      size,
      priceMillimes: pricesBySize[size],
      imageUrl: `/uploads/${imageName}`,
    })
    await product.populate('genre', 'name slug')
    response.status(201).json(serializePoster(product))
  } catch (error) {
    await unlink(imagePath).catch((cleanupError) => {
      console.error('Could not remove an unused poster upload:', cleanupError)
    })
    throw error
  }
})

app.post('/api/admin/packs', requireAdmin, async (request, response) => {
  const title = typeof request.body.title === 'string' ? request.body.title.trim() : ''
  const description =
    typeof request.body.description === 'string' ? request.body.description.trim() : ''
  const posterIds = request.body.posterIds

  if (!title || !Array.isArray(posterIds) || posterIds.length < 1 || posterIds.length > 5) {
    response.status(400).json({ error: 'A pack needs a title and between one and five posters.' })
    return
  }
  if (
    !posterIds.every((id) => typeof id === 'string' && mongoose.isValidObjectId(id)) ||
    new Set(posterIds).size !== posterIds.length
  ) {
    response.status(400).json({ error: 'Choose up to five different valid posters.' })
    return
  }

  const posters = await Product.find({
    _id: { $in: posterIds },
    genre: { $type: 'objectId' },
  }).select('_id')
  if (posters.length !== posterIds.length) {
    response.status(400).json({ error: 'One or more selected posters could not be found.' })
    return
  }

  const pack = await Pack.create({
    title,
    description,
    posters: posterIds,
  })
  const populatedPack = await pack.populate({
    path: 'posters',
    populate: { path: 'genre', select: 'name slug' },
  })
  response.status(201).json(serializePack(populatedPack))
})

app.use((error, _request, response, next) => {
  if (response.headersSent) {
    return next(error)
  }
  if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
    response.status(413).json({ error: 'Poster images must be 5 MB or smaller.' })
    return
  }
  if (error.message === 'Upload a PNG, JPEG, or WebP image.') {
    response.status(400).json({ error: error.message })
    return
  }
  if (error.code === 11000) {
    response.status(409).json({ error: 'A record with that value already exists.' })
    return
  }
  if (error.name === 'ValidationError' || error.name === 'CastError') {
    response.status(400).json({ error: error.message })
    return
  }

  console.error('Unhandled API error:', error)
  response.status(500).json({ error: 'The request could not be completed.' })
})

async function startServer() {
  await connectDatabase()
  await ensureInitialAdmin()
  await mkdir(uploadDirectory, { recursive: true })
  app.listen(port, () => {
    console.log(`Nerdvana API listening on http://localhost:${port}`)
  })
}

startServer().catch((error) => {
  console.error('Failed to start Nerdvana API:', error)
  process.exitCode = 1
})
