import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Genre, Poster } from '../../type'
import Storefront from './Storefront'

const fetchMock = vi.fn<typeof fetch>()
const cartStorageKey = 'nerdvana.cart.v2'
const genres: Genre[] = [
  { id: 'genre-alt', name: 'Alternative', slug: 'alternative' },
  { id: 'genre-rock', name: 'Rock', slug: 'rock' },
]
const posters: Poster[] = [
  {
    id: 'poster-1',
    title: 'Neon Dreams',
    artist: 'Echo',
    album: 'Night Drive',
    song: '',
    genre: genres[0],
    size: 'A3',
    priceMillimes: 8000,
    imageUrl: null,
  },
  {
    id: 'poster-2',
    title: 'Blue Horizon',
    artist: 'The Satellites',
    album: 'Open Sky',
    song: '',
    genre: genres[1],
    size: 'A4',
    priceMillimes: 4000,
    imageUrl: null,
  },
]

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function configureFetch(paymentStatus: 'offline' | 'pending' | 'paid' | 'expired' | 'failed' = 'pending') {
  fetchMock.mockImplementation(async (input) => {
    const url = String(input)
    if (url === '/api/genres') return jsonResponse(genres)
    if (url === '/api/products') return jsonResponse(posters)
    if (url === '/api/packs') return jsonResponse([])
    if (url.startsWith('/api/payments/sessions/')) {
      return jsonResponse({ purchaseId: 'purchase-12345678', paymentStatus })
    }
    return jsonResponse({ error: 'Not found.' }, 404)
  })
}

describe('Storefront', () => {
  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
    localStorage.clear()
    window.history.replaceState({}, '', '/')
    configureFetch()
  })

  it('filters catalog posters by genre', async () => {
    const user = userEvent.setup()
    render(<Storefront />)

    expect(await screen.findByRole('heading', { name: 'Neon Dreams' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Blue Horizon' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Alternative' }))

    expect(screen.getByRole('heading', { name: 'Neon Dreams' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Blue Horizon' })).not.toBeInTheDocument()
  })

  it('saves the cart and restores it after remounting', async () => {
    const user = userEvent.setup()
    const firstRender = render(<Storefront />)
    const addButtons = await screen.findAllByRole('button', { name: 'Add poster to bag' })

    await user.click(addButtons[0])
    await waitFor(() => {
      expect(JSON.parse(localStorage.getItem(cartStorageKey) ?? '[]')).toEqual([
        { type: 'poster', itemId: 'poster-1', quantity: 1 },
      ])
    })
    firstRender.unmount()

    render(<Storefront />)
    const bagButton = await screen.findByRole('button', { name: 'Shopping bag, 1 item' })
    await user.click(bagButton)

    const cartPanel = screen.getByRole('complementary', { name: 'Shopping bag' })
    expect(within(cartPanel).getByRole('heading', { name: /Your bag/ })).toBeInTheDocument()
    expect(within(cartPanel).getByText('Neon Dreams')).toBeInTheDocument()
  })

  it('clears the saved cart only after the backend reports a paid checkout', async () => {
    localStorage.setItem(cartStorageKey, JSON.stringify([
      { type: 'poster', itemId: 'poster-1', quantity: 1 },
    ]))
    configureFetch('paid')
    window.history.replaceState({}, '', '/?checkout=success&session_id=cs_test_123')

    render(<Storefront />)

    expect(await screen.findByText(/Stripe test payment confirmed/)).toBeInTheDocument()
    await waitFor(() => {
      expect(JSON.parse(localStorage.getItem(cartStorageKey) ?? '[]')).toEqual([])
    })
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/payments/sessions/cs_test_123',
      expect.objectContaining({ credentials: 'include' }),
    )
  })
})
