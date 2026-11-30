import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { workflowApi as api, errorText } from './workflowApi'
import type { Order, Delivery, WorkflowProps } from './workflowApi'

export default function GoodsReceipts({
  token,
  canManage,
}: WorkflowProps) {
  const [orders, setOrders] = useState<Order[]>([])
  const [orderId, setOrderId] = useState('')
  const [summary, setSummary] = useState<Delivery | null>(null)
  const [itemId, setItemId] = useState('')
  const [quantity, setQuantity] = useState('')
  const [reference, setReference] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    async function load() {
      try {
        const data = await api<Order[]>(
          token, 'purchase-orders', 'GET', undefined, controller.signal,
        )

        if (!controller.signal.aborted) {
          setOrders(data.filter((order) => order.status === 'Issued'))
        }
      } catch (exception) {
        if (!controller.signal.aborted) {
          setError(errorText(exception))
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void load()
    return () => controller.abort()
  }, [token, revision])

  async function loadSummary(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return

    setBusy(true)
    setError('')
    setSuccess('')
    setSummary(null)
    setItemId('')
    setQuantity('')

    try {
      setSummary(
        await api<Delivery>(
          token, `purchase-orders/${orderId}/delivery-summary`,
        ),
      )
    } catch (exception) {
      setError(errorText(exception))
    } finally {
      setBusy(false)
    }
  }

  async function receive(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!summary || busy || !canManage) return

    setError('')
    setSuccess('')

    if (reference.trim().length < 2) {
      setError('Enter a delivery reference of at least two characters.')
      return
    }

    setBusy(true)

    try {
      const receipt = await api<{ id: number }>(
        token,
        'goods-receipts',
        'POST',
        {
          purchaseOrderItemId: Number(itemId),
          quantityReceived: Number(quantity),
          deliveryReference: reference.trim(),
        },
      )

      setItemId('')
      setQuantity('')
      setReference('')
      setSuccess(`Goods receipt #${receipt.id} recorded.`)

      const id = summary.purchaseOrderId
      setSummary(null)

      try {
        setSummary(
          await api<Delivery>(
            token, `purchase-orders/${id}/delivery-summary`,
          ),
        )
      } catch {
        setError(
          'Receipt saved. Reload the delivery summary to see the updated quantities.',
        )
      }
    } catch (exception) {
      setError(errorText(exception))
    } finally {
      setBusy(false)
    }
  }

  const remaining = summary?.items.find(
    (item) => item.itemId === Number(itemId),
  )?.quantityRemaining

  return (
    <>
      {error && <div className="error-message" role="alert">{error}</div>}
      {success && <div className="success-message" role="status">{success}</div>}

      <section className="requests-card create-card">
        <div className="section-heading">
          <h1>Goods receipts</h1>
          <button
            type="button"
            className="secondary"
            disabled={busy || loading}
            onClick={() => {
              setLoading(true)
              setError('')
              setRevision((value) => value + 1)
            }}
          >
            Refresh orders
          </button>
        </div>

        <p className="muted">
          Select an issued order to view deliveries and remaining quantities.
        </p>

        <form onSubmit={loadSummary}>
          <label htmlFor="receipt-order">Issued order</label>
          <select
            id="receipt-order"
            value={orderId}
            onChange={(event) => {
              setOrderId(event.target.value)
              setSummary(null)
              setSuccess('')
            }}
            disabled={loading || busy}
            required
          >
            <option value="">Select an order</option>
            {orders.map((order) => (
              <option key={order.id} value={order.id}>
                Order #{order.id}
              </option>
            ))}
          </select>

          <button disabled={loading || busy || !orderId}>
            Load delivery summary
          </button>
        </form>

        {!loading && orders.length === 0 && (
          <p>No issued orders available.</p>
        )}
      </section>

      {summary && (
        <section className="requests-card create-card">
          <h2>
            Order #{summary.purchaseOrderId} —{' '}
            {summary.deliveryStatus.replace(/([a-z])([A-Z])/g, '$1 $2')}
          </h2>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Item</th><th>Ordered</th>
                  <th>Received</th><th>Remaining</th>
                </tr>
              </thead>
              <tbody>
                {summary.items.map((item) => (
                  <tr key={item.itemId}>
                    <td>{item.description}</td>
                    <td>{item.quantityOrdered}</td>
                    <td>{item.quantityReceived}</td>
                    <td>{item.quantityRemaining}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {summary.items.length === 0 && <p>This order has no items.</p>}

          {canManage &&
            summary.items.some((item) => item.quantityRemaining > 0) && (
              <form onSubmit={receive}>
                <h2>Record delivery</h2>

                <label htmlFor="receipt-item">Item</label>
                <select
                  id="receipt-item"
                  value={itemId}
                  onChange={(event) => {
                    setItemId(event.target.value)
                    setQuantity('')
                  }}
                  disabled={busy}
                  required
                >
                  <option value="">Select an item</option>
                  {summary.items
                    .filter((item) => item.quantityRemaining > 0)
                    .map((item) => (
                      <option key={item.itemId} value={item.itemId}>
                        {item.description} — {item.quantityRemaining} remaining
                      </option>
                    ))}
                </select>

                <label htmlFor="receipt-quantity">Quantity received</label>
                <input
                  id="receipt-quantity"
                  type="number"
                  min="0.001"
                  max={
                    remaining === undefined
                      ? 1000000
                      : Math.min(remaining, 1000000)
                  }
                  step="0.001"
                  value={quantity}
                  onChange={(event) => setQuantity(event.target.value)}
                  required
                  disabled={busy || !itemId}
                />

                <label htmlFor="receipt-reference">Delivery reference</label>
                <input
                  id="receipt-reference"
                  value={reference}
                  onChange={(event) => setReference(event.target.value)}
                  minLength={2}
                  maxLength={100}
                  required
                  disabled={busy}
                />

                <button disabled={busy}>Record delivery</button>
              </form>
            )}
        </section>
      )}
    </>
  )
}