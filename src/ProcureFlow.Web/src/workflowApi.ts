export async function workflowApi<T>(
  token: string,
  path: string,
  method = 'GET',
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(`/api/${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body === undefined
        ? {}
        : { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  })

  const data = await response.json().catch(() => null)

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error('Session expired. Please sign out and sign in again.')
    }

    if (response.status === 403) {
      throw new Error('Your account does not have permission for this action.')
    }

    const message =
      data?.message ??
      (data?.errors
        ? Object.values(data.errors).flat().join(' ')
        : data?.title)

    throw new Error(message ?? `Request failed (${response.status}).`)
  }

  return data as T
}

export type OrderItem = {
  id: number
  description: string
  quantity: number
  unitPrice: number
}

export type Order = {
  id: number
  purchaseRequestId: number
  supplierId: number
  totalAmount: number
  currency: string
  status: string
  items: OrderItem[]
}

export type RequestOption = {
  id: number
  title: string
  totalAmount: number
  status: string
}

export type SupplierOption = {
  id: number
  name: string
  isActive: boolean
}

export type Delivery = {
  purchaseOrderId: number
  deliveryStatus: string
  items: {
    itemId: number
    description: string
    quantityOrdered: number
    quantityReceived: number
    quantityRemaining: number
  }[]
}

export type Invoice = {
  id: number
  purchaseOrderId: number
  invoiceNumber: string
  invoiceDate: string
  totalAmount: number
  currency: string
  status: string
}

export type WorkflowProps = {
  token: string
  canManage: boolean
}

export const money = (value: number) =>
  value.toLocaleString('en-NZ', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })

export const errorText = (error: unknown) =>
  error instanceof Error
    ? error.message
    : 'Unable to connect to the API.'