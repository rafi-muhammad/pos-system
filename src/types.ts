export type CategoryId = string

export interface Category {
  id: CategoryId
  name: string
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
  /** Monthly revenue target in rupiah; 0 means no target. */
  monthlyTarget: number
  /**
   * Enabled report chart ids. Null means the owner never customized the list,
   * so every chart is shown.
   */
  reportCharts: string[] | null
  /** Owner may open the cashier page without an active shift (read only). */
  ownerPosPreview: boolean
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

/* ------------------------------------------------------------------ */
/* Analitik operasional                                                */
/* ------------------------------------------------------------------ */

export interface AnalyticsSummary {
  revenue: number
  subtotal: number
  discount: number
  service: number
  tax: number
  cogs: number
  profit: number
  marginPct: number
  items: number
  transactions: number
  refunds: { count: number; total: number }
  orders: number
  basket: number
  target: number
  days: number
  avgDaily: number
}

export interface AnalyticsDailyRow extends ProfitDailyRow {
  orders: number
  discount: number
  refunds: number
}

export interface HourlyCell {
  weekday: number
  hour: number
  orders: number
  revenue: number
}

export interface PaymentDailyRow {
  date: string
  cash: number
  card: number
  qris: number
  other: number
}

export interface WeekdayRow {
  weekday: number
  revenue: number
  orders: number
  avg: number
}

export interface CashierRow {
  cashier: string
  orders: number
  revenue: number
  basket: number
}

export interface RefundReasonRow {
  reason: string
  count: number
  amount: number
}

export interface ShiftCashRow {
  code: string
  cashierName: string
  businessDate: string
  expected: number
  counted: number
  difference: number
}

export interface StockCoverRow {
  productId: string
  name: string
  stock: number
  soldQty: number
  avgDaily: number
  daysCover: number
}

export interface StockFlowRow {
  weekStart: string
  incoming: number
  outgoing: number
}

export interface PairRow {
  a: string
  b: string
  count: number
  revenue: number
}

export interface AnalyticsReport {
  from: string
  to: string
  summary: AnalyticsSummary
  daily: AnalyticsDailyRow[]
  hourly: {
    cells: HourlyCell[]
    maxOrders: number
    maxRevenue: number
  }
  paymentDaily: PaymentDailyRow[]
  weekdays: WeekdayRow[]
  cashiers: CashierRow[]
  refundReasons: RefundReasonRow[]
  shifts: ShiftCashRow[]
  stockCover: StockCoverRow[]
  stockFlow: StockFlowRow[]
  pairs: PairRow[]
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
