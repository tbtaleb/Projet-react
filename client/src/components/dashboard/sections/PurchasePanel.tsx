import { useEffect, useState } from 'react'
import type { Purchase, PurchaseStatus } from '../../../type'
import { apiRequest } from '../../shared/api'
import { formatPrice } from '../../shared/formatPrice'

const statuses: PurchaseStatus[] = ['confirmed', 'preparing', 'shipped', 'completed', 'cancelled']

function PurchasePanel() {
  const [purchases, setPurchases] = useState<Purchase[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    apiRequest<Purchase[]>('/api/admin/purchases')
      .then(setPurchases)
      .catch((loadError: unknown) => {
        setError(loadError instanceof Error ? loadError.message : 'Could not load purchases.')
      })
      .finally(() => setLoading(false))
  }, [])

  async function updateStatus(purchase: Purchase, status: PurchaseStatus) {
    setError('')
    try {
      const updated = await apiRequest<Purchase>(`/api/admin/purchases/${purchase.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      })
      setPurchases((current) => current.map((item) => item.id === updated.id ? updated : item))
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'Could not update purchase.')
    }
  }

  return (
    <section className="dashboard-panel" aria-labelledby="purchases-title">
      <div className="dashboard-panel__heading">
        <div>
          <p className="eyebrow">CUSTOMER ORDERS</p>
          <h2 id="purchases-title">Purchases</h2>
        </div>
        <span>{purchases.length} latest orders</span>
      </div>
      <p className="dashboard-help">
        New orders enter fulfillment only after Stripe confirms a test payment. Legacy offline orders remain labeled as offline.
      </p>
      {error && <p className="admin-alert" role="alert">{error}</p>}
      {loading && <p className="shop-message">Loading purchases…</p>}
      {!loading && purchases.length === 0 && <p className="shop-message">No purchases yet.</p>}
      <div className="dashboard-list">
        {purchases.map((purchase) => {
          const availableStatuses: PurchaseStatus[] = purchase.paymentStatus === 'offline'
            ? statuses
            : purchase.paymentStatus === 'paid'
              ? statuses.filter((status) => status !== 'cancelled')
              : ['pending_payment']
          const canUpdateStatus = purchase.paymentStatus === 'paid' || purchase.paymentStatus === 'offline'
          const paymentLabel = purchase.paymentStatus === 'paid'
            ? 'paid (test)'
            : purchase.paymentStatus === 'offline'
              ? 'offline / legacy'
              : purchase.paymentStatus
          const paymentAmount = purchase.stripeAmountCents === null
            ? ''
            : ` · USD ${(purchase.stripeAmountCents / 100).toFixed(2)}`

          return (
            <article className="dashboard-record" key={purchase.id}>
              <div className="dashboard-record__heading">
                <div>
                  <h3>Order {purchase.id.slice(-8).toUpperCase()}</h3>
                  <p>{new Date(purchase.createdAt).toLocaleString()}</p>
                </div>
                <strong>{formatPrice(purchase.totalMillimes)}</strong>
              </div>
              <div className="dashboard-record__body">
                <p><strong>{purchase.customer.name}</strong> · {purchase.customer.phone}</p>
                <p>{purchase.customer.address}</p>
                <p><strong>Payment:</strong> {paymentLabel}{paymentAmount}</p>
                <ul>
                  {purchase.items.map((item, index) => (
                    <li key={`${item.itemId}-${index}`}>
                      {item.quantity} × {item.title} ({formatPrice(item.unitPriceMillimes)})
                    </li>
                  ))}
                </ul>
                <label>
                  Order status
                  <select
                    disabled={!canUpdateStatus}
                    value={purchase.status}
                    onChange={(event) => void updateStatus(purchase, event.target.value as PurchaseStatus)}
                  >
                    {availableStatuses.map((status) => <option value={status} key={status}>{status}</option>)}
                  </select>
                </label>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}

export default PurchasePanel
