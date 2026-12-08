import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import type { DB } from '../db/database.js'
import { nowIso } from '../db/database.js'
import { config } from '../config.js'
import { writeAudit } from '../lib/audit.js'
import { AppError, badRequest, conflict, forbidden, notFound } from '../lib/errors.js'
import { requireAuth, requirePermission } from '../lib/guard.js'
import { consumeApproval } from '../lib/approvals.js'
import { businessDate, calcTotals, orderNumberFor } from '../lib/money.js'
import { uuid } from '../lib/ids.js'
import {
  getSettings,
  rowToOrder,
} from '../lib/serializers.js'
import type { OrderRow, ProductRow, ShiftRow } from '../lib/rows.js'

const lineSchema = z
  .object({
    productId: z.string().min(1),
    qty: z.number().int().min(1).max(999),
    note: z.string().trim().max(120).optional(),
  })
  .strict()

const createOrderSchema = z
  .object({
    clientId: z.string().min(8).max(80),
    lines: z.array(lineSchema).min(1).max(100),
    discountPct: z.number().int().min(0).max(100),
    serviceEnabled: z.boolean(),
    method: z.enum(['cash', 'card', 'qris']),
    tendered: z.number().int().min(0).max(1_000_000_000),
    approvalToken: z.string().optional(),
  })
  .strict()

const refundSchema = z
  .object({
    reason: z.string().trim().min(1).max(300),
    restock: z.boolean().optional(),
    approvalToken: z.string().optional(),
  })
  .strict()

function openShiftRow(db: DB): ShiftRow | undefined {
  return db
    .prepare("SELECT * FROM shifts WHERE status = 'open' LIMIT 1")
    .get() as ShiftRow | undefined
}

function orderById(db: DB, id: string): OrderRow {
  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as
    | OrderRow
    | undefined
  if (!row) throw notFound('Transaksi tidak ditemukan.')
  return row
}

function nextOrderNumber(db: DB, dateKey: string): string {
  const count = db
    .prepare('SELECT COUNT(*) AS c FROM orders WHERE business_date = ?')
    .get(dateKey) as { c: number }
  let sequence = count.c + 1
  for (let attempt = 0; attempt < 1000; attempt += 1) {
    const candidate = orderNumberFor(dateKey, sequence)
    const exists = db
      .prepare('SELECT 1 FROM orders WHERE number = ?')
      .get(candidate)
    if (!exists) return candidate
    sequence += 1
  }
  throw conflict('NUMBER_EXHAUSTED', 'Nomor transaksi hari ini habis.')
}

function productRows(db: DB, ids: string[]): Map<string, ProductRow> {
  if (ids.length === 0) return new Map()
  const placeholders = ids.map(() => '?').join(',')
  const rows = db
    .prepare(
      `SELECT p.*, i.id AS image_id
       FROM products p LEFT JOIN product_images i ON i.product_id = p.id
       WHERE p.id IN (${placeholders}) AND p.deleted_at IS NULL`,
    )
    .all(...ids) as ProductRow[]
  return new Map(rows.map((row) => [row.id, row]))
}

export async function orderRoutes(app: FastifyInstance, db: DB): Promise<void> {
  app.get('/orders', async (request) => {
    const auth = requireAuth(request)
    const query = request.query as { limit?: string }
    const limit = Math.min(Math.max(Number(query.limit ?? 300), 1), 1000)
    const rows = (
      auth.role === 'owner'
        ? db
            .prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT ?')
            .all(limit)
        : db
            .prepare(
              'SELECT * FROM orders WHERE cashier_id = ? ORDER BY created_at DESC LIMIT ?',
            )
            .all(auth.id, limit)
    ) as OrderRow[]
    return { orders: rows.map((row) => rowToOrder(db, row)) }
  })

  app.get('/orders/:id', async (request) => {
    const auth = requireAuth(request)
    const { id } = request.params as { id: string }
    const row = orderById(db, id)
    if (auth.role !== 'owner' && row.cashier_id !== auth.id) {
      throw forbidden('Anda hanya dapat melihat transaksi milik sendiri.')
    }
    return { order: rowToOrder(db, row) }
  })

  app.post('/orders', async (request, reply) => {
    const auth = requirePermission(request, 'pos:use')
    const body = createOrderSchema.parse(request.body)

    const duplicate = db
      .prepare('SELECT * FROM orders WHERE client_id = ?')
      .get(body.clientId) as OrderRow | undefined
    if (duplicate) {
      return reply.code(200).send({ order: rowToOrder(db, duplicate), duplicate: true })
    }

    const shift = openShiftRow(db)
    if (!shift) {
      throw conflict(
        'SHIFT_NOT_OPEN',
        'Shift belum dibuka. Buka kasir sebelum menerima pembayaran.',
      )
    }

    const settings = getSettings(db)
    const ids = [...new Set(body.lines.map((line) => line.productId))]
    const products = productRows(db, ids)
    if (products.size !== ids.length) {
      throw badRequest('Salah satu produk tidak ditemukan atau sudah dihapus.')
    }

    const pricedLines = body.lines.map((line) => {
      const product = products.get(line.productId)!
      if (product.active !== 1) {
        throw badRequest(`Produk ${product.name} sedang nonaktif.`)
      }
      if (line.qty > product.stock) {
        throw conflict(
          'INSUFFICIENT_STOCK',
          `Stok ${product.name} tinggal ${product.stock}.`,
        )
      }
      return { line, product }
    })

    const totals = calcTotals(
      pricedLines.map(({ line, product }) => ({
        price: product.price,
        qty: line.qty,
      })),
      body.discountPct,
      settings.tax_pct,
      settings.service_pct,
      body.serviceEnabled,
    )

    const needsApproval =
      auth.role !== 'owner' && body.discountPct > settings.cashier_discount_limit_pct
    if (needsApproval && !body.approvalToken) {
      throw new AppError(
        403,
        'APPROVAL_REQUIRED',
        `Diskon di atas ${settings.cashier_discount_limit_pct}% membutuhkan PIN owner.`,
      )
    }

    const tendered = body.method === 'cash' ? body.tendered : totals.total
    if (body.method === 'cash' && tendered < totals.total) {
      throw badRequest('Uang tunai yang diterima kurang dari total transaksi.')
    }
    const change = body.method === 'cash' ? tendered - totals.total : 0

    const at = nowIso()
    const dateKey = businessDate(new Date(at), config.timeZone)
    const orderId = uuid()

    const result = db.transaction(() => {
      const raced = db
        .prepare('SELECT * FROM orders WHERE client_id = ?')
        .get(body.clientId) as OrderRow | undefined
      if (raced) return { order: raced, duplicate: true }

      for (const { line, product } of pricedLines) {
        const fresh = db
          .prepare('SELECT stock, name FROM products WHERE id = ?')
          .get(product.id) as { stock: number; name: string }
        if (line.qty > fresh.stock) {
          throw conflict(
            'INSUFFICIENT_STOCK',
            `Stok ${fresh.name} tinggal ${fresh.stock}.`,
          )
        }
      }

      if (needsApproval) {
        consumeApproval(db, {
          token: body.approvalToken,
          purpose: 'discount_override',
          payload: { discountPct: body.discountPct },
        })
      }

      const number = nextOrderNumber(db, dateKey)
      db.prepare(
        `INSERT INTO orders
          (id, client_id, number, shift_id, cashier_id, cashier, business_date, created_at, status, method,
           subtotal, discount_pct, discount, tax_pct, tax, service_pct, service, rounding, total,
           tendered, change, refunded_total)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'paid', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      ).run(
        orderId,
        body.clientId,
        number,
        shift.id,
        auth.id,
        auth.name,
        dateKey,
        at,
        body.method,
        totals.subtotal,
        body.discountPct,
        totals.discount,
        settings.tax_pct,
        totals.tax,
        settings.service_pct,
        totals.service,
        totals.rounding,
        totals.total,
        tendered,
        change,
      )

      for (const { line, product } of pricedLines) {
        db.prepare(
          `INSERT INTO order_lines
            (id, order_id, product_id, name, emoji, unit_price, unit_cost, qty, note, line_total)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).run(
          uuid(),
          orderId,
          product.id,
          product.name,
          product.emoji,
          product.price,
          product.cost,
          line.qty,
          line.note ?? null,
          product.price * line.qty,
        )
        db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?').run(
          line.qty,
          product.id,
        )
        db.prepare(
          `INSERT INTO stock_movements
            (id, product_id, at, type, qty_delta, reference_type, reference_id, note, actor_id, actor_name)
           VALUES (?, ?, ?, 'sale', ?, 'order', ?, ?, ?, ?)`,
        ).run(
          uuid(),
          product.id,
          at,
          -line.qty,
          orderId,
          `Penjualan ${number}`,
          auth.id,
          auth.name,
        )
      }

      writeAudit(db, {
        actor: { id: auth.id, name: auth.name, role: auth.role },
        category: 'order',
        action: 'Transaksi baru',
        summary: `${number} · Rp ${totals.total.toLocaleString('id-ID')} · ${body.method}`,
        entityType: 'order',
        entityId: orderId,
        metadata: {
          shiftId: shift.id,
          discountPct: body.discountPct,
          items: pricedLines.length,
        },
        requestId: request.id,
      })

      return { order: orderById(db, orderId), duplicate: false }
    }).immediate()

    reply.code(result.duplicate ? 200 : 201)
    return { order: rowToOrder(db, result.order), duplicate: result.duplicate }
  })

  app.post('/orders/:id/refunds', async (request, reply) => {
    const auth = requirePermission(request, 'order:refund')
    const { id } = request.params as { id: string }
    const body = refundSchema.parse(request.body)
    const existing = orderById(db, id)

    if (auth.role !== 'owner' && existing.cashier_id !== auth.id) {
      throw forbidden('Anda hanya dapat merefund transaksi milik sendiri.')
    }
    if (existing.refunded_total > 0) {
      throw conflict('ALREADY_REFUNDED', 'Transaksi ini sudah direfund.')
    }

    const shift = openShiftRow(db)
    if (!shift) {
      throw conflict(
        'SHIFT_NOT_OPEN',
        'Refund hanya dapat diproses saat ada shift terbuka.',
      )
    }

    const amount = existing.total - existing.refunded_total
    const restock = body.restock !== false
    const needsApproval = auth.role !== 'owner'
    if (needsApproval && !body.approvalToken) {
      throw new AppError(
        403,
        'APPROVAL_REQUIRED',
        'Refund oleh kasir membutuhkan persetujuan PIN owner.',
      )
    }

    const at = nowIso()
    const result = db.transaction(() => {
      const fresh = orderById(db, id)
      if (fresh.refunded_total > 0) {
        throw conflict('ALREADY_REFUNDED', 'Transaksi ini sudah direfund.')
      }

      let approvedBy: string | null = auth.id
      if (needsApproval) {
        const consumed = consumeApproval(db, {
          token: body.approvalToken,
          purpose: 'order_refund',
          payload: { orderId: id, amount: fresh.total },
        })
        approvedBy = consumed.approved_by
      }

      db.prepare(
        `INSERT INTO refunds
          (id, order_id, shift_id, created_at, amount, method, reason, restock, created_by, approved_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        uuid(),
        id,
        shift.id,
        at,
        fresh.total,
        fresh.method,
        body.reason,
        restock ? 1 : 0,
        auth.id,
        approvedBy,
      )

      db.prepare(
        "UPDATE orders SET status = 'refunded', refunded_total = ? WHERE id = ?",
      ).run(fresh.total, id)

      if (restock) {
        const lines = db
          .prepare('SELECT * FROM order_lines WHERE order_id = ?')
          .all(id) as Array<{ product_id: string | null; qty: number }>
        for (const line of lines) {
          if (!line.product_id) continue
          const product = db
            .prepare('SELECT id, name FROM products WHERE id = ?')
            .get(line.product_id) as { id: string; name: string } | undefined
          if (!product) continue
          db.prepare('UPDATE products SET stock = stock + ? WHERE id = ?').run(
            line.qty,
            product.id,
          )
          db.prepare(
            `INSERT INTO stock_movements
              (id, product_id, at, type, qty_delta, reference_type, reference_id, note, actor_id, actor_name)
             VALUES (?, ?, ?, 'refund', ?, 'refund', ?, ?, ?, ?)`,
          ).run(
            uuid(),
            product.id,
            at,
            line.qty,
            id,
            `Refund ${fresh.number}`,
            auth.id,
            auth.name,
          )
        }
      }

      writeAudit(db, {
        actor: { id: auth.id, name: auth.name, role: auth.role },
        category: 'order',
        action: needsApproval ? 'Refund disetujui owner' : 'Refund transaksi',
        summary: `${fresh.number} · Rp ${fresh.total.toLocaleString('id-ID')} · ${body.reason}`,
        entityType: 'order',
        entityId: id,
        metadata: { shiftId: shift.id, restock },
        requestId: request.id,
      })

      return orderById(db, id)
    }).immediate()

    reply.code(201)
    return { order: rowToOrder(db, result), refunded: amount }
  })
}
