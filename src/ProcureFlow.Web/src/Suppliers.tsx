import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'

type Supplier = {
  id: number
  name: string
  email: string
  phone: string
  isActive: boolean
}

type Props = {
  token: string
  canManage: boolean
  onSessionExpired: () => void
}

async function getError(response: Response): Promise<string> {
  const body = await response.json().catch(() => null)

  if (body?.message) return body.message
  if (body?.errors) {
    return Object.values(body.errors).flat().join(' ')
  }

  if (response.status === 401) return 'Session expired. Please sign in again.'
  if (response.status === 403) return 'You do not have permission for this action.'

  return body?.title ?? `Request failed (${response.status}).`
}

export default function Suppliers({
  token,
  canManage,
  onSessionExpired,
}: Props) {
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function load() {
      try {
        const response = await fetch('/api/suppliers', {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        })

        if (!response.ok) throw new Error(await getError(response))

        const data: Supplier[] = await response.json()
        if (!controller.signal.aborted) setSuppliers(data)
      } catch (exception) {
        if (!controller.signal.aborted) {
          setError(
            exception instanceof Error
              ? exception.message
              : 'Unable to load suppliers.',
          )
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void load()
    return () => controller.abort()
  }, [token])

  function resetForm() {
    setEditingId(null)
    setName('')
    setEmail('')
    setPhone('')
  }

  function editSupplier(supplier: Supplier) {
    setEditingId(supplier.id)
    setName(supplier.name)
    setEmail(supplier.email)
    setPhone(supplier.phone)
    setError('')
    setSuccess('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function saveSupplier(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || loading || !canManage) return

    setError('')
    setSuccess('')

    if (name.trim().length < 2) {
      setError('Enter a supplier name between 2 and 200 characters.')
      return
    }

    setBusy(true)

    try {
      const response = await fetch(
        editingId === null
          ? '/api/suppliers'
          : `/api/suppliers/${editingId}`,
        {
          method: editingId === null ? 'POST' : 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name: name.trim(),
            email: email.trim(),
            phone: phone.trim(),
          }),
        },
      )

      if (!response.ok) {
        const message = await getError(response)
        if (response.status === 401) onSessionExpired()
        throw new Error(message)
      }

      const saved: Supplier = await response.json()

      setSuppliers((current) =>
        editingId === null
          ? [saved, ...current]
          : current.map((item) => item.id === saved.id ? saved : item),
      )

      setSuccess(
        editingId === null ? 'Supplier created.' : 'Supplier updated.',
      )
      resetForm()
    } catch (exception) {
      setError(
        exception instanceof Error ? exception.message : 'Unable to save supplier.',
      )
    } finally {
      setBusy(false)
    }
  }

  async function toggleStatus(supplier: Supplier) {
    if (busy || !canManage || editingId !== null) return

    setBusy(true)
    setError('')
    setSuccess('')

    try {
      const response = await fetch(`/api/suppliers/${supplier.id}/status`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ isActive: !supplier.isActive }),
      })

      if (!response.ok) {
        const message = await getError(response)
        if (response.status === 401) onSessionExpired()
        throw new Error(message)
      }

      const updated: Supplier = await response.json()

      setSuppliers((current) =>
        current.map((item) => item.id === updated.id ? updated : item),
      )
      setSuccess(
        `Supplier ${updated.isActive ? 'activated' : 'deactivated'}.`,
      )
    } catch (exception) {
      setError(
        exception instanceof Error
          ? exception.message
          : 'Unable to update supplier status.',
      )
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
          <span className="eyebrow">SUPPLIER MANAGEMENT</span>
          <h2>{editingId === null ? 'Create supplier' : `Edit supplier #${editingId}`}</h2>

          <form onSubmit={saveSupplier}>
            <label htmlFor="supplier-name">Supplier name</label>
            <input
              id="supplier-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              minLength={2}
              maxLength={200}
              required
              disabled={busy || loading}
            />

            <label htmlFor="supplier-email">Email</label>
            <input
              id="supplier-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              maxLength={254}
              required
              disabled={busy || loading}
            />

            <label htmlFor="supplier-phone">Phone (optional)</label>
            <input
              id="supplier-phone"
              type="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              maxLength={30}
              disabled={busy || loading}
            />

            <div className="request-actions">
              <button type="submit" disabled={busy || loading}>
                {busy ? 'Please wait…' : editingId === null ? 'Create supplier' : 'Save changes'}
              </button>

              {editingId !== null && (
                <button
                  type="button"
                  className="secondary"
                  onClick={resetForm}
                  disabled={busy}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>
      )}

      <section className="requests-card" aria-busy={busy || loading}>
        <span className="eyebrow">PROCUREMENT</span>
        <h1>Suppliers</h1>

        {loading ? (
          <p>Loading suppliers…</p>
        ) : suppliers.length === 0 ? (
          <p>No suppliers to display.</p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Status</th>
                  {canManage && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {suppliers.map((supplier) => (
                  <tr key={supplier.id}>
                    <td>{supplier.name}</td>
                    <td>{supplier.email}</td>
                    <td>{supplier.phone || '—'}</td>
                    <td>
                      <span className={`status status-${supplier.isActive ? 'Approved' : 'Rejected'}`}>
                        {supplier.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    {canManage && (
                      <td>
                        <div className="request-actions">
                          <button
                            type="button"
                            className="secondary"
                            onClick={() => editSupplier(supplier)}
                            disabled={busy || editingId !== null}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="secondary"
                            onClick={() => toggleStatus(supplier)}
                            disabled={busy || editingId !== null}
                          >
                            {supplier.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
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