import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CartItem, Poster } from '../../../type'
import CartPanel from './CartPanel'

const fetchMock = vi.fn<typeof fetch>()
const checkoutUrl = 'https://checkout.stripe.test/session'
const poster: Poster = {
  id: 'poster-1',
  title: 'Neon Dreams',
  artist: 'Echo',
  album: 'Night Drive',
  song: '',
  genre: { id: 'genre-alt', name: 'Alternative', slug: 'alternative' },
  size: 'A3',
  priceMillimes: 8000,
  imageUrl: null,
}
const cart: CartItem[] = [{ type: 'poster', itemId: poster.id, quantity: 1 }]

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function renderCart(onCheckout = vi.fn()) {
  return render(
    <CartPanel
      cart={cart}
      cartError=""
      cartOpen
      cartLoaded
      cartSubtotal={poster.priceMillimes}
      getCartListing={() => poster}
      onChangeQuantity={vi.fn()}
      onCheckout={onCheckout}
      onClearCart={vi.fn()}
      onRemove={vi.fn()}
      onToggle={vi.fn()}
    />,
  )
}

describe('CartPanel', () => {
  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })

  it('creates a checkout session with customer and cart data, then redirects', async () => {
    const user = userEvent.setup()
    const onCheckout = vi.fn()
    fetchMock.mockResolvedValue(jsonResponse({ checkoutUrl }))
    renderCart(onCheckout)

    await user.type(screen.getByLabelText('Name'), 'Alex Example')
    await user.type(screen.getByLabelText('Phone'), '123456789')
    await user.type(screen.getByLabelText('Delivery address'), '10 Music Street')
    await user.click(screen.getByRole('button', { name: 'Pay with card (test mode)' }))

    await waitFor(() => expect(onCheckout).toHaveBeenCalledWith(checkoutUrl))
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/payments/checkout-session',
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        body: JSON.stringify({
          customer: {
            name: 'Alex Example',
            phone: '123456789',
            address: '10 Music Street',
          },
          items: cart,
        }),
      }),
    )
  })

  it('shows checkout errors without clearing the cart or navigating away', async () => {
    const user = userEvent.setup()
    const onCheckout = vi.fn()
    fetchMock.mockResolvedValue(jsonResponse({ error: 'Stripe test checkout is not configured.' }, 503))
    renderCart(onCheckout)

    await user.type(screen.getByLabelText('Name'), 'Alex Example')
    await user.type(screen.getByLabelText('Phone'), '123456789')
    await user.type(screen.getByLabelText('Delivery address'), '10 Music Street')
    await user.click(screen.getByRole('button', { name: 'Pay with card (test mode)' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Stripe test checkout is not configured.')
    expect(onCheckout).not.toHaveBeenCalled()
  })
})
