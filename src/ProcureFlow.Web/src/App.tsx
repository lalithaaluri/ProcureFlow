import { useState } from 'react'
import type { FormEvent } from 'react'
import './App.css'

type PurchaseRequest = {
  id: number
  title: string
  totalAmount: number
  currency: string
  status: string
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
  const [requests, setRequests] = useState<PurchaseRequest[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function loadRequests(accessToken: string) {
    const response = await fetch('/api/purchase-requests', {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    })

    if (!response.ok) {
      if (response.status === 401) {
        setToken(null)
        setRequests([])
      }

      throw new Error(await responseError(response))
    }

    const data: PurchaseRequest[] = await response.json()
    setRequests(data)
  }

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setBusy(true)

    try {
      const response = await fetch('/api/auth/login?useCookies=false', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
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
    if (!token) return

    setBusy(true)
    setError('')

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

  function signOut() {
    setToken(null)
    setRequests([])
    setPassword('')
    setError('')
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <span className="brand">ProcureFlow</span>
          <p>Purchase requests and approvals</p>
        </div>

        {token && (
          <button
            className="secondary"
            onClick={signOut}
            disabled={busy}
          >
            Sign out
          </button>
        )}
      </header>

      <main>
        {error && (
          <div className="error-message" role="alert">
            {error}
          </div>
        )}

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

              <button type="submit" disabled={busy}>
                {busy ? 'Signing in…' : 'Sign in'}
              </button>
            </form>
          </section>
        ) : (
          <section className="requests-card" aria-busy={busy}>
            <div className="section-heading">
              <div>
                <span className="eyebrow">PROCUREMENT</span>
                <h1>Purchase requests</h1>
                <p className="muted">
                  {requests.length} request{requests.length === 1 ? '' : 's'}
                </p>
              </div>

              <button
                className="secondary"
                onClick={refreshRequests}
                disabled={busy}
              >
                {busy ? 'Loading…' : 'Refresh'}
              </button>
            </div>

            {requests.length === 0 ? (
              <p>{busy ? 'Loading requests…' : 'No requests to display.'}</p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Title</th>
                      <th>Amount</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {requests.map((request) => (
                      <tr key={request.id}>
                        <td>#{request.id}</td>
                        <td>{request.title}</td>
                        <td>
                          {request.currency}{' '}
                          {request.totalAmount.toLocaleString('en-NZ', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </td>
                        <td>
                          <span className={`status status-${request.status}`}>
                            {request.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  )
}

export default App