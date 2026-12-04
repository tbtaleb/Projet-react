import { useEffect, useState } from 'react'
import type { ArtistRequest } from '../../../type'
import { apiRequest } from '../../shared/api'

const statuses: ArtistRequest['status'][] = ['new', 'reviewing', 'completed', 'declined']

function RequestPanel() {
  const [requests, setRequests] = useState<ArtistRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    apiRequest<ArtistRequest[]>('/api/admin/requests')
      .then(setRequests)
      .catch((loadError: unknown) => {
        setError(loadError instanceof Error ? loadError.message : 'Could not load requests.')
      })
      .finally(() => setLoading(false))
  }, [])

  async function updateStatus(artistRequest: ArtistRequest, status: ArtistRequest['status']) {
    setError('')
    try {
      const updated = await apiRequest<ArtistRequest>(`/api/admin/requests/${artistRequest.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      })
      setRequests((current) =>
        current.map((item) => item.id === updated.id ? updated : item),
      )
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'Could not update request.')
    }
  }

  return (
    <section className="dashboard-panel" aria-labelledby="requests-title">
      <div className="dashboard-panel__heading">
        <div>
          <p className="eyebrow">FROM THE COMMUNITY</p>
          <h2 id="requests-title">Artist &amp; album requests</h2>
        </div>
        <span>{requests.length} latest requests</span>
      </div>
      <p className="dashboard-help">Requests are anonymous; customers are not asked for contact details.</p>
      {error && <p className="admin-alert" role="alert">{error}</p>}
      {loading && <p className="shop-message">Loading requests…</p>}
      {!loading && requests.length === 0 && <p className="shop-message">No requests yet.</p>}
      <div className="dashboard-list">
        {requests.map((artistRequest) => (
          <article className="dashboard-record dashboard-record--compact" key={artistRequest.id}>
            <div>
              <h3>
                {[artistRequest.requestedArtist, artistRequest.requestedAlbum].filter(Boolean).join(' · ')}
              </h3>
              <p>{new Date(artistRequest.createdAt).toLocaleString()}</p>
            </div>
            <label>
              Status
              <select
                value={artistRequest.status}
                onChange={(event) =>
                  void updateStatus(artistRequest, event.target.value as ArtistRequest['status'])
                }
              >
                {statuses.map((status) => <option value={status} key={status}>{status}</option>)}
              </select>
            </label>
          </article>
        ))}
      </div>
    </section>
  )
}

export default RequestPanel
