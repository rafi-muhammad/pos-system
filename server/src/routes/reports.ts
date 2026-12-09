import type { FastifyInstance } from 'fastify'
import { config } from '../config.js'
import type { DB } from '../db/database.js'
import { listAudit } from '../lib/audit.js'
import { badRequest } from '../lib/errors.js'
import { requirePermission } from '../lib/guard.js'
import { businessDate } from '../lib/money.js'
import { rowToAudit, rowToOrder, rowToShift, getSettings } from '../lib/serializers.js'
import type { OrderRow, ShiftRow } from '../lib/rows.js'

function csvEscape(value: unknown): string {
  return `"${String(value ?? '').replaceAll('"', '""')}"`
}

function toCsv(header: string[], rows: unknown[][]): string {
  return `\uFEFF${[header, ...rows]
    .map((row) => row.map(csvEscape).join(','))
    .join('\r\n')}`
}

function isDateKey(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
}

function addDays(dateKey: string, days: number): string {
  const date = new Date(`${dateKey}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

function profitRange(query: { from?: string; to?: string }) {
  const today = businessDate(new Date(), config.timeZone)
  const to = isDateKey(query.to) ? query.to : today
  const from = isDateKey(query.from) ? query.from : addDays(to, -29)
  if (from > to) throw badRequest('Tanggal awal tidak boleh melewati tanggal akhir.')
  return { from, to }
}

interface ProfitLineRow {
  productId: string | null
  name: string
  emoji: string
  categoryId: string | null
  categoryName: string
  qty: number
  revenue: number
  cogs: number
}

function withProfit<T extends { qty: number; revenue: number; cogs: number }>(
  row: T,
): T & { profit: number; marginPct: number } {
  const revenue = Math.round(row.revenue)
  const cogs = Math.round(row.cogs)
  const profit = revenue - cogs
  return {
    ...row,
    revenue,
    cogs,
    qty: Math.round(row.qty),
    profit,
    marginPct: revenue > 0 ? Math.round((profit / revenue) * 1000) / 10 : 0,
  }
}

function buildProfitReport(db: DB, from: string, to: string) {
  const rows = db
    .prepare(
      `SELECT
         l.product_id AS productId,
         l.name,
         l.emoji,
         p.category_id AS categoryId,
         COALESCE(c.name, 'Tanpa kategori') AS categoryName,
         SUM(CASE WHEN o.refunded_total = 0 THEN l.qty ELSE 0 END) AS qty,
         SUM(
           CASE WHEN o.refunded_total = 0
             THEN CAST(l.line_total AS REAL) * (o.subtotal - o.discount) / NULLIF(o.subtotal, 0)
             ELSE 0
           END
         ) AS revenue,
         SUM(
           CASE WHEN o.refunded_total = 0 OR COALESCE(rf.restock, 0) = 0
             THEN l.unit_cost * l.qty
             ELSE 0
           END
         ) AS cogs
       FROM order_lines l
       JOIN orders o ON o.id = l.order_id
       LEFT JOIN products p ON p.id = l.product_id
       LEFT JOIN categories c ON c.id = p.category_id
       LEFT JOIN (
         SELECT order_id, MAX(restock) AS restock
         FROM refunds
         GROUP BY order_id
       ) rf ON rf.order_id = o.id
       WHERE o.business_date BETWEEN ? AND ?
       GROUP BY l.product_id, l.name, l.emoji, p.category_id, c.name
       ORDER BY revenue DESC, l.name COLLATE NOCASE`,
    )
    .all(from, to) as ProfitLineRow[]

  const products = rows
    .filter((row) => row.qty !== 0 || row.revenue !== 0 || row.cogs !== 0)
    .map((row) => withProfit(row))

  const categoriesById = new Map<
    string,
    {
      categoryId: string | null
      categoryName: string
      qty: number
      revenue: number
      cogs: number
    }
  >()
  for (const row of products) {
    const key = row.categoryId ?? 'uncategorized'
    const current = categoriesById.get(key) ?? {
      categoryId: row.categoryId,
      categoryName: row.categoryName,
      qty: 0,
      revenue: 0,
      cogs: 0,
    }
    current.qty += row.qty
    current.revenue += row.revenue
    current.cogs += row.cogs
    categoriesById.set(key, current)
  }
  const categories = [...categoriesById.values()]
    .map((row) => withProfit(row))
    .sort((a, b) => b.revenue - a.revenue)

  const transactionRow = db
    .prepare(
      `SELECT COUNT(*) AS count
       FROM orders
       WHERE business_date BETWEEN ? AND ? AND refunded_total = 0`,
    )
    .get(from, to) as { count: number }

  const refundRow = db
    .prepare(
      `SELECT COUNT(*) AS count, COALESCE(SUM(amount), 0) AS total
       FROM refunds
       WHERE order_id IN (
         SELECT id FROM orders WHERE business_date BETWEEN ? AND ?
       )`,
    )
    .get(from, to) as { count: number; total: number }

  const dailyRows = db
    .prepare(
      `SELECT
         o.business_date AS date,
         SUM(
           CASE WHEN o.refunded_total = 0
             THEN CAST(l.line_total AS REAL) * (o.subtotal - o.discount) / NULLIF(o.subtotal, 0)
             ELSE 0
           END
         ) AS revenue,
         SUM(
           CASE WHEN o.refunded_total = 0 OR COALESCE(rf.restock, 0) = 0
             THEN l.unit_cost * l.qty
             ELSE 0
           END
         ) AS cogs
       FROM order_lines l
       JOIN orders o ON o.id = l.order_id
       LEFT JOIN (
         SELECT order_id, MAX(restock) AS restock
         FROM refunds
         GROUP BY order_id
       ) rf ON rf.order_id = o.id
       WHERE o.business_date BETWEEN ? AND ?
       GROUP BY o.business_date
       ORDER BY o.business_date`,
    )
    .all(from, to) as Array<{ date: string; revenue: number; cogs: number }>

  const dailyByDate = new Map(dailyRows.map((row) => [row.date, row]))
  const daily: Array<{
    date: string
    revenue: number
    cogs: number
    profit: number
  }> = []
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const row = dailyByDate.get(date)
    const dayRevenue = Math.round(row?.revenue ?? 0)
    const dayCogs = Math.round(row?.cogs ?? 0)
    daily.push({
      date,
      revenue: dayRevenue,
      cogs: dayCogs,
      profit: dayRevenue - dayCogs,
    })
  }

  const revenue = products.reduce((sum, row) => sum + row.revenue, 0)
  const cogs = products.reduce((sum, row) => sum + row.cogs, 0)
  const profit = revenue - cogs
  const items = products.reduce((sum, row) => sum + row.qty, 0)

  return {
    from,
    to,
    summary: {
      revenue,
      cogs,
      profit,
      marginPct: revenue > 0 ? Math.round((profit / revenue) * 1000) / 10 : 0,
      transactions: transactionRow.count,
      items,
      refunds: { count: refundRow.count, total: refundRow.total },
    },
    products,
    categories,
    daily,
  }
}

/* ------------------------------------------------------------------ */
/* Analitik operasional                                                */
/* ------------------------------------------------------------------ */

const HOUR_FORMAT = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  hourCycle: 'h23',
  timeZone: config.timeZone,
})

function localHour(iso: string): number {
  const hour = HOUR_FORMAT.formatToParts(new Date(iso)).find(
    (part) => part.type === 'hour',
  )
  return Number(hour?.value ?? 0) % 24
}

function weekdayOf(dateKey: string): number {
  return new Date(`${dateKey}T00:00:00Z`).getUTCDay()
}

function dayCount(from: string, to: string): number {
  const start = new Date(`${from}T00:00:00Z`).getTime()
  const end = new Date(`${to}T00:00:00Z`).getTime()
  return Math.floor((end - start) / 86_400_000) + 1
}

function weekStartOf(dateKey: string): string {
  const date = new Date(`${dateKey}T00:00:00Z`)
  const offset = (date.getUTCDay() + 6) % 7
  date.setUTCDate(date.getUTCDate() - offset)
  return date.toISOString().slice(0, 10)
}

interface AnalyticsOrderRow {
  id: string
  created_at: string
  business_date: string
  method: string
  subtotal: number
  discount: number
  service: number
  tax: number
  refunded_total: number
  cashier: string
  cashier_id: string
}

interface DayBucket {
  orders: number
  subtotal: number
  discount: number
  refunds: number
  service: number
  tax: number
}

function emptyDay(): DayBucket {
  return { orders: 0, subtotal: 0, discount: 0, refunds: 0, service: 0, tax: 0 }
}

function buildAnalyticsReport(db: DB, from: string, to: string) {
  const profit = buildProfitReport(db, from, to)
  const days = dayCount(from, to)
  const settings = getSettings(db)

  const orders = db
    .prepare(
      `SELECT id, created_at, business_date, method, subtotal, discount,
              service, tax, refunded_total, cashier, cashier_id
       FROM orders
       WHERE business_date BETWEEN ? AND ?`,
    )
    .all(from, to) as AnalyticsOrderRow[]

  const dailyMap = new Map<string, DayBucket>()
  const hourMap = new Map<
    string,
    { weekday: number; hour: number; orders: number; revenue: number }
  >()
  const paymentMap = new Map<
    string,
    { cash: number; card: number; qris: number; other: number }
  >()
  const weekdayMap = new Map<number, { revenue: number; orders: number }>()
  const cashierMap = new Map<
    string,
    { cashier: string; orders: number; revenue: number }
  >()

  let subtotal = 0
  let discount = 0
  let service = 0
  let tax = 0
  let revenue = 0

  for (const order of orders) {
    const orderRevenue = order.subtotal - order.discount
    revenue += orderRevenue
    service += order.service
    tax += order.tax
    if (order.refunded_total === 0) {
      subtotal += order.subtotal
      discount += order.discount
    }

    const day = dailyMap.get(order.business_date) ?? emptyDay()
    day.orders += 1
    day.subtotal += order.subtotal
    day.discount += order.discount
    day.service += order.service
    day.tax += order.tax
    dailyMap.set(order.business_date, day)

    const weekday = weekdayOf(order.business_date)
    const hour = localHour(order.created_at)
    const cellKey = `${weekday}-${hour}`
    const cell = hourMap.get(cellKey) ?? {
      weekday,
      hour,
      orders: 0,
      revenue: 0,
    }
    cell.orders += 1
    cell.revenue += orderRevenue
    hourMap.set(cellKey, cell)

    const payment = paymentMap.get(order.business_date) ?? {
      cash: 0,
      card: 0,
      qris: 0,
      other: 0,
    }
    if (order.method === 'cash') payment.cash += orderRevenue
    else if (order.method === 'card') payment.card += orderRevenue
    else if (order.method === 'qris') payment.qris += orderRevenue
    else payment.other += orderRevenue
    paymentMap.set(order.business_date, payment)

    const weekdayRow = weekdayMap.get(weekday) ?? { revenue: 0, orders: 0 }
    weekdayRow.revenue += orderRevenue
    weekdayRow.orders += 1
    weekdayMap.set(weekday, weekdayRow)

    const cashierName = order.cashier || 'Kasir'
    const cashierRow = cashierMap.get(order.cashier_id) ?? {
      cashier: cashierName,
      orders: 0,
      revenue: 0,
    }
    cashierRow.orders += 1
    cashierRow.revenue += orderRevenue
    cashierMap.set(order.cashier_id, cashierRow)
  }

  const refundRows = db
    .prepare(
      `SELECT o.business_date AS date,
              COALESCE(NULLIF(TRIM(r.reason), ''), 'Tanpa alasan') AS reason,
              r.amount AS amount
       FROM refunds r
       JOIN orders o ON o.id = r.order_id
       WHERE o.business_date BETWEEN ? AND ?`,
    )
    .all(from, to) as Array<{ date: string; reason: string; amount: number }>

  const reasonMap = new Map<string, { reason: string; count: number; amount: number }>()
  for (const refund of refundRows) {
    const day = dailyMap.get(refund.date) ?? emptyDay()
    day.refunds += refund.amount
    dailyMap.set(refund.date, day)
    const reason = reasonMap.get(refund.reason) ?? {
      reason: refund.reason,
      count: 0,
      amount: 0,
    }
    reason.count += 1
    reason.amount += refund.amount
    reasonMap.set(refund.reason, reason)
  }

  const refundReasons = [...reasonMap.values()].sort(
    (a, b) => b.amount - a.amount || b.count - a.count,
  )

  const shiftRows = db
    .prepare(
      `SELECT code, cashier_name AS cashierName, business_date AS businessDate,
              COALESCE(expected_cash, 0) AS expected,
              COALESCE(counted_cash, 0) AS counted,
              COALESCE(difference, 0) AS difference
       FROM shifts
       WHERE status = 'closed' AND business_date BETWEEN ? AND ?
       ORDER BY opened_at DESC
       LIMIT 30`,
    )
    .all(from, to) as Array<{
    code: string
    cashierName: string
    businessDate: string
    expected: number
    counted: number
    difference: number
  }>

  const soldRows = db
    .prepare(
      `SELECT l.product_id AS productId, SUM(l.qty) AS qty
       FROM order_lines l
       JOIN orders o ON o.id = l.order_id
       WHERE o.business_date BETWEEN ? AND ? AND o.refunded_total = 0
       GROUP BY l.product_id`,
    )
    .all(from, to) as Array<{ productId: string; qty: number }>
  const soldMap = new Map(soldRows.map((row) => [row.productId, row.qty]))

  const productRows = db
    .prepare(
      `SELECT id, name, stock FROM products
       WHERE deleted_at IS NULL AND active = 1
       ORDER BY name COLLATE NOCASE`,
    )
    .all() as Array<{ id: string; name: string; stock: number }>

  const stockCover = productRows
    .map((product) => {
      const soldQty = soldMap.get(product.id) ?? 0
      const avgDaily = days > 0 ? soldQty / days : 0
      const cover = avgDaily > 0 ? product.stock / avgDaily : 999
      return {
        productId: product.id,
        name: product.name,
        stock: product.stock,
        soldQty,
        avgDaily: Math.round(avgDaily * 10) / 10,
        daysCover: Math.min(Math.round(cover * 10) / 10, 999),
      }
    })
    .filter((row) => row.soldQty > 0)
    .sort((a, b) => a.daysCover - b.daysCover)
    .slice(0, 12)

  const movementRows = db
    .prepare(
      `SELECT at, qty_delta AS delta FROM stock_movements
       WHERE substr(at, 1, 10) BETWEEN ? AND ?`,
    )
    .all(from, to) as Array<{ at: string; delta: number }>
  const flowMap = new Map<
    string,
    { weekStart: string; incoming: number; outgoing: number }
  >()
  for (const movement of movementRows) {
    const weekStart = weekStartOf(movement.at.slice(0, 10))
    const flow = flowMap.get(weekStart) ?? {
      weekStart,
      incoming: 0,
      outgoing: 0,
    }
    if (movement.delta >= 0) flow.incoming += movement.delta
    else flow.outgoing += -movement.delta
    flowMap.set(weekStart, flow)
  }
  const stockFlow = [...flowMap.values()]
    .sort((a, b) => a.weekStart.localeCompare(b.weekStart))
    .slice(-10)

  const pairRows = db
    .prepare(
      `SELECT a.name AS a, b.name AS b, COUNT(*) AS count,
              COALESCE(SUM(a.line_total + b.line_total), 0) AS revenue
       FROM order_lines a
       JOIN order_lines b
         ON b.order_id = a.order_id AND a.product_id < b.product_id
       JOIN orders o ON o.id = a.order_id
       WHERE o.business_date BETWEEN ? AND ? AND o.refunded_total = 0
       GROUP BY a.product_id, b.product_id
       ORDER BY count DESC, revenue DESC
       LIMIT 10`,
    )
    .all(from, to) as Array<{ a: string; b: string; count: number; revenue: number }>

  const weekdayCounts = new Array<number>(7).fill(0)
  for (let date = from; date <= to; date = addDays(date, 1)) {
    weekdayCounts[weekdayOf(date)] += 1
  }
  const weekdayOrder = [1, 2, 3, 4, 5, 6, 0]
  const weekdays = weekdayOrder.map((weekday) => {
    const row = weekdayMap.get(weekday) ?? { revenue: 0, orders: 0 }
    const occurrences = weekdayCounts[weekday] || 1
    return {
      weekday,
      revenue: row.revenue,
      orders: row.orders,
      avg: Math.round(row.revenue / occurrences),
    }
  })

  const daily = profit.daily.map((row) => {
    const bucket = dailyMap.get(row.date) ?? emptyDay()
    return {
      ...row,
      orders: bucket.orders,
      discount: Math.round(bucket.discount),
      refunds: Math.round(bucket.refunds),
    }
  })

  const cells = [...hourMap.values()].sort(
    (a, b) => a.weekday - b.weekday || a.hour - b.hour,
  )
  const cashiers = [...cashierMap.values()]
    .map((row) => ({
      cashier: row.cashier,
      orders: row.orders,
      revenue: Math.round(row.revenue),
      basket: row.orders > 0 ? Math.round(row.revenue / row.orders) : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue)

  return {
    from,
    to,
    summary: {
      revenue: profit.summary.revenue,
      subtotal: Math.round(subtotal),
      discount: Math.round(discount),
      service: Math.round(service),
      tax: Math.round(tax),
      cogs: profit.summary.cogs,
      profit: profit.summary.profit,
      marginPct: profit.summary.marginPct,
      items: profit.summary.items,
      transactions: profit.summary.transactions,
      refunds: profit.summary.refunds,
      orders: orders.length,
      basket: orders.length > 0 ? Math.round(revenue / orders.length) : 0,
      target: settings.monthly_target,
      days,
      avgDaily: days > 0 ? Math.round(revenue / days) : 0,
    },
    daily,
    hourly: {
      cells,
      maxOrders: Math.max(...cells.map((cell) => cell.orders), 0),
      maxRevenue: Math.max(...cells.map((cell) => cell.revenue), 0),
    },
    paymentDaily: [...paymentMap.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, value]) => ({
        date,
        cash: Math.round(value.cash),
        card: Math.round(value.card),
        qris: Math.round(value.qris),
        other: Math.round(value.other),
      })),
    weekdays,
    cashiers,
    refundReasons,
    shifts: shiftRows,
    stockCover,
    stockFlow,
    pairs: pairRows.map((row) => ({ ...row, revenue: Math.round(row.revenue) })),
  }
}

export async function reportRoutes(app: FastifyInstance, db: DB): Promise<void> {
  app.get('/reports/dashboard', async (request) => {
    requirePermission(request, 'report:view')
    const query = request.query as { days?: string }
    const days = Math.min(Math.max(Number(query.days ?? 7), 1), 90)

    const daily = db
      .prepare(
        `SELECT business_date AS date,
                COUNT(*) AS orders,
                COALESCE(SUM(total), 0) AS revenue
         FROM orders
         WHERE status IN ('paid', 'partially_refunded', 'refunded')
           AND business_date >= date('now', ?)
         GROUP BY business_date
         ORDER BY business_date`,
      )
      .all(`-${days} day`) as Array<{ date: string; orders: number; revenue: number }>

    const methods = db
      .prepare(
        `SELECT method, COUNT(*) AS orders, COALESCE(SUM(total), 0) AS revenue
         FROM orders
         WHERE status IN ('paid', 'partially_refunded', 'refunded')
         GROUP BY method`,
      )
      .all()

    const products = db
      .prepare(
        `SELECT l.product_id AS productId, p.name, p.emoji, i.id AS imageId,
                SUM(l.qty) AS qty, SUM(l.line_total) AS revenue
         FROM order_lines l
         JOIN products p ON p.id = l.product_id
         LEFT JOIN product_images i ON i.product_id = p.id
         GROUP BY l.product_id
         ORDER BY qty DESC LIMIT 10`,
      )
      .all()

    const refunds = db
      .prepare(
        `SELECT COALESCE(SUM(amount), 0) AS total, COUNT(*) AS count FROM refunds`,
      )
      .get()

    return { days, daily, methods, products, refunds }
  })

  app.get('/reports/shifts', async (request) => {
    requirePermission(request, 'report:view')
    const rows = db
      .prepare('SELECT * FROM shifts ORDER BY opened_at DESC')
      .all() as ShiftRow[]
    return { shifts: rows.map((row) => rowToShift(db, row)) }
  })

  app.get('/reports/orders', async (request) => {
    requirePermission(request, 'report:view')
    const rows = db
      .prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT 1000')
      .all() as OrderRow[]
    return { orders: rows.map((row) => rowToOrder(db, row)) }
  })

  app.get('/reports/profit', async (request) => {
    requirePermission(request, 'report:view')
    const query = request.query as { from?: string; to?: string }
    const { from, to } = profitRange(query)
    return buildProfitReport(db, from, to)
  })

  app.get('/reports/analytics', async (request) => {
    requirePermission(request, 'report:view')
    const query = request.query as { from?: string; to?: string }
    const { from, to } = profitRange(query)
    return buildAnalyticsReport(db, from, to)
  })

  app.get('/reports/profit.csv', async (request, reply) => {
    requirePermission(request, 'order:export')
    const query = request.query as { from?: string; to?: string }
    const { from, to } = profitRange(query)
    const report = buildProfitReport(db, from, to)
    const csv = toCsv(
      ['Produk', 'Kategori', 'Terjual', 'Omzet', 'HPP', 'Laba kotor', 'Margin %'],
      report.products.map((row) => [
        row.name,
        row.categoryName,
        row.qty,
        row.revenue,
        row.cogs,
        row.profit,
        row.marginPct,
      ]),
    )
    reply
      .type('text/csv; charset=utf-8')
      .header(
        'Content-Disposition',
        `attachment; filename="laba-${from}-${to}.csv"`,
      )
    return reply.send(csv)
  })

  app.get('/reports/audit', async (request) => {
    requirePermission(request, 'report:view')
    const query = request.query as { limit?: string; offset?: string; category?: string }
    const rows = listAudit(db, {
      limit: Number(query.limit ?? 400),
      offset: Number(query.offset ?? 0),
      category: query.category,
    })
    return { audit: rows.map(rowToAudit) }
  })

  app.get('/reports/audit.csv', async (request, reply) => {
    requirePermission(request, 'order:export')
    const rows = listAudit(db, { limit: 1000 })
    const csv = toCsv(
      ['Waktu', 'Aktor', 'Peran', 'Kategori', 'Aksi', 'Ringkasan', 'Entitas', 'ID Entitas'],
      rows.map((row) => [
        row.at,
        row.actor_name,
        row.role,
        row.category,
        row.action,
        row.summary,
        row.entity_type ?? '',
        row.entity_id ?? '',
      ]),
    )
    reply
      .type('text/csv; charset=utf-8')
      .header(
        'Content-Disposition',
        `attachment; filename="aktivitas-${new Date().toISOString().slice(0, 10)}.csv"`,
      )
    return reply.send(csv)
  })

  app.get('/reports/orders.csv', async (request, reply) => {
    requirePermission(request, 'order:export')
    const rows = db
      .prepare('SELECT * FROM orders ORDER BY created_at DESC')
      .all() as OrderRow[]
    const csv = toCsv(
      ['No. Transaksi', 'Tanggal', 'Kasir', 'Metode', 'Status', 'Subtotal', 'Diskon', 'Pajak', 'Service', 'Total'],
      rows.map((row) => [
        row.number,
        row.created_at,
        row.cashier,
        row.method,
        row.status,
        row.subtotal,
        row.discount,
        row.tax,
        row.service,
        row.total,
      ]),
    )
    reply
      .type('text/csv; charset=utf-8')
      .header(
        'Content-Disposition',
        `attachment; filename="transaksi-${new Date().toISOString().slice(0, 10)}.csv"`,
      )
    return reply.send(csv)
  })
}
