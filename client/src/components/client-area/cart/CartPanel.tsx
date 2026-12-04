import { useState, type FormEvent } from 'react'
import type { CartItem, CustomerDetails, Pack, Poster } from '../../../type'
import { apiRequest } from '../../shared/api'
import { formatPrice } from '../../shared/formatPrice'

type Props = {
  cart: CartItem[]
  cartError: string
  cartOpen: boolean
  cartLoaded: boolean
  cartSubtotal: number
  getCartListing: (item: CartItem) => Poster | Pack | null
  onChangeQuantity: (item: CartItem, change: number) => void
  onCheckout: (checkoutUrl: string) => void
  onClearCart: () => void
  onRemove: (item: CartItem) => void
  onToggle: () => void
}

function CartPanel({
  cart,
  cartError,
  cartOpen,
  cartLoaded,
  cartSubtotal,
  getCartListing,
  onChangeQuantity,
  onCheckout,
  onClearCart,
  onRemove,
  onToggle,
}: Props) {
  const [customer, setCustomer] = useState<CustomerDetails>({ name: '', phone: '', address: '' })
  const [submitting, setSubmitting] = useState(false)
  const [checkoutError, setCheckoutError] = useState('')
  const cartCount = cart.reduce((count, item) => count + item.quantity, 0)

  async function startCheckout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setCheckoutError('')
    setSubmitting(true)
    try {
      const session = await apiRequest<{ checkoutUrl: string }>('/api/payments/checkout-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customer, items: cart }),
      })
      onCheckout(session.checkoutUrl)
    } catch (requestError) {
      setCheckoutError(
        requestError instanceof Error ? requestError.message : 'Could not start test checkout.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="bag-anchor">
      <button
        className="bag-button"
        type="button"
        aria-label={`Shopping bag, ${cartCount} ${cartCount === 1 ? 'item' : 'items'}`}
        aria-expanded={cartOpen}
        aria-controls="cart-panel"
        disabled={!cartLoaded}
        onClick={onToggle}
      >
        <span className="bag-button__icon" aria-hidden="true">✳</span>
        <span>Bag</span>
        <span className="bag-button__count">{cartCount}</span>
      </button>
      {cartOpen && (
        <aside className="cart-panel" id="cart-panel" aria-label="Shopping bag">
          <div className="cart-panel__heading">
            <h2>Your bag <span>({cartCount})</span></h2>
            <button className="cart-panel__close" type="button" aria-label="Close shopping bag" onClick={onToggle}>
              ×
            </button>
          </div>
          {cartError && (
            <div className="cart-storage-error" role="alert">
              <p>{cartError}</p>
              <button type="button" onClick={onClearCart}>Clear saved cart and start fresh</button>
            </div>
          )}
          {cart.length === 0 ? (
            <p className="cart-empty">Your bag is waiting for a little wonder.</p>
          ) : (
            <>
              <ul className="cart-items">
                {cart.map((item) => {
                  const listing = getCartListing(item)
                  return (
                    <li className="cart-item" key={`${item.type}-${item.itemId}`}>
                      <div className="cart-item__details">
                        <h3>{listing?.title ?? 'Unavailable item'}</h3>
                        <span>
                          {listing ? formatPrice(listing.priceMillimes) : 'No longer available'}
                        </span>
                      </div>
                      <div className="cart-item__actions">
                        <div className="quantity-control" aria-label="Quantity">
                          <button
                            type="button"
                            aria-label={`Decrease ${listing?.title ?? 'item'} quantity`}
                            disabled={item.quantity <= 1}
                            onClick={() => onChangeQuantity(item, -1)}
                          >
                            −
                          </button>
                          <span>{item.quantity}</span>
                          <button
                            type="button"
                            aria-label={`Increase ${listing?.title ?? 'item'} quantity`}
                            disabled={item.quantity >= 99}
                            onClick={() => onChangeQuantity(item, 1)}
                          >
                            +
                          </button>
                        </div>
                        <button className="remove-button" type="button" onClick={() => onRemove(item)}>
                          Remove
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
              <div className="cart-subtotal">
                <span>Subtotal</span>
                <strong>{formatPrice(cartSubtotal)}</strong>
              </div>
              <p className="cart-note">
                Test mode only: Stripe displays USD using the demo rate 1 USD = 3 DT. No real payment is made.
              </p>
              <form className="checkout-form" onSubmit={(event) => void startCheckout(event)}>
                <label>
                  Name
                  <input
                    autoComplete="name"
                    maxLength={120}
                    required
                    value={customer.name}
                    onChange={(event) => setCustomer({ ...customer, name: event.target.value })}
                  />
                </label>
                <label>
                  Phone
                  <input
                    type="tel"
                    autoComplete="tel"
                    maxLength={30}
                    required
                    value={customer.phone}
                    onChange={(event) => setCustomer({ ...customer, phone: event.target.value })}
                  />
                </label>
                <label>
                  Delivery address
                  <textarea
                    autoComplete="street-address"
                    maxLength={500}
                    required
                    rows={2}
                    value={customer.address}
                    onChange={(event) => setCustomer({ ...customer, address: event.target.value })}
                  />
                </label>
                {checkoutError && <p className="admin-alert" role="alert">{checkoutError}</p>}
                <button className="admin-submit" type="submit" disabled={submitting || Boolean(cartError)}>
                  {submitting ? 'Opening secure checkout…' : 'Pay with card (test mode)'}
                </button>
              </form>
            </>
          )}
        </aside>
      )}
    </div>
  )
}

export default CartPanel
