import { useEffect, useState } from 'react'
import type { DashboardStats } from '../../../type'
import { apiRequest } from '../../shared/api'
import { formatPrice } from '../../shared/formatPrice'

function AnalyticsPanel() {
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    apiRequest<DashboardStats>('/api/admin/analytics')
      .then(setStats)
      .catch((loadError: unknown) => {
        setError(loadError instanceof Error ? loadError.message : 'Could not load sales analytics.')
      })
  }, [])

  const maxSales = Math.max(1, ...(stats?.genreSales.map((item) => item.postersSold) ?? [0]))

  return (
    <section className="dashboard-panel" aria-labelledby="analytics-title">
      <div className="dashboard-panel__heading">
        <div>
          <p className="eyebrow">THE BIG PICTURE</p>
          <h2 id="analytics-title">Sales analytics</h2>
        </div>
      </div>
      {error && <p className="admin-alert" role="alert">{error}</p>}
      {!stats && !error && <p className="shop-message">Loading sales data…</p>}
      {stats && (
        <>
          <div className="analytics-summary">
            <article><span>Paid orders</span><strong>{stats.paidOrders}</strong></article>
            <article><span>Paid sales value</span><strong>{formatPrice(stats.revenueMillimes)}</strong></article>
            <article><span>Cancelled orders</span><strong>{stats.cancelledOrders}</strong></article>
          </div>
          <div className="genre-sales">
            <h3>Most popular genres</h3>
            {stats.genreSales.length === 0 && <p>No paid poster sales yet.</p>}
            <ol>
              {stats.genreSales.map((item) => (
                <li key={item.genre}>
                  <div className="genre-sales__label">
                    <span>{item.genre}</span>
                    <strong>{item.postersSold} posters</strong>
                  </div>
                  <div className="genre-sales__track">
                    <span style={{ width: `${(item.postersSold / maxSales) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <p className="dashboard-help">
            Only Stripe-webhook-confirmed test payments count. Cancelled orders are excluded; packs count each poster toward its genre.
          </p>
        </>
      )}
    </section>
  )
}

export default AnalyticsPanel
