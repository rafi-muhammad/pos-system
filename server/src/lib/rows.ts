export type Role = 'owner' | 'kasir'
export type PaymentMethod = 'cash' | 'card' | 'qris'
export type AuditCategory =
  | 'auth'
  | 'product'
  | 'order'
  | 'shift'
  | 'settings'
  | 'security'

export interface UserRow {
  id: string
  username: string
  name: string
  role: Role
  active: number
  pin_hash: string
  failed_attempts: number
  locked_until: string | null
  created_at: string
  updated_at: string
}

export interface SettingsRow {
  id: number
  store_name: string
  tagline: string
  address: string
  phone: string
  cashier: string
  tax_pct: number
  service_pct: number
  cashier_discount_limit_pct: number
  monthly_target: number
  report_charts: string | null
  owner_pos_preview: number
  updated_at: string
}

export interface CategoryRow {
  id: string
  name: string
  icon: string
  sort_order: number
  active: number
  image_id?: string | null
}

export interface ProductRow {
  id: string
  sku: string
  name: string
  category_id: string
  price: number
  cost: number
  stock: number
  emoji: string
  description: string | null
  active: number
  deleted_at: string | null
  created_at: string
  updated_at: string
  image_id: string | null
}

export interface OrderRow {
  id: string
  client_id: string
  number: string
  shift_id: string
  cashier_id: string
  cashier: string
  business_date: string
  created_at: string
  status: 'paid' | 'partially_refunded' | 'refunded'
  method: PaymentMethod
  subtotal: number
  discount_pct: number
  discount: number
  tax_pct: number
  tax: number
  service_pct: number
  service: number
  rounding: number
  total: number
  tendered: number
  change: number
  refunded_total: number
}

export interface OrderLineRow {
  id: string
  order_id: string
  product_id: string | null
  name: string
  emoji: string
  unit_price: number
  unit_cost: number
  qty: number
  note: string | null
  line_total: number
}

export interface StockMovementRow {
  id: string
  product_id: string
  at: string
  type: 'initial' | 'sale' | 'refund' | 'restock' | 'adjustment'
  qty_delta: number
  reference_type: string | null
  reference_id: string | null
  note: string | null
  actor_id: string | null
  actor_name: string
}

export interface ShiftRow {
  id: string
  code: string
  cashier_id: string
  cashier_name: string
  business_date: string
  opened_at: string
  closed_at: string | null
  opening_cash: number
  counted_cash: number | null
  expected_cash: number | null
  difference: number | null
  note: string | null
  status: 'open' | 'closed'
  closed_by: string | null
  created_at: string
}

export interface ShiftSnapshotRow {
  shift_id: string
  order_count: number
  gross_sales: number
  cash_sales: number
  card_sales: number
  qris_sales: number
  refunds: number
  cash_refunds: number
  cash_in: number
  cash_out: number
  computed_at: string
}

export interface CashMovementRow {
  id: string
  shift_id: string
  at: string
  type: 'in' | 'out'
  amount: number
  reason: string
  actor_id: string
  actor_name: string
}

export interface AuditRow {
  id: string
  at: string
  actor_id: string | null
  actor_name: string
  role: Role | 'system'
  category: AuditCategory
  action: string
  summary: string
  entity_type: string | null
  entity_id: string | null
  metadata: string | null
  request_id: string | null
}

export interface ApprovalRow {
  id: string
  token_hash: string
  purpose: string
  payload_hash: string
  requested_by: string
  approved_by: string
  created_at: string
  expires_at: string
  consumed_at: string | null
}
