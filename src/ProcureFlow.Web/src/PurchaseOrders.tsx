import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { workflowApi as api, money, errorText } from './workflowApi'
import type {
  Order,
  RequestOption,
  SupplierOption,
  WorkflowProps,
} from './workflowApi'

type Line = {
  description: string
  quantity: string
  unitPrice: string
}

const emptyLine = (): Line => ({
  description: '',
  quantity: '1',
  unitPrice: '',
})

function orderLines(order: Order): Line[] {
  return order.items.map((item) => ({
    description: item.description,
    quantity: String(item.quantity),
    unitPrice: String(item.unitPrice),
  }))
}

export default function PurchaseOrders({
  token,
  canManage,
}: WorkflowProps) {
  const [orders, setOrders] = useState<Order[]>([])
  const [requests, setRequests] = useState<RequestOption[]>([])
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([])
  const [requestId, setRequestId] = useState('')
  const [supplierId, setSupplierId] = useState('')
  const [selected, setSelected] = useState<Order | null>(null)
  const [lines, setLines] = useState<Line[]>([emptyLine()])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    async function load() {
      try {
        const [o, r, s] = await Promise.all([
          api<Order[]>(
            token, 'purchase-orders', 'GET', undefined, controller.signal,
          ),
          api<RequestOption[]>(
            token, 'purchase-requests', 'GET', undefined, controller.signal,
          ),
          api<SupplierOption[]>(
            token, 'suppliers', 'GET', undefined, controller.signal,
          ),
        ])

        if (!controller.signal.aborted) {
          setOrders(o)
          setRequests(r)
          setSuppliers(s)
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

  function updateOrder(order: Order) {
    setSelected(order)
    setOrders((current) =>
      current.map((item) => item.id === order.id ? order : item),
    )
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || !canManage) return

    setBusy(true)
    setError('')
    setSuccess('')

    try {
      const order = await api<Order>(token, 'purchase-orders', 'POST', {
        purchaseRequestId: Number(requestId),
        supplierId: Number(supplierId),
      })

      setOrders((current) => [order, ...current])
      setRequestId('')
      setSupplierId('')
      setSelected(order)
      setLines([emptyLine()])
      requestAnimationFrame(() => {
  document.getElementById('order-items-panel')?.scrollIntoView({
    behavior: 'smooth',
    block: 'start',
  })
})
      setSuccess(
        `Order #${order.id} created. Add items equal to NZD ${money(order.totalAmount)}.`,
      )
    } catch (exception) {
      setError(errorText(exception))
    } finally {
      setBusy(false)
    }
  }

  async function open(id: number) {
    setBusy(true)
    setError('')
    setSuccess('')

    try {
      const order = await api<Order>(token, `purchase-orders/${id}`)
      setSelected(order)
      setLines(order.items.length ? orderLines(order) : [emptyLine()])
    } catch (exception) {
      setError(errorText(exception))
    } finally {
      setBusy(false)
    }
  }

  async function saveItems(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selected || busy || !canManage) return

    setError('')
    setSuccess('')

    if (lines.some((line) => line.description.trim().length < 2)) {
      setError('Each description needs at least two characters.')
      return
    }

    setBusy(true)

    try {
      const order = await api<Order>(
        token,
        `purchase-orders/${selected.id}/items`,
        'PUT',
        {
          items: lines.map((line) => ({
            description: line.description.trim(),
            quantity: Number(line.quantity),
            unitPrice: Number(line.unitPrice),
          })),
        },
      )

      updateOrder(order)
      setLines(orderLines(order))
      setSuccess('Items saved. You can now issue the order.')
    } catch (exception) {
      setError(errorText(exception))
    } finally {
      setBusy(false)
    }
  }

  async function issue() {
    if (!selected || busy || !canManage) return

    setBusy(true)
    setError('')
    setSuccess('')

    try {
      const order = await api<Order>(
        token, `purchase-orders/${selected.id}/issue`, 'POST',
      )

      updateOrder(order)
      setSuccess(`Order #${order.id} issued.`)
    } catch (exception) {
      setError(errorText(exception))
    } finally {
      setBusy(false)
    }
  }

  function updateLine(index: number, key: keyof Line, value: string) {
    setLines((current) =>
      current.map((line, i) =>
        i === index ? { ...line, [key]: value } : line,
      ),
    )
  }

  const itemsSaved =
    selected !== null &&
    selected.items.length > 0 &&
    JSON.stringify(lines) === JSON.stringify(orderLines(selected))

  return (
    <>
      {error && <div className="error-message" role="alert">{error}</div>}
      {success && <div className="success-message" role="status">{success}</div>}

      {canManage && (
        <section className="requests-card create-card">
          <h2>Create purchase order</h2>
          <p className="muted">
            Choose an approved request and an active supplier.
          </p>

          <form onSubmit={create}>
            <label htmlFor="po-request">Approved request</label>
            <select
              id="po-request"
              value={requestId}
              onChange={(event) => setRequestId(event.target.value)}
              required
              disabled={busy || loading}
            >
              <option value="">Select a request</option>
              {requests
                .filter((request) =>
                  request.status === 'Approved' &&
                  !orders.some((order) =>
                    order.purchaseRequestId === request.id,
                  ),
                )
                .map((request) => (
                  <option key={request.id} value={request.id}>
                    #{request.id} {request.title} — NZD {money(request.totalAmount)}
                  </option>
                ))}
            </select>

            <label htmlFor="po-supplier">Supplier</label>
            <select
              id="po-supplier"
              value={supplierId}
              onChange={(event) => setSupplierId(event.target.value)}
              required
              disabled={busy || loading}
            >
              <option value="">Select a supplier</option>
              {suppliers.filter((supplier) => supplier.isActive).map((supplier) => (
                <option key={supplier.id} value={supplier.id}>
                  {supplier.name}
                </option>
              ))}
            </select>

            <button disabled={busy || loading}>Create order</button>
          </form>
        </section>
      )}

      <section className="requests-card create-card">
        <div className="section-heading">
          <h1>Purchase orders</h1>
          <button
            type="button"
            className="secondary"
            disabled={busy || loading || selected !== null}
            onClick={() => {
              setLoading(true)
              setError('')
              setRevision((value) => value + 1)
            }}
          >
            Refresh
          </button>
        </div>

        {loading ? (
          <p>Loading…</p>
        ) : orders.length === 0 ? (
          <p>No purchase orders yet.</p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Order</th><th>Request</th><th>Supplier</th>
                  <th>Amount</th><th>Status</th><th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id}>
                    <td>#{order.id}</td>
                    <td>#{order.purchaseRequestId}</td>
                    <td>
                      {suppliers.find((s) => s.id === order.supplierId)?.name ??
                        `#${order.supplierId}`}
                    </td>
                    <td>{order.currency} {money(order.totalAmount)}</td>
                    <td>{order.status}</td>
                    <td>
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => open(order.id)}
                        disabled={busy}
                      >
                        View items
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selected && (
  <section
    id="order-items-panel"
    className="requests-card"
    style={{ scrollMarginTop: 24 }}
  >
          <div className="section-heading">
            <h2>Order #{selected.id} items</h2>
            <button
              type="button"
              className="secondary"
              onClick={() => setSelected(null)}
              disabled={busy}
            >
              Close
            </button>
          </div>

          <p>
            Status: {selected.status} · Approved amount:
            {' '}{selected.currency} {money(selected.totalAmount)}
          </p>

          {canManage && selected.status === 'Draft' ? (
            <form onSubmit={saveItems}>
              <p className="muted">
                Save your items before issuing. Their total must equal the approved amount.
              </p>

              {lines.map((line, index) => (
                <fieldset key={index} disabled={busy} className="order-line">
                  <legend>Item {index + 1}</legend>

                  <label htmlFor={`description-${index}`}>Description</label>
                  <input
                    id={`description-${index}`}
                    value={line.description}
                    onChange={(event) =>
                      updateLine(index, 'description', event.target.value)
                    }
                    minLength={2}
                    maxLength={300}
                    required
                  />

                  <div className="request-fields">
                    <div>
                      <label htmlFor={`quantity-${index}`}>Quantity</label>
                      <input
                        id={`quantity-${index}`}
                        type="number"
                        value={line.quantity}
                        onChange={(event) =>
                          updateLine(index, 'quantity', event.target.value)
                        }
                        min="0.001"
                        max="1000000"
                        step="0.001"
                        required
                      />
                    </div>

                    <div>
                      <label htmlFor={`price-${index}`}>Unit price (NZD)</label>
                      <input
                        id={`price-${index}`}
                        type="number"
                        value={line.unitPrice}
                        onChange={(event) =>
                          updateLine(index, 'unitPrice', event.target.value)
                        }
                        min="0.01"
                        max="10000000"
                        step="0.01"
                        required
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    className="secondary"
                    disabled={lines.length === 1}
                    onClick={() =>
                      setLines((current) => current.filter((_, i) => i !== index))
                    }
                  >
                    Remove item
                  </button>
                </fieldset>
              ))}

              <div className="request-actions">
                <button
                  type="button"
                  className="secondary"
                  disabled={busy || lines.length >= 100}
                  onClick={() => setLines((current) => [...current, emptyLine()])}
                >
                  Add item
                </button>
                <button disabled={busy}>Save items</button>
                <button
                  type="button"
                  onClick={issue}
                  disabled={busy || !itemsSaved}
                >
                  Issue saved order
                </button>
              </div>
            </form>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr><th>Description</th><th>Quantity</th><th>Unit price</th></tr>
                </thead>
                <tbody>
                  {selected.items.map((item) => (
                    <tr key={item.id}>
                      <td>{item.description}</td>
                      <td>{item.quantity}</td>
                      <td>NZD {money(item.unitPrice)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {selected.items.length === 0 && <p>This order has no items.</p>}
            </div>
          )}
        </section>
      )}
    </>
  )
}