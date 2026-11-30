import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { workflowApi as api, money, errorText } from './workflowApi'
import type { Order, Invoice, WorkflowProps } from './workflowApi'

export default function Invoices({ token, canManage }: WorkflowProps) {
  const [orders, setOrders] = useState<Order[]>([])
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [orderId, setOrderId] = useState('')
  const [number, setNumber] = useState('')
  const [date, setDate] = useState('')
  const [amount, setAmount] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    async function load() {
      try {
        const [o, i] = await Promise.all([
          api<Order[]>(
            token, 'purchase-orders', 'GET', undefined, controller.signal,
          ),
          api<Invoice[]>(
            token, 'invoices', 'GET', undefined, controller.signal,
          ),
        ])

        if (!controller.signal.aborted) {
          setOrders(o)
          setInvoices(i)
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

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || !canManage) return

    setError('')
    setSuccess('')

    if (number.trim().length < 2) {
      setError('Enter an invoice number of at least two characters.')
      return
    }

    setBusy(true)

    try {
      const invoice = await api<Invoice>(token, 'invoices', 'POST', {
        purchaseOrderId: Number(orderId),
        invoiceNumber: number.trim(),
        invoiceDate: date,
        totalAmount: Number(amount),
        currency: 'NZD',
      })

      setInvoices((current) => [invoice, ...current])
      setOrderId('')
      setNumber('')
      setDate('')
      setAmount('')
      setSuccess(`Invoice #${invoice.id} created. Its status is PendingMatch.`)
    } catch (exception) {
      setError(errorText(exception))
    } finally {
      setBusy(false)
    }
  }

  async function action(id: number, operation: 'match' | 'approve') {
    if (busy || !canManage) return

    setBusy(true)
    setError('')
    setSuccess('')

    try {
      const invoice = await api<Invoice>(
        token, `invoices/${id}/${operation}`, 'POST',
      )

      setInvoices((current) =>
        current.map((item) => item.id === id ? invoice : item),
      )

      setSuccess(
        `Invoice #${id} ${operation === 'match' ? 'matched' : 'approved'}.`,
      )
    } catch (exception) {
      setError(errorText(exception))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {error && <div className="error-message" role="alert">{error}</div>}
      {success && <div className="success-message" role="status">{success}</div>}

      {canManage && (
        <section className="requests-card create-card">
          <h2>Create invoice</h2>
          <p className="muted">
            One invoice per issued order. Matching requires the same amount
            and all goods fully received.
          </p>

          <form onSubmit={create}>
            <label htmlFor="invoice-order">Issued order</label>
            <select
              id="invoice-order"
              value={orderId}
              onChange={(event) => {
                setOrderId(event.target.value)
                setAmount(
                  String(
                    orders.find((order) =>
                      order.id === Number(event.target.value),
                    )?.totalAmount ?? '',
                  ),
                )
              }}
              disabled={loading || busy}
              required
            >
              <option value="">Select an order</option>
              {orders
                .filter((order) =>
                  order.status === 'Issued' &&
                  !invoices.some((invoice) =>
                    invoice.purchaseOrderId === order.id,
                  ),
                )
                .map((order) => (
                  <option key={order.id} value={order.id}>
                    Order #{order.id} — NZD {money(order.totalAmount)}
                  </option>
                ))}
            </select>

            <label htmlFor="invoice-number">Invoice number</label>
            <input
              id="invoice-number"
              value={number}
              onChange={(event) => setNumber(event.target.value)}
              minLength={2}
              maxLength={100}
              disabled={busy}
              required
            />

            <label htmlFor="invoice-date">Invoice date</label>
            <input
              id="invoice-date"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              disabled={busy}
              required
            />

            <label htmlFor="invoice-amount">Total amount (NZD)</label>
            <input
              id="invoice-amount"
              type="number"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              min="0.01"
              max="10000000"
              step="0.01"
              disabled={busy}
              required
            />

            <button disabled={busy || loading}>Create invoice</button>
          </form>
        </section>
      )}

      <section className="requests-card">
        <div className="section-heading">
          <h1>Invoices</h1>
          <button
            type="button"
            className="secondary"
            disabled={busy || loading}
            onClick={() => {
              setLoading(true)
              setError('')
              setSuccess('')
              setRevision((value) => value + 1)
            }}
          >
            Refresh
          </button>
        </div>

        {loading ? (
          <p>Loading…</p>
        ) : invoices.length === 0 ? (
          <p>No invoices yet.</p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Invoice</th><th>Order</th><th>Date</th>
                  <th>Amount</th><th>Status</th>
                  {canManage && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {invoices.map((invoice) => (
                  <tr key={invoice.id}>
                    <td>{invoice.invoiceNumber}</td>
                    <td>#{invoice.purchaseOrderId}</td>
                    <td>{invoice.invoiceDate}</td>
                    <td>{invoice.currency} {money(invoice.totalAmount)}</td>
                    <td>
                      <span className={`status status-${invoice.status}`}>
                        {invoice.status}
                      </span>
                    </td>

                    {canManage && (
                      <td>
                        {invoice.status === 'PendingMatch' ? (
                          <button
                            type="button"
                            className="secondary"
                            onClick={() => action(invoice.id, 'match')}
                            disabled={busy}
                          >
                            Match
                          </button>
                        ) : invoice.status === 'Matched' ? (
                          <button
                            type="button"
                            onClick={() => action(invoice.id, 'approve')}
                            disabled={busy}
                          >
                            Approve
                          </button>
                        ) : null}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}