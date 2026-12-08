export type CategoryId = string

export interface Category {
  id: CategoryId
  name: string
  icon: string
  sortOrder: number
  active: boolean
  /** Server image id; load with `imageUrl(imageId, variant)`. */
  imageId?: string
}

export interface Product {
  id: string
  sku: string
  name: string
  categoryId: CategoryId
  price: number
  cost: number
  stock: number
  emoji: string
  active: boolean
  description?: string
  /** Server image id; load with `imageUrl(imageId, variant)`. */
  imageId?: string
}

export type PaymentMethod = 'cash' | 'card' | 'qris'

export type OrderStatus = 'paid' | 'refunded'

export interface LineItem {
  productId: string
  name: string
  emoji: string
  price: number
  qty: number
  note?: string
  imageId?: string
}

export interface CartLine extends LineItem {
  /** local id so the same product can't appear twice */
  id: string
}

export interface Totals {
  subtotal: number
  discount: number
  tax: number
  service: number
  rounding: number
  total: number
}

export interface Order {
  id: string
  number: string
  createdAt: string
  lines: LineItem[]
  subtotal: number
  discountPct: number
  discount: number
  taxPct: number
  tax: number
  servicePct: number
  service: number
  rounding: number
  total: number
  method: PaymentMethod
  tendered: number
  change: number
  cashier: string
  /** User that handled the sale. */
  cashierId?: string | null
  /** Shift the sale belongs to (null for legacy/seed data without a shift). */
  shiftId?: string | null
  status: OrderStatus
}

export interface Settings {
  storeName: string
  tagline: string
  address: string
  phone: string
  cashier: string
  taxPct: number
  servicePct: number
  /** Highest discount a cashier may apply without owner approval. */
  cashierDiscountLimitPct: number
}

/* ------------------------------------------------------------------ */
/* Stok                                                                */
/* ------------------------------------------------------------------ */

export type StockMovementType =
  | 'initial'
  | 'sale'
  | 'refund'
  | 'restock'
  | 'adjustment'

export interface StockMovement {
  id: string
  at: string
  type: StockMovementType
  qtyDelta: number
  note?: string
  actorName: string
  referenceType?: string
  referenceId?: string
}

export type StockInput =
  | {
      type: 'restock'
      qty: number
      unitCost?: number
      supplier?: string
      note?: string
    }
  | {
      type: 'opname'
      countedStock: number
      note: string
    }

/* ------------------------------------------------------------------ */
/* Laporan laba                                                        */
/* ------------------------------------------------------------------ */

export interface ProfitProductRow {
  productId: string | null
  name: string
  emoji: string
  categoryId: string | null
  categoryName: string
  qty: number
  revenue: number
  cogs: number
  profit: number
  marginPct: number
}

export interface ProfitCategoryRow {
  categoryId: string | null
  categoryName: string
  qty: number
  revenue: number
  cogs: number
  profit: number
  marginPct: number
}

export interface ProfitDailyRow {
  date: string
  revenue: number
  cogs: number
  profit: number
}

export interface ProfitReport {
  from: string
  to: string
  summary: {
    revenue: number
    cogs: number
    profit: number
    marginPct: number
    transactions: number
    items: number
    refunds: { count: number; total: number }
  }
  products: ProfitProductRow[]
  categories: ProfitCategoryRow[]
  daily: ProfitDailyRow[]
}

export interface CartState {
  lines: CartLine[]
  discountPct: number
  serviceEnabled: boolean
  /** Set when an owner approved a discount above the cashier limit. */
  discountApproved?: boolean
  /** Single-use approval token bound to the current discount. */
  discountApprovalToken?: string
}

/* ------------------------------------------------------------------ */
/* Auth                                                                */
/* ------------------------------------------------------------------ */

export type Role = 'owner' | 'kasir'

export interface User {
  id: string
  username: string
  name: string
  role: Role
  pin: string
  active: boolean
}

export interface Session {
  userId: string
  startedAt: string
}

/* ------------------------------------------------------------------ */
/* Shift & cash drawer                                                 */
/* ------------------------------------------------------------------ */

export type ShiftStatus = 'open' | 'closed'

export interface ShiftTotals {
  orderCount: number
  grossSales: number
  cashSales: number
  cardSales: number
  qrisSales: number
  refunds: number
  cashRefunds: number
  cashIn: number
  cashOut: number
}

export interface Shift {
  id: string
  code: string
  cashierId: string
  cashierName: string
  openedAt: string
  closedAt?: string
  openingCash: number
  /** Frozen when the shift is closed. */
  countedCash?: number
  expectedCash?: number
  difference?: number
  note?: string
  status: ShiftStatus
  totals?: ShiftTotals
  closedBy?: string
}

export type CashMovementType = 'in' | 'out'

export interface CashMovement {
  id: string
  shiftId: string
  at: string
  type: CashMovementType
  amount: number
  reason: string
  actorName: string
}

/* ------------------------------------------------------------------ */
/* Audit trail                                                         */
/* ------------------------------------------------------------------ */

export type AuditCategory =
  | 'auth'
  | 'product'
  | 'order'
  | 'shift'
  | 'settings'
  | 'security'

export interface AuditEntry {
  id: string
  at: string
  actorId: string | null
  actorName: string
  role: Role | 'system'
  category: AuditCategory
  action: string
  summary: string
}
