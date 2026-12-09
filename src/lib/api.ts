import type {
  AnalyticsReport,
  AuditEntry,
  CartLine,
  Category,
  Order,
  PaymentMethod,
  Product,
  ProfitReport,
  Settings,
  Shift,
  StockInput,
  StockMovement,
  User,
} from '../types'

const BASE = '/api/v1'

export class ApiError extends Error {
  status: number
  code: string
  details?: unknown

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

interface ErrorEnvelope {
  error?: { code?: string; message?: string; details?: unknown }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  let response: Response
  try {
    response = await fetch(`${BASE}${path}`, {
      ...init,
      headers,
      credentials: 'same-origin',
    })
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Tidak dapat terhubung ke server POS.')
  }

  if (response.status === 204) return undefined as T

  const text = await response.text()
  const payload = text ? (JSON.parse(text) as unknown) : null

  if (!response.ok) {
    const envelope = payload as ErrorEnvelope | null
    throw new ApiError(
      response.status,
      envelope?.error?.code ?? 'REQUEST_ERROR',
      envelope?.error?.message ?? 'Permintaan gagal diproses.',
      envelope?.error?.details,
    )
  }

  return payload as T
}

export interface BootstrapPayload {
  user: User | null
  permissions: string[]
  settings: Settings
  categories: Category[]
  products: Product[]
  orders: Order[]
  users: User[]
  shifts: Shift[]
  cashMovements: Array<{
    id: string
    shiftId: string
    at: string
    type: 'in' | 'out'
    amount: number
    reason: string
    actorName: string
  }>
  audit: AuditEntry[]
  openShift: Shift | null
}

export interface ProductInput {
  name: string
  sku?: string
  categoryId: string
  emoji?: string
  price: number
  cost?: number
  stock?: number
  active?: boolean
  description?: string
}

export interface CategoryInput {
  name: string
  active?: boolean
}

export interface CreateOrderInput {
  clientId: string
  lines: Array<{ productId: string; qty: number; note?: string }>
  discountPct: number
  serviceEnabled: boolean
  method: PaymentMethod
  tendered: number
  approvalToken?: string
}

export interface OrderResponse {
  order: Order
  duplicate?: boolean
}

export const api = {
  bootstrap: () => request<BootstrapPayload>('/bootstrap'),

  login: (username: string, pin: string) =>
    request<{ user: User; expiresAt: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, pin }),
    }),

  logout: () => request<{ ok: true }>('/auth/logout', { method: 'POST' }),

  createApproval: (input: {
    purpose: 'discount_override' | 'order_refund'
    payload: Record<string, unknown>
    pin: string
    ownerUsername?: string
  }) =>
    request<{ token: string; expiresAt: string; approvedBy: { id: string; name: string } }>(
      '/approvals',
      { method: 'POST', body: JSON.stringify(input) },
    ),

  createProduct: (input: ProductInput) =>
    request<{ product: Product }>('/products', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  listCategories: () =>
    request<{ categories: Category[] }>('/categories'),

  createCategory: (input: CategoryInput) =>
    request<{ category: Category }>('/categories', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateCategory: (id: string, input: Partial<CategoryInput>) =>
    request<{ category: Category }>(`/categories/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  moveCategory: (id: string, direction: 'up' | 'down') =>
    request<{ categories: Category[] }>(
      `/categories/${encodeURIComponent(id)}/move`,
      { method: 'POST', body: JSON.stringify({ direction }) },
    ),

  deleteCategory: (id: string) =>
    request<{ ok: true }>(`/categories/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  uploadCategoryImage: (id: string, file: File) => {
    const form = new FormData()
    form.append('file', file)
    return request<{ category: Category }>(
      `/categories/${encodeURIComponent(id)}/image`,
      { method: 'POST', body: form },
    )
  },

  deleteCategoryImage: (id: string) =>
    request<{ ok: true }>(`/categories/${encodeURIComponent(id)}/image`, {
      method: 'DELETE',
    }),

  updateProduct: (id: string, input: Partial<ProductInput>) =>
    request<{ product: Product }>(`/products/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  deleteProduct: (id: string) =>
    request<{ ok: true }>(`/products/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  recordStock: (id: string, input: StockInput) =>
    request<{ product: Product; movement: StockMovement }>(
      `/products/${encodeURIComponent(id)}/stock`,
      { method: 'POST', body: JSON.stringify(input) },
    ),

  listStockMovements: (id: string, limit = 50) =>
    request<{ movements: StockMovement[] }>(
      `/products/${encodeURIComponent(id)}/stock-movements?limit=${limit}`,
    ),

  uploadProductImage: (id: string, file: File) => {
    const form = new FormData()
    form.append('file', file)
    return request<{ product: Product }>(
      `/products/${encodeURIComponent(id)}/image`,
      { method: 'POST', body: form },
    )
  },

  deleteProductImage: (id: string) =>
    request<{ ok: true }>(`/products/${encodeURIComponent(id)}/image`, {
      method: 'DELETE',
    }),

  openShift: (openingCash: number) =>
    request<{ shift: Shift }>('/shifts', {
      method: 'POST',
      body: JSON.stringify({ openingCash }),
    }),

  closeShift: (id: string, countedCash: number, note?: string) =>
    request<{ shift: Shift }>(`/shifts/${encodeURIComponent(id)}/close`, {
      method: 'POST',
      body: JSON.stringify({ countedCash, note }),
    }),

  addCashMovement: (
    shiftId: string,
    input: { direction: 'in' | 'out'; amount: number; reason: string },
  ) =>
    request<{ movement: unknown }>(
      `/shifts/${encodeURIComponent(shiftId)}/cash-movements`,
      { method: 'POST', body: JSON.stringify(input) },
    ),

  createOrder: (input: CreateOrderInput) =>
    request<OrderResponse>('/orders', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  refundOrder: (
    id: string,
    input: { reason: string; restock?: boolean; approvalToken?: string },
  ) =>
    request<{ order: Order; refunded: number }>(
      `/orders/${encodeURIComponent(id)}/refunds`,
      { method: 'POST', body: JSON.stringify(input) },
    ),

  saveSettings: (settings: Settings) =>
    request<{ settings: Settings }>('/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    }),

  changePin: (userId: string, newPin: string, currentPin?: string) =>
    request<{ ok: true; signedOut: boolean }>('/auth/change-pin', {
      method: 'POST',
      body: JSON.stringify({ userId, newPin, currentPin }),
    }),

  updateUser: (
    id: string,
    input: {
      username?: string
      name?: string
      role?: 'owner' | 'kasir'
      active?: boolean
    },
  ) =>
    request<{ user: User }>(`/users/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  createUser: (input: {
    username: string
    name: string
    role: 'owner' | 'kasir'
    pin: string
  }) =>
    request<{ user: User }>('/users', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  deleteUser: (id: string) =>
    request<{ ok: true }>(`/users/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  profitReport: (from: string, to: string) =>
    request<ProfitReport>(
      `/reports/profit?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
    ),

  analyticsReport: (from: string, to: string) =>
    request<AnalyticsReport>(
      `/reports/analytics?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
    ),

  resetDemo: () =>
    request<{ ok: true }>('/admin/reset', { method: 'POST' }),
}

export function imageUrl(imageId?: string, variant: 'thumb' | 'full' = 'thumb'): string | null {
  if (!imageId) return null
  return `${BASE}/images/${encodeURIComponent(imageId)}?variant=${variant}`
}

/** Builds the server payload from local cart lines. */
export function toOrderLines(
  lines: CartLine[],
): Array<{ productId: string; qty: number; note?: string }> {
  return lines.map((line) => ({
    productId: line.productId,
    qty: line.qty,
    note: line.note,
  }))
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof Error) return error.message
  return 'Terjadi kesalahan yang tidak diketahui.'
}
