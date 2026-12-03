import { useEffect, useState } from 'react'
import { workflowApi as api, errorText, money } from './workflowApi'

type RequestRecord = {
  id: number
  title: string
  createdByUserId: string | null
}

type InvoiceRecord = {
  id: number
  invoiceNumber: string
  totalAmount: number
  currency: string
}

type AiResponse = {
  explanation: string
  notice: string
  generatedAtUtc: string
}

type Props = {
  token: string
  userId: string
  canReviewRequests: boolean
  canFinance: boolean
}

export default function AiAssistant({
  token,
  userId,
  canReviewRequests,
  canFinance,
}: Props) {
  const [requests, setRequests] = useState<RequestRecord[]>([])
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([])
  const [kind, setKind] = useState<'request' | 'invoice'>('request')
  const [recordId, setRecordId] = useState('')
  const [result, setResult] = useState<AiResponse | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    async function load() {
      setLoading(true)
      setError('')

      try {
        const requestList = await api<RequestRecord[]>(
          token, 'purchase-requests', 'GET', undefined, controller.signal,
        )

        const invoiceList = canFinance
          ? await api<InvoiceRecord[]>(
              token, 'invoices', 'GET', undefined, controller.signal,
            )
          : []

        if (controller.signal.aborted) return

        setRequests(
          canReviewRequests
            ? requestList
            : requestList.filter(
                (request) => request.createdByUserId === userId,
              ),
        )
        setInvoices(invoiceList)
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
  }, [token, userId, canReviewRequests, canFinance, revision])

  async function generate() {
    if (!recordId || busy || loading) return

    setBusy(true)
    setError('')
    setResult(null)

    try {
      const path = kind === 'request'
        ? `ai/requests/${recordId}/summary`
        : `ai/invoices/${recordId}/explanation`

      setResult(await api<AiResponse>(token, path, 'POST'))
    } catch (exception) {
      setError(errorText(exception))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="requests-card" aria-busy={busy || loading}>
      <div className="section-heading">
        <h2>AI review assistant</h2>
        <button
          type="button"
          className="secondary"
          disabled={busy || loading}
          onClick={() => {
            setRecordId('')
            setResult(null)
            setRevision((value) => value + 1)
          }}
        >
          Refresh records
        </button>
      </div>

      <p className="muted">
        Generate a summary or explanation for human review.
        This does not change approvals, matching or payments.
      </p>
      <p className="muted">
        The selected record’s details will be sent to Google Gemini.
        Use demo data; free-tier content may be used to improve its products.
      </p>

      <label htmlFor="ai-kind">Review type</label>
      <select
        id="ai-kind"
        value={kind}
        disabled={busy || loading}
        onChange={(event) => {
          setKind(event.target.value as 'request' | 'invoice')
          setRecordId('')
          setResult(null)
          setError('')
        }}
      >
        <option value="request">Purchase request summary</option>
        {canFinance && (
          <option value="invoice">Invoice discrepancy explanation</option>
        )}
      </select>

      <label htmlFor="ai-record">Saved record</label>
      <select
        id="ai-record"
        value={recordId}
        disabled={busy || loading}
        onChange={(event) => {
          setRecordId(event.target.value)
          setResult(null)
          setError('')
        }}
      >
        <option value="">
          {loading ? 'Loading records…' : 'Choose a record'}
        </option>

        {kind === 'request'
          ? requests.map((request) => (
              <option key={request.id} value={request.id}>
                #{request.id} — {request.title}
              </option>
            ))
          : invoices.map((invoice) => (
              <option key={invoice.id} value={invoice.id}>
                {invoice.invoiceNumber} — {invoice.currency}{' '}
                {money(invoice.totalAmount)}
              </option>
            ))}
      </select>

      <div className="request-actions" style={{ marginTop: 16 }}>
        <button
          type="button"
          disabled={!recordId || busy || loading}
          onClick={() => void generate()}
        >
          {busy ? 'Generating…' : 'Generate AI guidance'}
        </button>
      </div>

      {error && (
        <div className="error-message" role="alert">{error}</div>
      )}

      {result && (
        <div role="status" style={{ marginTop: 20 }}>
          <p style={{ whiteSpace: 'pre-wrap' }}>
            {result.explanation}
          </p>
          <p className="muted">{result.notice}</p>
          <small>
            Generated {new Date(result.generatedAtUtc).toLocaleString()}
          </small>
        </div>
      )}
    </section>
  )
}