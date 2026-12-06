import type { FastifyInstance } from 'fastify'
import type { DB } from '../db/database.js'
import { listAudit } from '../lib/audit.js'
import { requirePermission } from '../lib/guard.js'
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
