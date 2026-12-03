import { useState } from 'react'
import type { FormEvent } from 'react'
import Suppliers from './Suppliers'
import PurchaseOrders from './PurchaseOrders'
import GoodsReceipts from './GoodsReceipts'
import Invoices from './Invoices'
import { workflowApi as api, errorText, money } from './workflowApi'
import './App.css'
import AiAssistant from './AiAssistant'

type Page = 'requests' | 'suppliers' | 'orders' | 'receipts' | 'invoices'

type PurchaseRequest = {
  id: number
  title: string
  totalAmount: number
  currency: string
  status: string
  createdByUserId: string | null
}

type CurrentUser = {
  id: string
  email: string | null
  roles: string[]
}

const pages: { key: Page; label: string }[] = [
  { key: 'requests', label: 'Purchase requests' },
  { key: 'suppliers', label: 'Suppliers' },
  { key: 'orders', label: 'Purchase orders' },
  { key: 'receipts', label: 'Goods receipts' },
  { key: 'invoices', label: 'Invoices' },
]

function App() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [token, setToken] = useState<string | null>(null)
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null)
  const [requests, setRequests] = useState<PurchaseRequest[]>([])
  const [page, setPage] = useState<Page>('requests')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [busy, setBusy] = useState(false)
  const [title, setTitle] = useState('')
  const [amount, setAmount] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)

  const isAdmin = currentUser?.roles.includes('Admin') ?? false

  const canCreate =
    isAdmin || (currentUser?.roles.includes('Employee') ?? false)

  const canApprove =
    isAdmin || (currentUser?.roles.includes('Manager') ?? false)

  const canProcure =
    isAdmin || (currentUser?.roles.includes('Procurement') ?? false)

  const canFinance =
    isAdmin || (currentUser?.roles.includes('Finance') ?? false)

  function canManageDraft(request: PurchaseRequest) {
    return (
      request.status === 'Draft' &&
      canCreate &&
      (isAdmin || request.createdByUserId === currentUser?.id)
    )
  }

  function clearSession() {
    setToken(null)
    setCurrentUser(null)
    setRequests([])
    setPassword('')
    setTitle('')
    setAmount('')
    setEditingId(null)
    setPage('requests')
  }

  function signOut() {
    clearSession()
    setError('')
    setSuccess('')
  }

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return

    setBusy(true)
    setError('')
    setSuccess('')

    try {
      const response = await fetch('/api/auth/login?useCookies=false', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      })

      if (!response.ok) {
        throw new Error(
          response.status === 401
            ? 'Sign-in failed. Check your email and password.'
            : `Sign-in failed (${response.status}). Check that the API is running.`,
        )
      }

      const data = await response.json()

      if (typeof data.accessToken !== 'string' || !data.accessToken) {
        throw new Error('The server did not return an access token.')
      }

      const user = await api<CurrentUser>(data.accessToken, 'me')
      const list = await api<PurchaseRequest[]>(
        data.accessToken, 'purchase-requests',
      )

      setCurrentUser(user)
      setRequests(list)
      setToken(data.accessToken)
      setPassword('')
    } catch (exception) {
      setError(errorText(exception))
    } finally {
      setBusy(false)
    }
  }

  async function refreshRequests() {
    if (!token || busy) return

    setBusy(true)
    setError('')
    setSuccess('')

    try {
      setRequests(await api<PurchaseRequest[]>(token, 'purchase-requests'))
    } catch (exception) {
      setError(errorText(exception))
    } finally {
      setBusy(false)
    }
  }

  function editDraft(request: PurchaseRequest) {
    if (busy || !canManageDraft(request)) return

    setEditingId(request.id)
    setTitle(request.title)
    setAmount(String(request.totalAmount))
    setError('')
    setSuccess('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function cancelEdit() {
    setEditingId(null)
    setTitle('')
    setAmount('')
    setError('')
    setSuccess('')
  }

  async function saveRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!token || busy || !canCreate) return

    setError('')
    setSuccess('')

    const trimmedTitle = title.trim()
    const totalAmount = Number(amount)

    if (trimmedTitle.length < 3 || trimmedTitle.length > 200) {
      setError('Enter a title between 3 and 200 characters.')
      return
    }

    if (
      !Number.isFinite(totalAmount) ||
      totalAmount < 0.01 ||
      totalAmount > 10000000
    ) {
      setError('Enter an amount between 0.01 and 10,000,000.')
      return
    }

    const id = editingId
    setBusy(true)

    try {
      const saved = await api<PurchaseRequest>(
        token,
        id === null ? 'purchase-requests' : `purchase-requests/${id}`,
        id === null ? 'POST' : 'PUT',
        {
          title: trimmedTitle,
          totalAmount,
          currency: 'NZD',
        },
      )

      setRequests((current) =>
        id === null
          ? [saved, ...current]
          : current.map((request) => request.id === saved.id ? saved : request),
      )

      setEditingId(null)
      setTitle('')
      setAmount('')
      setSuccess(
        id === null
          ? `Purchase request #${saved.id} created as a draft.`
          : `Purchase request #${saved.id} updated.`,
      )
    } catch (exception) {
      setError(errorText(exception))
    } finally {
      setBusy(false)
    }
  }

  async function requestAction(
    request: PurchaseRequest,
    action: 'submit' | 'approve' | 'reject',
  ) {
    if (!token || busy || editingId !== null) return
    if (action === 'submit' && !canManageDraft(request)) return
    if (action !== 'submit' && !canApprove) return

    setBusy(true)
    setError('')
    setSuccess('')

    try {
      const updated = await api<PurchaseRequest>(
        token,
        `purchase-requests/${request.id}/${action}`,
        'POST',
      )

      setRequests((current) =>
        current.map((item) => item.id === updated.id ? updated : item),
      )

      const result = {
        submit: 'submitted for approval',
        approve: 'approved',
        reject: 'rejected',
      }

      setSuccess(`Purchase request #${updated.id} ${result[action]}.`)
    } catch (exception) {
      setError(errorText(exception))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <span className="brand">ProcureFlow</span>
          <p>Procurement and approvals</p>

          {currentUser && (
            <p className="muted">
              {currentUser.email ?? email}
              {' · '}
              {currentUser.roles.join(', ') || 'No role assigned'}
            </p>
          )}
        </div>

        {token && (
          <button
            type="button"
            className="secondary"
            onClick={signOut}
            disabled={busy}
          >
            Sign out
          </button>
        )}
      </header>

      <main>
        {token && (
          <nav
            className="request-actions page-navigation"
            aria-label="Main navigation"
          >
            {pages.map((item) => (
              <button
                key={item.key}
                type="button"
                className={page === item.key ? '' : 'secondary'}
                aria-pressed={page === item.key}
                disabled={busy || editingId !== null}
                onClick={() => {
                  setPage(item.key)
                  setError('')
                  setSuccess('')
                }}
              >
                {item.label}
              </button>
            ))}
          </nav>
        )}
        {token && currentUser && (
  <AiAssistant
    key={currentUser.id}
    token={token}
    userId={currentUser.id}
    canReviewRequests={
      isAdmin ||
      currentUser.roles.some((role) =>
        ['Manager', 'Procurement', 'Finance'].includes(role),
      )
    }
    canFinance={canFinance}
  />
)}

        {error && <div className="error-message" role="alert">{error}</div>}
        {success && <div className="success-message" role="status">{success}</div>}

        {!token ? (
          <section className="login-card">
            <span className="eyebrow">WELCOME BACK</span>
            <h1>Sign in to ProcureFlow</h1>
            <p className="muted">Use your registered account to continue.</p>

            <form onSubmit={signIn}>
              <label htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                disabled={busy}
              />

              <label htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                disabled={busy}
              />

              <button disabled={busy}>
                {busy ? 'Signing in…' : 'Sign in'}
              </button>
            </form>
          </section>
        ) : page === 'suppliers' ? (
          <Suppliers
            token={token}
            canManage={canProcure}
            onSessionExpired={() => {
              clearSession()
              setError('Your session has expired. Please sign in again.')
            }}
          />
        ) : page === 'orders' ? (
          <PurchaseOrders token={token} canManage={canProcure} />
        ) : page === 'receipts' ? (
          <GoodsReceipts token={token} canManage={canProcure} />
        ) : page === 'invoices' ? (
          <Invoices token={token} canManage={canFinance} />
        ) : (
          <>
            {canCreate && (
              <section className="requests-card create-card">
                <span className="eyebrow">
                  {editingId === null ? 'NEW REQUEST' : 'EDIT DRAFT'}
                </span>
                <h2>
                  {editingId === null
                    ? 'Create purchase request'
                    : `Edit purchase request #${editingId}`}
                </h2>

                <form onSubmit={saveRequest}>
                  <label htmlFor="request-title">Title</label>
                  <input
                    id="request-title"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    minLength={3}
                    maxLength={200}
                    required
                    disabled={busy}
                  />

                  <div className="request-fields">
                    <div>
                      <label htmlFor="request-amount">Total amount</label>
                      <input
                        id="request-amount"
                        type="number"
                        inputMode="decimal"
                        value={amount}
                        onChange={(event) => setAmount(event.target.value)}
                        min="0.01"
                        max="10000000"
                        step="0.01"
                        required
                        disabled={busy}
                      />
                    </div>
                    <div>
                      <label htmlFor="request-currency">Currency</label>
                      <input id="request-currency" value="NZD" readOnly />
                    </div>
                  </div>

                  <div className="request-actions">
                    <button disabled={busy}>
                      {busy
                        ? 'Please wait…'
                        : editingId === null ? 'Create draft' : 'Save changes'}
                    </button>

                    {editingId !== null && (
                      <button
                        type="button"
                        className="secondary"
                        onClick={cancelEdit}
                        disabled={busy}
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>
              </section>
            )}

            <section className="requests-card" aria-busy={busy}>
              <div className="section-heading">
                <div>
                  <span className="eyebrow">PROCUREMENT</span>
                  <h1>Purchase requests</h1>
                  <p className="muted">{requests.length} requests</p>
                </div>
                <button
                  type="button"
                  className="secondary"
                  onClick={refreshRequests}
                  disabled={busy}
                >
                  Refresh
                </button>
              </div>

              {requests.length === 0 ? (
                <p>No requests to display.</p>
              ) : (
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>ID</th><th>Title</th><th>Amount</th>
                        <th>Status</th><th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {requests.map((request) => (
                        <tr key={request.id}>
                          <td>#{request.id}</td>
                          <td>{request.title}</td>
                          <td>{request.currency} {money(request.totalAmount)}</td>
                          <td>
                            <span className={`status status-${request.status}`}>
                              {request.status}
                            </span>
                          </td>
                          <td>
                            <div className="request-actions">
                              {canManageDraft(request) && (
                                <>
                                  <button
                                    type="button"
                                    className="secondary"
                                    onClick={() => editDraft(request)}
                                    disabled={busy || editingId !== null}
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    className="secondary"
                                    onClick={() => requestAction(request, 'submit')}
                                    disabled={busy || editingId !== null}
                                  >
                                    Submit for approval
                                  </button>
                                </>
                              )}

                              {request.status === 'Submitted' && canApprove && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => requestAction(request, 'approve')}
                                    disabled={busy || editingId !== null}
                                  >
                                    Approve
                                  </button>
                                  <button
                                    type="button"
                                    className="secondary"
                                    onClick={() => requestAction(request, 'reject')}
                                    disabled={busy || editingId !== null}
                                  >
                                    Reject
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  )
}

export default App