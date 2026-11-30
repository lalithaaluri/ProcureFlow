import { useState } from 'react'
import type { FormEvent } from 'react'
import Suppliers from './Suppliers'
import './App.css'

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

async function responseError(response: Response): Promise<string> {
  const body = await response.json().catch(() => null)

  if (body?.message) return body.message

  if (body?.errors) {
    return Object.values(body.errors).flat().join(' ')
  }

  if (response.status === 401) {
    return 'Your session has expired. Please sign in again.'
  }

  if (response.status === 403) {
    return 'Your account does not have permission for this action.'
  }

  return body?.title ?? `Request failed (${response.status}).`
}

function App() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [token, setToken] = useState<string | null>(null)
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null)
  const [requests, setRequests] = useState<PurchaseRequest[]>([])
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [busy, setBusy] = useState(false)
  const [title, setTitle] = useState('')
  const [amount, setAmount] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [page, setPage] = useState<'requests' | 'suppliers'>('requests')

  const isAdmin = currentUser?.roles.includes('Admin') ?? false

  const canCreate =
    isAdmin || (currentUser?.roles.includes('Employee') ?? false)

  const canApprove =
    isAdmin || (currentUser?.roles.includes('Manager') ?? false)

  const canManageSuppliers =
    isAdmin || (currentUser?.roles.includes('Procurement') ?? false)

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

  async function loadRequests(accessToken: string) {
    const response = await fetch('/api/purchase-requests', {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    })

    if (!response.ok) {
      if (response.status === 401) clearSession()
      throw new Error(await responseError(response))
    }

    const data: PurchaseRequest[] = await response.json()
    setRequests(data)
  }

  async function loadCurrentUser(accessToken: string) {
    const response = await fetch('/api/me', {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    })

    if (!response.ok) {
      clearSession()
      throw new Error(await responseError(response))
    }

    const user: CurrentUser = await response.json()
    setCurrentUser(user)
  }

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return

    setError('')
    setSuccess('')
    setBusy(true)

    try {
      const response = await fetch('/api/auth/login?useCookies=false', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      })

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error('Sign-in failed. Check your email and password.')
        }

        throw new Error(await responseError(response))
      }

      const data = await response.json()

      if (typeof data.accessToken !== 'string' || !data.accessToken) {
        throw new Error('The server did not return an access token.')
      }

      await loadCurrentUser(data.accessToken)
      setToken(data.accessToken)
      setPassword('')
      await loadRequests(data.accessToken)
    } catch (exception) {
      setError(
        exception instanceof Error
          ? exception.message
          : 'Unable to connect. Please try again.',
      )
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
      await loadRequests(token)
    } catch (exception) {
      setError(
        exception instanceof Error
          ? exception.message
          : 'Unable to load requests.',
      )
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

    const requestId = editingId
    setBusy(true)

    try {
      const response = await fetch(
        requestId === null
          ? '/api/purchase-requests'
          : `/api/purchase-requests/${requestId}`,
        {
          method: requestId === null ? 'POST' : 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            title: trimmedTitle,
            totalAmount,
            currency: 'NZD',
          }),
        },
      )

      if (!response.ok) {
        if (response.status === 401) clearSession()

        if (response.status === 404) {
          throw new Error(
            'Request not found, or you do not have permission to edit it.',
          )
        }

        throw new Error(await responseError(response))
      }

      const saved: PurchaseRequest = await response.json()

      setRequests((current) =>
        requestId === null
          ? [saved, ...current]
          : current.map((request) =>
              request.id === saved.id ? saved : request,
            ),
      )

      setSuccess(
        requestId === null
          ? `Purchase request #${saved.id} created as a draft.`
          : `Purchase request #${saved.id} updated.`,
      )

      setEditingId(null)
      setTitle('')
      setAmount('')
    } catch (exception) {
      setError(
        exception instanceof Error
          ? exception.message
          : 'Unable to save the purchase request.',
      )
    } finally {
      setBusy(false)
    }
  }

  async function submitRequest(request: PurchaseRequest) {
    if (
      !token ||
      busy ||
      editingId !== null ||
      !canManageDraft(request)
    ) {
      return
    }

    setError('')
    setSuccess('')
    setBusy(true)

    try {
      const response = await fetch(
        `/api/purchase-requests/${request.id}/submit`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      )

      if (!response.ok) {
        if (response.status === 401) clearSession()

        if (response.status === 404) {
          throw new Error(
            'Request not found, or you do not have permission to submit it.',
          )
        }

        throw new Error(await responseError(response))
      }

      const updated: PurchaseRequest = await response.json()

      setRequests((current) =>
        current.map((item) =>
          item.id === updated.id ? updated : item,
        ),
      )

      setSuccess(`Purchase request #${updated.id} submitted for approval.`)
    } catch (exception) {
      setError(
        exception instanceof Error
          ? exception.message
          : 'Unable to submit the purchase request.',
      )
    } finally {
      setBusy(false)
    }
  }

  async function reviewRequest(
    id: number,
    action: 'approve' | 'reject',
  ) {
    if (!token || busy || !canApprove || editingId !== null) return

    setError('')
    setSuccess('')
    setBusy(true)

    try {
      const response = await fetch(
        `/api/purchase-requests/${id}/${action}`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      )

      if (!response.ok) {
        if (response.status === 401) clearSession()
        throw new Error(await responseError(response))
      }

      const updated: PurchaseRequest = await response.json()

      setRequests((current) =>
        current.map((request) =>
          request.id === updated.id ? updated : request,
        ),
      )

      setSuccess(
        `Purchase request #${updated.id} ${
          action === 'approve' ? 'approved' : 'rejected'
        }.`,
      )
    } catch (exception) {
      setError(
        exception instanceof Error
          ? exception.message
          : 'Unable to update the purchase request.',
      )
    } finally {
      setBusy(false)
    }
  }

  function changePage(nextPage: 'requests' | 'suppliers') {
    setPage(nextPage)
    setError('')
    setSuccess('')
  }

  function signOut() {
    clearSession()
    setError('')
    setSuccess('')
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <span className="brand">ProcureFlow</span>
          <p>Purchase requests and approvals</p>

          {currentUser && (
            <p className="muted">
              {currentUser.email ?? email}
              {' · '}
              {currentUser.roles.length > 0
                ? currentUser.roles.join(', ')
                : 'No role assigned'}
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
            <button
              type="button"
              className={page === 'requests' ? '' : 'secondary'}
              onClick={() => changePage('requests')}
              disabled={busy || editingId !== null}
              aria-pressed={page === 'requests'}
            >
              Purchase requests
            </button>

            <button
              type="button"
              className={page === 'suppliers' ? '' : 'secondary'}
              onClick={() => changePage('suppliers')}
              disabled={busy || editingId !== null}
              aria-pressed={page === 'suppliers'}
            >
              Suppliers
            </button>
          </nav>
        )}

        {error && (
          <div className="error-message" role="alert">
            {error}
          </div>
        )}

        {success && (
          <div className="success-message" role="status">
            {success}
          </div>
        )}

        {!token ? (
          <section className="login-card">
            <span className="eyebrow">WELCOME BACK</span>
            <h1>Sign in to ProcureFlow</h1>
            <p className="muted">
              Use your registered account to continue.
            </p>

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

              <button type="submit" disabled={busy}>
                {busy ? 'Signing in…' : 'Sign in'}
              </button>
            </form>
          </section>
        ) : page === 'suppliers' ? (
          <Suppliers
            token={token}
            canManage={canManageSuppliers}
            onSessionExpired={() => {
              clearSession()
              setError('Your session has expired. Please sign in again.')
            }}
          />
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

                <p className="muted">
                  {editingId === null
                    ? 'Save a draft before submitting it for approval.'
                    : 'Update your draft before submitting it for approval.'}
                </p>

                <form onSubmit={saveRequest}>
                  <label htmlFor="request-title">Title</label>
                  <input
                    id="request-title"
                    type="text"
                    placeholder="For example, office monitors"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    minLength={3}
                    maxLength={200}
                    required
                    disabled={busy}
                  />

                  <div className="request-fields">
                    <div>
                      <label htmlFor="request-amount">
                        Total amount
                      </label>
                      <input
                        id="request-amount"
                        type="number"
                        inputMode="decimal"
                        placeholder="0.00"
                        value={amount}
                        onChange={(event) =>
                          setAmount(event.target.value)
                        }
                        min="0.01"
                        max="10000000"
                        step="0.01"
                        required
                        disabled={busy}
                      />
                    </div>

                    <div>
                      <label htmlFor="request-currency">
                        Currency
                      </label>
                      <input
                        id="request-currency"
                        type="text"
                        value="NZD"
                        readOnly
                      />
                    </div>
                  </div>

                  <div className="request-actions">
                    <button type="submit" disabled={busy}>
                      {busy
                        ? 'Please wait…'
                        : editingId === null
                          ? 'Create draft'
                          : 'Save changes'}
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
                  <p className="muted">
                    {requests.length} request
                    {requests.length === 1 ? '' : 's'}
                  </p>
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
                <p>
                  {busy
                    ? 'Loading requests…'
                    : 'No requests to display.'}
                </p>
              ) : (
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Title</th>
                        <th>Amount</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>

                    <tbody>
                      {requests.map((request) => (
                        <tr key={request.id}>
                          <td>#{request.id}</td>
                          <td>{request.title}</td>

                          <td>
                            {request.currency}{' '}
                            {request.totalAmount.toLocaleString(
                              'en-NZ',
                              {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              },
                            )}
                          </td>

                          <td>
                            <span
                              className={`status status-${request.status}`}
                            >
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
                                    onClick={() => submitRequest(request)}
                                    disabled={busy || editingId !== null}
                                  >
                                    Submit for approval
                                  </button>
                                </>
                              )}

                              {request.status === 'Submitted' &&
                                canApprove && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        reviewRequest(
                                          request.id,
                                          'approve',
                                        )
                                      }
                                      disabled={
                                        busy || editingId !== null
                                      }
                                    >
                                      Approve
                                    </button>

                                    <button
                                      type="button"
                                      className="secondary"
                                      onClick={() =>
                                        reviewRequest(
                                          request.id,
                                          'reject',
                                        )
                                      }
                                      disabled={
                                        busy || editingId !== null
                                      }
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