import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import type { DB } from '../db/database.js'
import { nowIso } from '../db/database.js'
import { writeAudit } from '../lib/audit.js'
import { badRequest, conflict, notFound } from '../lib/errors.js'
import { requireAuth, requirePermission } from '../lib/guard.js'
import { uuid } from '../lib/ids.js'
import { hashPin } from '../lib/pin.js'
import { getSettings, rowToSettings, rowToUser } from '../lib/serializers.js'
import { revokeUserSessions } from '../lib/session.js'
import type { UserRow } from '../lib/rows.js'

const settingsSchema = z
  .object({
    storeName: z.string().trim().min(1).max(120),
    tagline: z.string().trim().max(160),
    address: z.string().trim().max(240),
    phone: z.string().trim().max(60),
    cashier: z.string().trim().min(1).max(80),
    taxPct: z.number().int().min(0).max(100),
    servicePct: z.number().int().min(0).max(100),
    cashierDiscountLimitPct: z.number().int().min(0).max(100),
    monthlyTarget: z.number().int().min(0).max(1_000_000_000),
    reportCharts: z
      .array(z.string().trim().min(1).max(40))
      .max(40)
      .nullable(),
    ownerPosPreview: z.boolean(),
  })
  .strict()

const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(
    /^[a-z0-9._-]{3,32}$/,
    'Username 3–32 karakter, hanya huruf kecil, angka, titik, garis bawah, atau tanda hubung.',
  )

const userPatchSchema = z
  .object({
    username: usernameSchema.optional(),
    name: z.string().trim().min(1).max(80).optional(),
    role: z.enum(['owner', 'kasir']).optional(),
    active: z.boolean().optional(),
  })
  .strict()

const userCreateSchema = z
  .object({
    username: usernameSchema,
    name: z.string().trim().min(1).max(80),
    role: z.enum(['owner', 'kasir']).default('kasir'),
    pin: z.string().trim().regex(/^\d{4,6}$/, 'PIN harus 4–6 digit angka.'),
  })
  .strict()

/** History that must survive a user deletion; a user with any of these cannot be removed. */
const userDependencies: Array<{ table: string; column: string; label: string }> = [
  { table: 'orders', column: 'cashier_id', label: 'transaksi' },
  { table: 'shifts', column: 'cashier_id', label: 'shift kasir' },
  { table: 'refunds', column: 'created_by', label: 'refund' },
  { table: 'refunds', column: 'approved_by', label: 'persetujuan refund' },
  { table: 'cash_movements', column: 'actor_id', label: 'kas masuk/keluar' },
  { table: 'approvals', column: 'requested_by', label: 'permintaan otorisasi' },
  { table: 'approvals', column: 'approved_by', label: 'otorisasi owner' },
]

function assertUsernameAvailable(db: DB, username: string, exceptId?: string): void {
  const row = db
    .prepare('SELECT id FROM users WHERE username = ? COLLATE NOCASE')
    .get(username) as { id: string } | undefined
  if (row && row.id !== exceptId) {
    throw conflict('USERNAME_TAKEN', `Username @${username} sudah dipakai.`)
  }
}

function countActiveOwners(db: DB): number {
  return (
    db
      .prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'owner' AND active = 1")
      .get() as { c: number }
  ).c
}

export async function settingsRoutes(app: FastifyInstance, db: DB): Promise<void> {
  app.get('/settings', async (request) => {
    requireAuth(request)
    return { settings: rowToSettings(getSettings(db)) }
  })

  app.put('/settings', async (request) => {
    const auth = requirePermission(request, 'settings:write')
    const body = settingsSchema.parse(request.body)
    const before = getSettings(db)

    db.prepare(
      `UPDATE settings SET
         store_name = ?, tagline = ?, address = ?, phone = ?, cashier = ?,
         tax_pct = ?, service_pct = ?, cashier_discount_limit_pct = ?,
         monthly_target = ?, report_charts = ?, owner_pos_preview = ?, updated_at = ?
       WHERE id = 1`,
    ).run(
      body.storeName,
      body.tagline,
      body.address,
      body.phone,
      body.cashier,
      body.taxPct,
      body.servicePct,
      body.cashierDiscountLimitPct,
      body.monthlyTarget,
      body.reportCharts ? JSON.stringify(body.reportCharts) : null,
      body.ownerPosPreview ? 1 : 0,
      nowIso(),
    )

    writeAudit(db, {
      actor: { id: auth.id, name: auth.name, role: auth.role },
      category: 'settings',
      action: 'Pengaturan disimpan',
      summary: `Pajak ${body.taxPct}% · service ${body.servicePct}% · batas diskon kasir ${body.cashierDiscountLimitPct}%`,
      entityType: 'settings',
      entityId: '1',
      metadata: { before: rowToSettings(before), after: body },
      requestId: request.id,
    })

    return { settings: rowToSettings(getSettings(db)) }
  })

  app.get('/users', async (request) => {
    requirePermission(request, 'user:manage')
    const rows = db
      .prepare('SELECT * FROM users ORDER BY role, name')
      .all() as UserRow[]
    return { users: rows.map(rowToUser) }
  })

  app.post('/users', async (request, reply) => {
    const auth = requirePermission(request, 'user:manage')
    const body = userCreateSchema.parse(request.body)
    assertUsernameAvailable(db, body.username)

    const id = uuid()
    const at = nowIso()
    const pinHash = await hashPin(body.pin)

    db.prepare(
      `INSERT INTO users
         (id, username, name, role, pin_hash, active, failed_attempts, locked_until, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 1, 0, NULL, ?, ?)`,
    ).run(id, body.username, body.name, body.role, pinHash, at, at)

    writeAudit(db, {
      actor: { id: auth.id, name: auth.name, role: auth.role },
      category: 'security',
      action: 'Pengguna ditambahkan',
      summary: `${body.name} (@${body.username}) · ${body.role}`,
      entityType: 'user',
      entityId: id,
      requestId: request.id,
    })

    const next = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow
    reply.code(201)
    return { user: rowToUser(next) }
  })

  app.patch('/users/:id', async (request) => {
    const auth = requirePermission(request, 'user:manage')
    const { id } = request.params as { id: string }
    const body = userPatchSchema.parse(request.body)
    const target = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as
      | UserRow
      | undefined
    if (!target) throw notFound('Pengguna tidak ditemukan.')

    if (body.username) {
      assertUsernameAvailable(db, body.username, target.id)
    }
    if (target.id === auth.id && body.active === false) {
      throw badRequest('Anda tidak dapat menonaktifkan akun sendiri.')
    }
    if (target.id === auth.id && body.role && body.role !== 'owner') {
      throw badRequest('Owner tidak dapat menurunkan peran akunnya sendiri.')
    }
    const willDeactivate = body.active === false
    const willDemote = target.role === 'owner' && body.role === 'kasir'
    if (target.role === 'owner' && (willDeactivate || willDemote) && countActiveOwners(db) <= 1) {
      throw badRequest('Minimal satu owner harus tetap aktif.')
    }

    const nextActive =
      body.active === undefined ? target.active : body.active ? 1 : 0
    const nextRole = body.role ?? target.role

    db.prepare(
      'UPDATE users SET username = ?, name = ?, role = ?, active = ?, updated_at = ? WHERE id = ?',
    ).run(
      body.username ?? target.username,
      body.name ?? target.name,
      nextRole,
      nextActive,
      nowIso(),
      id,
    )

    // A deactivated or demoted user must not keep an owner-level session open.
    if (nextActive === 0 || nextRole !== target.role) {
      revokeUserSessions(db, id)
    }

    writeAudit(db, {
      actor: { id: auth.id, name: auth.name, role: auth.role },
      category: 'security',
      action: 'Pengguna diubah',
      summary: `${body.name ?? target.name} (@${body.username ?? target.username}) · ${nextRole} · ${
        nextActive === 1 ? 'aktif' : 'nonaktif'
      }`,
      entityType: 'user',
      entityId: id,
      requestId: request.id,
    })

    const next = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow
    return { user: rowToUser(next) }
  })

  app.delete('/users/:id', async (request) => {
    const auth = requirePermission(request, 'user:manage')
    const { id } = request.params as { id: string }
    const target = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as
      | UserRow
      | undefined
    if (!target) throw notFound('Pengguna tidak ditemukan.')

    if (target.id === auth.id) {
      throw badRequest('Anda tidak dapat menghapus akun sendiri.')
    }
    if (target.role === 'owner' && target.active === 1 && countActiveOwners(db) <= 1) {
      throw badRequest('Minimal satu owner harus tetap aktif.')
    }

    const used = userDependencies
      .map((dependency) => {
        const row = db
          .prepare(
            `SELECT COUNT(*) AS c FROM ${dependency.table} WHERE ${dependency.column} = ?`,
          )
          .get(id) as { c: number }
        return { ...dependency, count: row.c }
      })
      .filter((dependency) => dependency.count > 0)

    if (used.length > 0) {
      const labels = [...new Set(used.map((dependency) => dependency.label))].join(', ')
      throw conflict(
        'USER_IN_USE',
        `Akun ${target.name} tidak bisa dihapus karena masih terkait ${labels}. Nonaktifkan akun agar dapat menyimpan riwayat.`,
      )
    }

    db.transaction(() => {
      revokeUserSessions(db, id)
      // Activity entries keep the actor name/role for the audit trail; only the
      // link to the removed account is cleared so the FK stays valid.
      db.prepare('UPDATE audit_log SET actor_id = NULL WHERE actor_id = ?').run(id)
      db.prepare('UPDATE stock_movements SET actor_id = NULL WHERE actor_id = ?').run(id)
      db.prepare('DELETE FROM users WHERE id = ?').run(id)
      writeAudit(db, {
        actor: { id: auth.id, name: auth.name, role: auth.role },
        category: 'security',
        action: 'Pengguna dihapus',
        summary: `${target.name} (@${target.username}) dihapus permanen`,
        entityType: 'user',
        entityId: id,
        requestId: request.id,
      })
    })()

    return { ok: true }
  })
}
