import type { FastifyInstance } from 'fastify'
import { config } from '../config.js'
import type { DB } from '../db/database.js'
import { listAudit } from '../lib/audit.js'
import { badRequest } from '../lib/errors.js'
import { requirePermission } from '../lib/guard.js'
import { businessDate } from '../lib/money.js'
import { rowToAudit, rowToOrder, rowToShift } from '../lib/serializers.js'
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
