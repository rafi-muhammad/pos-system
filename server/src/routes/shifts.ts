import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import type { DB } from '../db/database.js'
import { nowIso } from '../db/database.js'
import { writeAudit } from '../lib/audit.js'
import { badRequest, conflict, notFound } from '../lib/errors.js'
import { assertActiveShiftOwner, requireAuth, requirePermission } from '../lib/guard.js'
import { shiftCodeFor, businessDate } from '../lib/money.js'
import { uuid } from '../lib/ids.js'
import {
  computeShiftTotals,
  expectedCash,
  rowToMovement,
  rowToShift,
} from '../lib/serializers.js'
import type { CashMovementRow, ShiftRow } from '../lib/rows.js'
import { config } from '../config.js'

const openSchema = z
  .object({
    openingCash: z.number().int().min(0).max(1_000_000_000),
  })
  .strict()

const closeSchema = z
  .object({
    countedCash: z.number().int().min(0).max(1_000_000_000),
    note: z.string().trim().max(500).optional(),
  })
  .strict()

const cashSchema = z
  .object({
    direction: z.enum(['in', 'out']),
    amount: z.number().int().min(1).max(1_000_000_000),
    reason: z.string().trim().min(1).max(200),
  })
  .strict()

function openShiftRow(db: DB): ShiftRow | undefined {
  return db
    .prepare("SELECT * FROM shifts WHERE status = 'open' LIMIT 1")
    .get() as ShiftRow | undefined
}

function shiftById(db: DB, id: string): ShiftRow {
  const row = db.prepare('SELECT * FROM shifts WHERE id = ?').get(id) as
    | ShiftRow
    | undefined
  if (!row) throw notFound('Shift tidak ditemukan.')
  return row
}

export async function shiftRoutes(app: FastifyInstance, db: DB): Promise<void> {
  app.get('/shifts/current', async (request) => {
    requireAuth(request)
    const row = openShiftRow(db)
    return { shift: row ? rowToShift(db, row) : null }
  })

  app.get('/shifts', async (request) => {
    const auth = requirePermission(request, 'shift:use')
    const isOwner = auth.role === 'owner'
    const rows = (
      isOwner
        ? db.prepare('SELECT * FROM shifts ORDER BY opened_at DESC').all()
        : db
            .prepare(
              'SELECT * FROM shifts WHERE cashier_id = ? ORDER BY opened_at DESC',
            )
            .all(auth.id)
    ) as ShiftRow[]
    return { shifts: rows.map((row) => rowToShift(db, row)) }
  })

  app.get('/shifts/:id', async (request) => {
    const auth = requirePermission(request, 'shift:use')
    const { id } = request.params as { id: string }
    const row = shiftById(db, id)
    if (auth.role !== 'owner' && row.cashier_id !== auth.id) {
      assertActiveShiftOwner(row.cashier_id, auth)
    }
    const movements = db
      .prepare('SELECT * FROM cash_movements WHERE shift_id = ? ORDER BY at DESC')
      .all(id) as CashMovementRow[]
    return {
      shift: rowToShift(db, row),
      movements: movements.map(rowToMovement),
    }
  })

  app.post('/shifts', async (request, reply) => {
    const auth = requirePermission(request, 'shift:use')
    const body = openSchema.parse(request.body)
    if (openShiftRow(db)) {
      throw conflict('SHIFT_ALREADY_OPEN', 'Masih ada shift terbuka. Tutup dulu shift tersebut.')
    }

    const at = nowIso()
    const dateKey = businessDate(new Date(at), config.timeZone)
    const count = db
      .prepare('SELECT COUNT(*) AS c FROM shifts WHERE business_date = ?')
      .get(dateKey) as { c: number }
    const code = shiftCodeFor(dateKey, count.c + 1)
    const id = uuid()

    db.transaction(() => {
      db.prepare(
        `INSERT INTO shifts
          (id, code, cashier_id, cashier_name, business_date, opened_at, opening_cash, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'open', ?)`,
      ).run(
        id,
        code,
        auth.id,
        auth.name,
        dateKey,
        at,
        body.openingCash,
        at,
      )
      writeAudit(db, {
        actor: { id: auth.id, name: auth.name, role: auth.role },
        category: 'shift',
        action: 'Buka kasir',
        summary: `${code} · modal awal Rp ${body.openingCash.toLocaleString('id-ID')}`,
        entityType: 'shift',
        entityId: id,
        requestId: request.id,
      })
    })()

    reply.code(201)
    return { shift: rowToShift(db, shiftById(db, id)) }
  })

  app.post('/shifts/:id/close', async (request) => {
    const auth = requireAuth(request)
    const { id } = request.params as { id: string }
    const body = closeSchema.parse(request.body)
    const shift = shiftById(db, id)
    if (shift.status !== 'open') {
      throw conflict('SHIFT_CLOSED', 'Shift ini sudah ditutup.')
    }
    assertActiveShiftOwner(shift.cashier_id, auth)

    const result = db.transaction(() => {
      const totals = computeShiftTotals(db, id)
      const expected = expectedCash(shift.opening_cash, totals)
      const difference = body.countedCash - expected
      if (difference !== 0 && !body.note?.trim()) {
        throw badRequest('Catatan wajib diisi ketika kas selisih.')
      }

      const at = nowIso()
      db.prepare(
        `INSERT INTO shift_snapshots
          (shift_id, order_count, gross_sales, cash_sales, card_sales, qris_sales,
           refunds, cash_refunds, cash_in, cash_out, computed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(shift_id) DO UPDATE SET
           order_count = excluded.order_count,
           gross_sales = excluded.gross_sales,
           cash_sales = excluded.cash_sales,
           card_sales = excluded.card_sales,
           qris_sales = excluded.qris_sales,
           refunds = excluded.refunds,
           cash_refunds = excluded.cash_refunds,
           cash_in = excluded.cash_in,
           cash_out = excluded.cash_out,
           computed_at = excluded.computed_at`,
      ).run(
        id,
        totals.orderCount,
        totals.grossSales,
        totals.cashSales,
        totals.cardSales,
        totals.qrisSales,
        totals.refunds,
        totals.cashRefunds,
        totals.cashIn,
        totals.cashOut,
        at,
      )

      db.prepare(
        `UPDATE shifts SET
           status = 'closed', closed_at = ?, counted_cash = ?, expected_cash = ?,
           difference = ?, note = ?, closed_by = ?
         WHERE id = ?`,
      ).run(
        at,
        body.countedCash,
        expected,
        difference,
        body.note?.trim() || null,
        auth.name,
        id,
      )

      writeAudit(db, {
        actor: { id: auth.id, name: auth.name, role: auth.role },
        category: 'shift',
        action: 'Tutup kasir',
        summary: `${shift.code} · penjualan Rp ${totals.grossSales.toLocaleString(
          'id-ID',
        )} · selisih Rp ${difference.toLocaleString('id-ID')}`,
        entityType: 'shift',
        entityId: id,
        metadata: { totals, expected, counted: body.countedCash, difference },
        requestId: request.id,
      })

      return rowToShift(db, shiftById(db, id))
    })()

    return { shift: result }
  })

  app.post('/shifts/:id/cash-movements', async (request, reply) => {
    const auth = requireAuth(request)
    const { id } = request.params as { id: string }
    const body = cashSchema.parse(request.body)
    const shift = shiftById(db, id)
    if (shift.status !== 'open') {
      throw conflict('SHIFT_CLOSED', 'Kas hanya dapat dicatat pada shift terbuka.')
    }
    assertActiveShiftOwner(shift.cashier_id, auth)

    const movementId = uuid()
    const at = nowIso()
    db.transaction(() => {
      db.prepare(
        `INSERT INTO cash_movements (id, shift_id, at, type, amount, reason, actor_id, actor_name)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        movementId,
        id,
        at,
        body.direction,
        body.amount,
        body.reason,
        auth.id,
        auth.name,
      )
      writeAudit(db, {
        actor: { id: auth.id, name: auth.name, role: auth.role },
        category: 'shift',
        action: body.direction === 'in' ? 'Kas masuk' : 'Kas keluar',
        summary: `Rp ${body.amount.toLocaleString('id-ID')} · ${body.reason}`,
        entityType: 'shift',
        entityId: id,
        requestId: request.id,
      })
    })()

    reply.code(201)
    const movement = db
      .prepare('SELECT * FROM cash_movements WHERE id = ?')
      .get(movementId) as CashMovementRow
    return { movement: rowToMovement(movement) }
  })
}
