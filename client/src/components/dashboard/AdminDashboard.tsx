import { useEffect, useState, type FormEvent } from 'react'
import type { DashboardUser, Genre, Pack, Poster } from '../../type'
import { apiRequest } from '../shared/api'
import { formatPrice } from '../shared/formatPrice'
import AnalyticsPanel from './sections/AnalyticsPanel'
import PurchasePanel from './sections/PurchasePanel'
import RequestPanel from './sections/RequestPanel'
import UserManagementPanel from './sections/UserManagementPanel'

function AdminDashboard() {
  const [session, setSession] = useState<DashboardUser | null>(null)
  const [checkingSession, setCheckingSession] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [genres, setGenres] = useState<Genre[]>([])
  const [posters, setPosters] = useState<Poster[]>([])
  const [packs, setPacks] = useState<Pack[]>([])
  const [genreName, setGenreName] = useState('')
  const [selectedPosterIds, setSelectedPosterIds] = useState<string[]>([])
  const [activeSection, setActiveSection] = useState('purchases')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    async function checkSession() {
      try {
        const adminSession = await apiRequest<DashboardUser>('/api/admin/session')
        setSession(adminSession)
      } catch (sessionError) {
        if (sessionError instanceof Error && !sessionError.message.includes('sign-in')) {
          setError(sessionError.message)
        }
      } finally {
        setCheckingSession(false)
      }
    }

    void checkSession()
  }, [])

  useEffect(() => {
    if (!session || session.role !== 'admin') {
      return
    }

    async function loadCatalog() {
      try {
        const [loadedGenres, loadedPosters, loadedPacks] = await Promise.all([
          apiRequest<Genre[]>('/api/genres'),
          apiRequest<Poster[]>('/api/products'),
          apiRequest<Pack[]>('/api/packs'),
        ])
        setGenres(loadedGenres)
        setPosters(loadedPosters)
        setPacks(loadedPacks)
      } catch (catalogError) {
        setError(catalogError instanceof Error ? catalogError.message : 'Could not load catalog.')
      }
    }

    void loadCatalog()
  }, [session])

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    try {
      const adminSession = await apiRequest<DashboardUser>('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      setSession(adminSession)
      setActiveSection('purchases')
      setPassword('')
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : 'Could not sign in.')
    }
  }

  async function signOut() {
    setError('')
    try {
      await apiRequest<void>('/api/admin/logout', { method: 'POST' })
      setSession(null)
      setActiveSection('purchases')
    } catch (logoutError) {
      setError(logoutError instanceof Error ? logoutError.message : 'Could not sign out.')
    }
  }

  async function addGenre(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    try {
      const genre = await apiRequest<Genre>('/api/admin/genres', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: genreName }),
      })
      setGenres((current) => [...current, genre].sort((a, b) => a.name.localeCompare(b.name)))
      setGenreName('')
      setNotice(`Added the ${genre.name} genre.`)
    } catch (genreError) {
      setError(genreError instanceof Error ? genreError.message : 'Could not add genre.')
    }
  }

  async function addPoster(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    const form = event.currentTarget
    const formData = new FormData(form)

    try {
      const poster = await apiRequest<Poster>('/api/admin/products', {
        method: 'POST',
        body: formData,
      })
      setPosters((current) => [poster, ...current])
      form.reset()
      setNotice(`Added “${poster.title}” at ${formatPrice(poster.priceMillimes)}.`)
    } catch (posterError) {
      setError(posterError instanceof Error ? posterError.message : 'Could not add poster.')
    }
  }

  async function addPack(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    const form = event.currentTarget
    const formData = new FormData(form)

    try {
      const pack = await apiRequest<Pack>('/api/admin/packs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: formData.get('title'),
          description: formData.get('description'),
          posterIds: selectedPosterIds,
        }),
      })
      setPacks((current) => [pack, ...current])
      setSelectedPosterIds([])
      form.reset()
      setNotice(`Created “${pack.title}” for ${formatPrice(pack.priceMillimes)}.`)
    } catch (packError) {
      setError(packError instanceof Error ? packError.message : 'Could not create pack.')
    }
  }

  function togglePoster(posterId: string) {
    if (selectedPosterIds.includes(posterId)) {
      setSelectedPosterIds((current) => current.filter((id) => id !== posterId))
    } else if (selectedPosterIds.length === 5) {
      setError('A curated pack can contain at most five posters.')
    } else {
      setSelectedPosterIds((current) => [...current, posterId])
    }
  }

  if (checkingSession) {
    return <main className="admin-shell"><p className="shop-message">Checking admin access…</p></main>
  }

  if (!session) {
    return (
      <main className="admin-shell">
        <a className="wordmark" href="/">nerdvana<span className="wordmark__dot">.</span></a>
        <section className="admin-login">
          <p className="eyebrow">CATALOG CONTROL</p>
          <h1>Admin sign in</h1>
          <p>Sign in with your admin or staff account.</p>
          {error && <p className="admin-alert" role="alert">{error}</p>}
          <form onSubmit={signIn} className="admin-form">
            <label>
              Email
              <input
                type="email"
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </label>
            <label>
              Password
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </label>
            <button className="admin-submit" type="submit">Sign in</button>
          </form>
          <a className="admin-back-link" href="/">← Back to the shop</a>
        </section>
      </main>
    )
  }

  return (
    <main className="admin-shell">
      <header className="admin-header">
        <div>
          <a className="wordmark" href="/">nerdvana<span className="wordmark__dot">.</span></a>
          <p>{session.role} dashboard · {session.email}</p>
        </div>
        <button className="admin-secondary" type="button" onClick={() => void signOut()}>Sign out</button>
      </header>

      <nav className="dashboard-tabs" aria-label="Dashboard sections">
        {[
          ['purchases', 'Purchases'],
          ['analytics', 'Analytics'],
          ['requests', 'Requests'],
          ...(session.role === 'admin' ? [['catalog', 'Catalog'], ['users', 'Users']] : []),
        ].map(([section, label]) => (
          <button
            className={activeSection === section ? 'dashboard-tabs__active' : ''}
            type="button"
            aria-current={activeSection === section ? 'page' : undefined}
            key={section}
            onClick={() => setActiveSection(section)}
          >
            {label}
          </button>
        ))}
      </nav>

      {error && <p className="admin-alert" role="alert">{error}</p>}
      {notice && <p className="admin-notice" role="status">{notice}</p>}

      {activeSection === 'purchases' && <PurchasePanel />}
      {activeSection === 'analytics' && <AnalyticsPanel />}
      {activeSection === 'requests' && <RequestPanel />}
      {activeSection === 'users' && session.role === 'admin' && (
        <UserManagementPanel currentUserId={session.id} />
      )}
      {activeSection === 'catalog' && session.role === 'admin' && (
        <>
      <section className="admin-intro">
        <p className="eyebrow">THE BACKSTAGE</p>
        <h1>Build the collection.</h1>
        <p>Manage music genres, add original poster listings, and curate fixed packs of up to five.</p>
      </section>
      <div className="admin-grid">
        <section className="admin-card">
          <p className="eyebrow">01 / CATEGORIES</p>
          <h2>Add a genre</h2>
          <form className="admin-form" onSubmit={(event) => void addGenre(event)}>
            <label>
              Genre name
              <input
                name="genre"
                value={genreName}
                onChange={(event) => setGenreName(event.target.value)}
                placeholder="e.g. Shoegaze"
                required
              />
            </label>
            <button className="admin-submit" type="submit">Add genre</button>
          </form>
          <ul className="admin-tag-list">
            {genres.map((genre) => <li key={genre.id}>{genre.name}</li>)}
          </ul>
        </section>

        <section className="admin-card">
          <p className="eyebrow">02 / NEW ART</p>
          <h2>Add a poster</h2>
          <form className="admin-form admin-form--grid" onSubmit={(event) => void addPoster(event)}>
            <label>
              Poster title
              <input name="title" required />
            </label>
            <label>
              Genre
              <select name="genreId" defaultValue="" required>
                <option value="" disabled>Choose a genre</option>
                {genres.map((genre) => <option value={genre.id} key={genre.id}>{genre.name}</option>)}
              </select>
            </label>
            <label>
              Artist <span>optional</span>
              <input name="artist" />
            </label>
            <label>
              Album <span>optional</span>
              <input name="album" />
            </label>
            <label>
              Song <span>optional</span>
              <input name="song" />
            </label>
            <label>
              Print size
              <select name="size" defaultValue="A3">
                <option value="A3">A3 — 8 DT</option>
                <option value="A4">A4 — 4 DT</option>
              </select>
            </label>
            <label className="admin-file">
              Poster artwork
              <input name="image" type="file" accept="image/png,image/jpeg,image/webp" required />
              <span>PNG, JPEG, or WebP · max 5 MB</span>
            </label>
            <button className="admin-submit" type="submit" disabled={genres.length === 0}>
              Add poster
            </button>
          </form>
          {genres.length === 0 && <p className="admin-help">Add a genre before creating a poster.</p>}
          <p className="admin-help">A3 is 8 DT; A4 is 4 DT. Price is set by size.</p>
        </section>

        <section className="admin-card admin-card--wide">
          <p className="eyebrow">03 / CURATED COLLECTIONS</p>
          <h2>Create a fixed pack</h2>
          <form className="admin-form" onSubmit={(event) => void addPack(event)}>
            <label>
              Pack title
              <input name="title" required />
            </label>
            <label>
              Short description
              <input name="description" />
            </label>
            <fieldset className="poster-picker">
              <legend>Choose posters ({selectedPosterIds.length}/5)</legend>
              {posters.length === 0 && <p className="admin-help">Add posters before creating a pack.</p>}
              {posters.map((poster) => (
                <label key={poster.id} className="poster-picker__item">
                  <input
                    type="checkbox"
                    checked={selectedPosterIds.includes(poster.id)}
                    onChange={() => togglePoster(poster.id)}
                  />
                  <span>{poster.title} · {poster.size} · {formatPrice(poster.priceMillimes)}</span>
                </label>
              ))}
            </fieldset>
            <p className="admin-help">Pack price is the sum of its posters. Free stickers included.</p>
            <button className="admin-submit" type="submit" disabled={selectedPosterIds.length === 0}>
              Create pack
            </button>
          </form>
          <ul className="admin-list">
            {packs.map((pack) => (
              <li key={pack.id}>
                <span>{pack.title} · {pack.posters.length} posters</span>
                <strong>{formatPrice(pack.priceMillimes)}</strong>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="admin-card admin-card--wide admin-posters">
        <p className="eyebrow">THE CURRENT LINEUP</p>
        <h2>Posters <span>({posters.length})</span></h2>
        <ul className="admin-list">
          {posters.map((poster) => (
            <li key={poster.id}>
              <span>{poster.title} · {poster.artist || poster.genre.name} · {poster.size}</span>
              <strong>{formatPrice(poster.priceMillimes)}</strong>
            </li>
          ))}
        </ul>
      </section>
        </>
      )}
    </main>
  )
}

export default AdminDashboard
