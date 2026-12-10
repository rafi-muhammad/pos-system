import type { DB } from '../db/database.js'
import type {
  AuditRow,
  CashMovementRow,
  CategoryRow,
  OrderLineRow,
  OrderRow,
  ProductRow,
  SettingsRow,
  ShiftRow,
  ShiftSnapshotRow,
  UserRow,
} from './rows.js'

export function rowToSettings(row: SettingsRow) {
  return {
    storeName: row.store_name,
    tagline: row.tagline,
    address: row.address,
    phone: row.phone,
    cashier: row.cashier,
    taxPct: row.tax_pct,
    servicePct: row.service_pct,
    cashierDiscountLimitPct: row.cashier_discount_limit_pct,
    monthlyTarget: row.monthly_target,
    reportCharts: parseReportCharts(row.report_charts),
    ownerPosPreview: row.owner_pos_preview === 1,
  }
}

function parseReportCharts(raw: string | null): string[] | null {
  if (!raw) return null
  try {
    const value: unknown = JSON.parse(raw)
    if (!Array.isArray(value)) return null
    const ids = value.filter((id): id is string => typeof id === 'string')
    return ids.length > 0 ? ids : []
  } catch {
    return null
  }
}

export function rowToUser(row: Pick<UserRow, 'id' | 'username' | 'name' | 'role' | 'active'>) {
  return {
    id: row.id,
    username: row.username,
    name: row.name,
    role: row.role,
    active: row.active === 1,
    // The frontend never receives a PIN. The field stays in the shape only so
    // legacy components that read it do not crash.
    pin: '',
  }
}

export function rowToCategory(row: CategoryRow) {
  return {
    id: row.id,
    name: row.name,
    sortOrder: row.sort_order,
    active: row.active === 1,
    imageId: row.image_id ?? undefined,
  }
}

export function rowToProduct(row: ProductRow) {
  return {
    id: row.id,
    sku: row.sku,
    name: row.name,
    categoryId: row.category_id,
    price: row.price,
    cost: row.cost,
    stock: row.stock,
    emoji: row.emoji,
    active: row.active === 1,
    description: row.description ?? undefined,
    imageId: row.image_id ?? undefined,
  }
}

export function rowToMovement(row: CashMovementRow) {
  return {
    id: row.id,
    shiftId: row.shift_id,
    at: row.at,
    type: row.type,
    amount: row.amount,
    reason: row.reason,
    actorName: row.actor_name,
  }
}

export function rowToAudit(row: AuditRow) {
  return {
    id: row.id,
    at: row.at,
    actorId: row.actor_id,
    actorName: row.actor_name,
    role: row.role,
    category: row.category,
    action: row.action,
    summary: row.summary,
    entityType: row.entity_type ?? undefined,
    entityId: row.entity_id ?? undefined,
    metadata: row.metadata ? (JSON.parse(row.metadata) as unknown) : undefined,
  }
}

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

export function computeShiftTotals(db: DB, shiftId: string): ShiftTotals {
  const sales = db
    .prepare(
      `SELECT
         COUNT(*) AS order_count,
         COALESCE(SUM(total), 0) AS gross,
         COALESCE(SUM(CASE WHEN method = 'cash' THEN total ELSE 0 END), 0) AS cash,
         COALESCE(SUM(CASE WHEN method = 'card' THEN total ELSE 0 END), 0) AS card,
         COALESCE(SUM(CASE WHEN method = 'qris' THEN total ELSE 0 END), 0) AS qris
       FROM orders WHERE shift_id = ?`,
    )
    .get(shiftId) as {
    order_count: number
    gross: number
    cash: number
    card: number
    qris: number
  }

  const refunds = db
    .prepare(
      `SELECT
         COALESCE(SUM(amount), 0) AS total,
         COALESCE(SUM(CASE WHEN method = 'cash' THEN amount ELSE 0 END), 0) AS cash
       FROM refunds WHERE shift_id = ?`,
    )
    .get(shiftId) as { total: number; cash: number }

  const movements = db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN type = 'in' THEN amount ELSE 0 END), 0) AS cash_in,
         COALESCE(SUM(CASE WHEN type = 'out' THEN amount ELSE 0 END), 0) AS cash_out
       FROM cash_movements WHERE shift_id = ?`,
    )
    .get(shiftId) as { cash_in: number; cash_out: number }

  return {
    orderCount: sales.order_count,
    grossSales: sales.gross,
    cashSales: sales.cash,
    cardSales: sales.card,
    qrisSales: sales.qris,
    refunds: refunds.total,
    cashRefunds: refunds.cash,
    cashIn: movements.cash_in,
    cashOut: movements.cash_out,
  }
}

export function expectedCash(openingCash: number, totals: ShiftTotals): number {
  return (
    openingCash +
    totals.cashSales -
    totals.cashRefunds +
    totals.cashIn -
    totals.cashOut
  )
}

export function rowToShift(
  db: DB,
  row: ShiftRow,
  options: { withTotals?: boolean } = {},
) {
  let totals: ShiftTotals | undefined
  if (options.withTotals !== false) {
    const snapshot = db
      .prepare('SELECT * FROM shift_snapshots WHERE shift_id = ?')
      .get(row.id) as ShiftSnapshotRow | undefined
    if (snapshot) {
      totals = {
        orderCount: snapshot.order_count,
        grossSales: snapshot.gross_sales,
        cashSales: snapshot.cash_sales,
        cardSales: snapshot.card_sales,
        qrisSales: snapshot.qris_sales,
        refunds: snapshot.refunds,
        cashRefunds: snapshot.cash_refunds,
        cashIn: snapshot.cash_in,
        cashOut: snapshot.cash_out,
      }
    } else {
      totals = computeShiftTotals(db, row.id)
    }
  }

  return {
    id: row.id,
    code: row.code,
    cashierId: row.cashier_id,
    cashierName: row.cashier_name,
    businessDate: row.business_date,
    openedAt: row.opened_at,
    closedAt: row.closed_at ?? undefined,
    openingCash: row.opening_cash,
    countedCash: row.counted_cash ?? undefined,
    expectedCash: row.expected_cash ?? undefined,
    difference: row.difference ?? undefined,
    note: row.note ?? undefined,
    status: row.status,
    closedBy: row.closed_by ?? undefined,
    totals,
  }
}

export function orderLines(db: DB, orderId: string) {
  const rows = db
    .prepare('SELECT * FROM order_lines WHERE order_id = ? ORDER BY rowid')
    .all(orderId) as OrderLineRow[]
  const imageStatement = db.prepare(
    'SELECT id FROM product_images WHERE product_id = ?',
  )
  return rows.map((line) => {
    const image = line.product_id
      ? (imageStatement.get(line.product_id) as { id: string } | undefined)
      : undefined
    return {
      productId: line.product_id ?? line.id,
      name: line.name,
      emoji: line.emoji,
      price: line.unit_price,
      qty: line.qty,
      note: line.note ?? undefined,
      imageId: image?.id,
    }
  })
}

export function rowToOrder(db: DB, row: OrderRow) {
  return {
    id: row.id,
    clientId: row.client_id,
    number: row.number,
    createdAt: row.created_at,
    businessDate: row.business_date,
    lines: orderLines(db, row.id),
    subtotal: row.subtotal,
    discountPct: row.discount_pct,
    discount: row.discount,
    taxPct: row.tax_pct,
    tax: row.tax,
    servicePct: row.service_pct,
    service: row.service,
    rounding: row.rounding,
    total: row.total,
    method: row.method,
    tendered: row.tendered,
    change: row.change,
    cashier: row.cashier,
    cashierId: row.cashier_id,
    shiftId: row.shift_id,
    status: row.refunded_total > 0 ? 'refunded' : 'paid',
  }
}

export function getSettings(db: DB) {
  const row = db.prepare('SELECT * FROM settings WHERE id = 1').get() as
    | SettingsRow
    | undefined
  if (!row) throw new Error('settings row missing')
  return row
}
