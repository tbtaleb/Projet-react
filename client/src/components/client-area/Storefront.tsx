import { useCallback, useEffect, useState } from 'react'
import type { CartItem, Genre, Pack, PaymentStatus, Poster } from '../../type'
import { apiRequest, apiUrl } from '../shared/api'
import CartPanel from './cart/CartPanel'
import CatalogSection from './catalog/CatalogSection'
import PackSection from './catalog/PackSection'
import ArtistRequestForm from './requests/ArtistRequestForm'

const cartStorageKey = 'nerdvana.cart.v2'

function isCartItem(value: unknown): value is CartItem {
  return (
    typeof value === 'object' &&
    value !== null &&
    'type' in value &&
    (value.type === 'poster' || value.type === 'pack') &&
    'itemId' in value &&
    typeof value.itemId === 'string' &&
    value.itemId.length > 0 &&
    'quantity' in value &&
    typeof value.quantity === 'number' &&
    Number.isSafeInteger(value.quantity) &&
    value.quantity > 0
  )
}

function Storefront() {
  const [genres, setGenres] = useState<Genre[]>([])
  const [posters, setPosters] = useState<Poster[]>([])
  const [packs, setPacks] = useState<Pack[]>([])
  const [selectedGenreId, setSelectedGenreId] = useState('all')
  const [cart, setCart] = useState<CartItem[]>([])
  const [cartLoaded, setCartLoaded] = useState(false)
  const [cartError, setCartError] = useState('')
  const [cartOpen, setCartOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [checkoutNotice, setCheckoutNotice] = useState('')

  const cartSubtotal = cart.reduce((subtotal, item) => {
    const listing = getCartListing(item)
    return subtotal + (listing ? listing.priceMillimes * item.quantity : 0)
  }, 0)

  function getCartListing(item: CartItem) {
    if (item.type === 'poster') {
      return posters.find((poster) => poster.id === item.itemId) ?? null
    }
    return packs.find((pack) => pack.id === item.itemId) ?? null
  }

  const purchaseComplete = useCallback(() => {
    setCart([])
    try {
      localStorage.removeItem(cartStorageKey)
      setCartError('')
    } catch {
      setCartError('Purchase saved, but this browser could not clear the saved cart.')
    }
  }, [])

  useEffect(() => {
    try {
      const savedCart = localStorage.getItem(cartStorageKey)
      if (savedCart) {
        const parsedCart: unknown = JSON.parse(savedCart)
        if (!Array.isArray(parsedCart) || !parsedCart.every(isCartItem)) {
          throw new Error('Saved cart data has an invalid format.')
        }
        setCart(parsedCart)
      }
    } catch (storageError) {
      setCartError(
        storageError instanceof Error
          ? storageError.message
          : 'Could not read your saved cart from this browser.',
      )
    } finally {
      setCartLoaded(true)
    }
  }, [])

  useEffect(() => {
    if (!cartLoaded || cartError) {
      return
    }
    try {
      localStorage.setItem(cartStorageKey, JSON.stringify(cart))
    } catch {
      setCartError('Could not save your cart in this browser. Check your storage settings.')
    }
  }, [cart, cartError, cartLoaded])

  useEffect(() => {
    const query = new URLSearchParams(window.location.search)
    const checkout = query.get('checkout')
    if (checkout === 'cancelled') {
      setCheckoutNotice('Checkout was cancelled. Your bag is still saved if you want to try again.')
      window.history.replaceState({}, '', window.location.pathname)
      return
    }
    if (checkout !== 'success') {
      return
    }

    const sessionId = query.get('session_id')
    if (sessionId === null) {
      setCheckoutNotice('The checkout return link is missing its session ID. Your bag has not been cleared.')
      return
    }

    const controller = new AbortController()
    let timeoutId: number | undefined
    async function verifyPayment(checkoutSessionId: string) {
      for (let attempt = 0; attempt < 15; attempt += 1) {
        const result = await apiRequest<{
          purchaseId: string
          paymentStatus: PaymentStatus
        }>(`/api/payments/sessions/${encodeURIComponent(checkoutSessionId)}`, {
          signal: controller.signal,
        })
        if (result.paymentStatus === 'paid') {
          purchaseComplete()
          setCheckoutNotice(`Stripe test payment confirmed. Order ${result.purchaseId.slice(-8).toUpperCase()} is recorded.`)
          window.history.replaceState({}, '', window.location.pathname)
          return
        }
        if (result.paymentStatus === 'expired' || result.paymentStatus === 'failed') {
          setCheckoutNotice('Stripe did not complete the payment. Your bag is still saved.')
          window.history.replaceState({}, '', window.location.pathname)
          return
        }
        await new Promise<void>((resolve) => {
          timeoutId = window.setTimeout(resolve, 1200)
        })
      }
      setCheckoutNotice('Stripe payment is still being verified. Your bag is saved; refresh this page in a moment.')
    }

    void verifyPayment(sessionId).catch((paymentError: unknown) => {
      if (!controller.signal.aborted) {
        setCheckoutNotice(
          paymentError instanceof Error
            ? `Could not verify the Stripe payment: ${paymentError.message}`
            : 'Could not verify the Stripe payment. Your bag has not been cleared.',
        )
      }
    })
    return () => {
      controller.abort()
      if (timeoutId !== undefined) {
        window.clearTimeout(timeoutId)
      }
    }
  }, [purchaseComplete])

  useEffect(() => {
    const controller = new AbortController()
    async function loadCatalog() {
      try {
        const [genresResponse, postersResponse, packsResponse] = await Promise.all([
          fetch(apiUrl('/api/genres'), { signal: controller.signal }),
          fetch(apiUrl('/api/products'), { signal: controller.signal }),
          fetch(apiUrl('/api/packs'), { signal: controller.signal }),
        ])
        if (!genresResponse.ok || !postersResponse.ok || !packsResponse.ok) {
          throw new Error('The shop API could not load the catalog.')
        }
        const [genreData, posterData, packData] = await Promise.all([
          genresResponse.json() as Promise<Genre[]>,
          postersResponse.json() as Promise<Poster[]>,
          packsResponse.json() as Promise<Pack[]>,
        ])
        setGenres(genreData)
        setPosters(posterData)
        setPacks(packData)
      } catch (requestError) {
        if (requestError instanceof DOMException && requestError.name === 'AbortError') {
          return
        }
        setError(requestError instanceof Error ? requestError.message : 'Could not load the shop.')
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }
    void loadCatalog()
    return () => controller.abort()
  }, [])

  function addToCart(type: CartItem['type'], itemId: string) {
    setCart((items) => {
      const existingItem = items.find((item) => item.type === type && item.itemId === itemId)
      if (existingItem) {
        if (existingItem.quantity >= 99) {
          return items
        }
        return items.map((item) =>
          item.type === type && item.itemId === itemId
            ? { ...item, quantity: item.quantity + 1 }
            : item,
        )
      }
      return [...items, { type, itemId, quantity: 1 }]
    })
  }

  function changeQuantity(item: CartItem, change: number) {
    setCart((items) =>
      items.map((current) =>
        current.type === item.type && current.itemId === item.itemId
          ? { ...current, quantity: Math.max(1, Math.min(99, current.quantity + change)) }
          : current,
      ),
    )
  }

  function removeFromCart(item: CartItem) {
    setCart((items) =>
      items.filter((current) => current.type !== item.type || current.itemId !== item.itemId),
    )
  }

  function clearSavedCart() {
    try {
      localStorage.removeItem(cartStorageKey)
      setCart([])
      setCartError('')
    } catch {
      setCartError('Could not clear the saved cart from this browser.')
    }
  }

  const cartReady = cartLoaded && !cartError

  return (
    <main>
      <div className="announcement">
        <span className="announcement__spark" aria-hidden="true">✦</span>
        <span>MUSIC ON YOUR WALL · FREE STICKERS IN EVERY PACK</span>
        <span className="announcement__spark" aria-hidden="true">✦</span>
      </div>
      <header className="site-header">
        <a className="wordmark" href="/" aria-label="Nerdvana home">
          nerdvana<span className="wordmark__dot">.</span>
        </a>
        <nav className="main-nav" aria-label="Main navigation">
          <a href="#shop">Posters</a>
          <a href="#packs">Curated packs</a>
          <a href="#request">Request an artist</a>
          <a href="/admin">Dashboard</a>
        </nav>
        <CartPanel
          cart={cart}
          cartError={cartError}
          cartOpen={cartOpen}
          cartLoaded={cartLoaded}
          cartSubtotal={cartSubtotal}
          getCartListing={getCartListing}
          onChangeQuantity={changeQuantity}
          onCheckout={(checkoutUrl) => window.location.assign(checkoutUrl)}
          onClearCart={clearSavedCart}
          onRemove={removeFromCart}
          onToggle={() => setCartOpen((open) => !open)}
        />
      </header>
      {checkoutNotice && (
        <p className="checkout-return-notice" role="status">{checkoutNotice}</p>
      )}
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero__copy">
          <p className="eyebrow"><span className="status-dot" /> YOUR WALL, YOUR WORLD</p>
          <h1 id="hero-title">A little more<br />wonder. A lot more <span>you.</span></h1>
          <p className="hero__description">
            Music for your ears. Art for your walls. Find the print that sounds like you.
          </p>
          <a className="shop-link" href="#shop">Find your sound <span aria-hidden="true">↘</span></a>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="hero-art__orbit hero-art__orbit--one" />
          <div className="hero-art__orbit hero-art__orbit--two" />
          <div className="hero-art__planet"><span>TURN<br />IT UP</span></div>
          <span className="hero-art__spark hero-art__spark--one">♫</span>
          <span className="hero-art__spark hero-art__spark--two">✦</span>
          <span className="hero-art__caption">EST. IN YOUR DAYDREAMS</span>
        </div>
        <div className="hero__index">01 <span>/</span> 03</div>
      </section>
      <CatalogSection
        genres={genres}
        posters={posters}
        selectedGenreId={selectedGenreId}
        loading={loading}
        error={error}
        cartReady={cartReady}
        onAddToCart={(itemId) => addToCart('poster', itemId)}
        onSelectGenre={setSelectedGenreId}
      />
      <PackSection
        packs={packs}
        loading={loading}
        cartReady={cartReady}
        onAddToCart={(itemId) => addToCart('pack', itemId)}
      />
      <ArtistRequestForm />
      <footer className="site-footer" id="about">
        <a className="wordmark wordmark--footer" href="/">
          nerdvana<span className="wordmark__dot">.</span>
        </a>
        <p>Made for the wonderfully loud.</p>
        <span>© {new Date().getFullYear()} NERDVANA — STAY A LITTLE NERDY</span>
      </footer>
    </main>
  )
}

export default Storefront
