export type Genre = {
  id: string
  name: string
  slug: string
}

export type Poster = {
  id: string
  title: string
  artist: string
  album: string
  song: string
  genre: Genre
  size: 'A3' | 'A4'
  priceMillimes: number
  imageUrl: string | null
}

export type Pack = {
  id: string
  title: string
  description: string
  posters: Poster[]
  priceMillimes: number
  includesFreeStickers: boolean
}

export type CartItem = {
  type: 'poster' | 'pack'
  itemId: string
  quantity: number
}

export type CustomerDetails = {
  name: string
  phone: string
  address: string
}

export type PurchaseStatus =
  | 'pending_payment'
  | 'confirmed'
  | 'preparing'
  | 'shipped'
  | 'completed'
  | 'cancelled'
export type PaymentStatus = 'offline' | 'pending' | 'paid' | 'expired' | 'failed'

export type Purchase = {
  id: string
  customer: CustomerDetails
  items: Array<{
    type: 'poster' | 'pack'
    itemId: string
    title: string
    quantity: number
    unitPriceMillimes: number
    posters: Array<{
      title: string
      genreName: string
      genreSlug: string
      size: 'A3' | 'A4'
      priceMillimes: number
      quantity: number
    }>
  }>
  totalMillimes: number
  status: PurchaseStatus
  paymentStatus: PaymentStatus
  stripeAmountCents: number | null
  stripeCurrency: 'usd' | null
  createdAt: string
}

export type ArtistRequest = {
  id: string
  requestedArtist: string
  requestedAlbum: string
  status: 'new' | 'reviewing' | 'completed' | 'declined'
  createdAt: string
}

export type DashboardStats = {
  paidOrders: number
  cancelledOrders: number
  revenueMillimes: number
  genreSales: Array<{ genre: string; postersSold: number }>
}

export type DashboardUser = {
  id: string
  name: string
  email: string
  role: 'admin' | 'staff'
  isActive: boolean
}
