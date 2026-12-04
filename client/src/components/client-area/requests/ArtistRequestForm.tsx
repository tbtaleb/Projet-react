import { useState, type FormEvent } from 'react'
import { apiRequest } from '../../shared/api'

function ArtistRequestForm() {
  const [requestedArtist, setRequestedArtist] = useState('')
  const [requestedAlbum, setRequestedAlbum] = useState('')
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSent(false)
    setSubmitting(true)
    try {
      await apiRequest('/api/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestedArtist, requestedAlbum }),
      })
      setRequestedArtist('')
      setRequestedAlbum('')
      setSent(true)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not send your request.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="request-section" id="request" aria-labelledby="request-title">
      <div>
        <p className="eyebrow">MISSING YOUR FAVORITE?</p>
        <h2 id="request-title">Give us a <span>good idea.</span></h2>
        <p>Request an artist or album and we’ll add it to our list to explore.</p>
      </div>
      <form className="request-form" onSubmit={(event) => void submitRequest(event)}>
        <label>
          Artist <span>optional</span>
          <input
            maxLength={120}
            value={requestedArtist}
            onChange={(event) => setRequestedArtist(event.target.value)}
          />
        </label>
        <label>
          Album <span>optional</span>
          <input
            maxLength={120}
            value={requestedAlbum}
            onChange={(event) => setRequestedAlbum(event.target.value)}
          />
        </label>
        {error && <p className="admin-alert" role="alert">{error}</p>}
        {sent && <p className="admin-notice" role="status">Thanks! Your request is on our list.</p>}
        <button className="admin-submit" type="submit" disabled={submitting}>
          {submitting ? 'Sending…' : 'Send request'}
        </button>
      </form>
    </section>
  )
}

export default ArtistRequestForm
