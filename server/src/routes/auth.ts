import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import type { DB } from '../db/database.js'
import { nowIso } from '../db/database.js'
import { writeAudit } from '../lib/audit.js'
import { AppError, badRequest, unauthorized } from '../lib/errors.js'
import {
  requireAuth,
  requirePermission,
} from '../lib/guard.js'
import { validPin, hashPin, verifyPin } from '../lib/pin.js'
import { issueApproval } from '../lib/approvals.js'
import {
  SESSION_COOKIE,
  cookieOptions,
  createSession,
  resolveSession,
  revokeSession,
  revokeUserSessions,
} from '../lib/session.js'
import type { ApprovalRow, UserRow } from '../lib/rows.js'

const loginSchema = z
  .object({
    username: z.string().trim().min(1).max(64),
    pin: z.string().trim().regex(/^\d{4,6}$/),
  })
  .strict()

const changePinSchema = z
  .object({
    userId: z.string().min(1),
    newPin: z.string().trim(),
    currentPin: z.string().trim().optional(),
  })
  .strict()

const approvalSchema = z
  .object({
    purpose: z.enum(['discount_override', 'order_refund']),
    payload: z.record(z.string(), z.unknown()),
    pin: z.string().trim().regex(/^\d{4,6}$/),
    ownerUsername: z.string().trim().optional(),
  })
  .strict()

const MAX_FAILED = 5
const LOCK_MINUTES = 5

export async function authRoutes(app: FastifyInstance, db: DB): Promise<void> {
  app.post(
    '/auth/login',
    { config: { rateLimit: { max: 12, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const body = loginSchema.parse(request.body)
      const username = body.username.toLowerCase()
      const user = db
        .prepare('SELECT * FROM users WHERE username = ? COLLATE NOCASE')
        .get(username) as UserRow | undefined

      if (!user || user.active !== 1) {
        writeAudit(db, {
          actor: { id: null, name: body.username, role: 'system' },
          category: 'auth',
          action: 'Login gagal',
          summary: `Percobaan login untuk @${username} (akun tidak ditemukan/nonaktif)`,
          requestId: request.id,
        })
        throw new AppError(
          401,
          'INVALID_CREDENTIALS',
          'Nama pengguna atau PIN salah.',
        )
      }

      if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
        const remaining = Math.ceil(
          (new Date(user.locked_until).getTime() - Date.now()) / 60000,
        )
        throw new AppError(
          429,
          'ACCOUNT_LOCKED',
          `Akun terkunci sementara. Coba lagi dalam ${Math.max(remaining, 1)} menit.`,
        )
      }

      const valid = await verifyPin(user.pin_hash, body.pin)
      if (!valid) {
        const attempts = user.failed_attempts + 1
        const locked =
          attempts >= MAX_FAILED
            ? new Date(Date.now() + LOCK_MINUTES * 60_000).toISOString()
            : null
        db.prepare(
          'UPDATE users SET failed_attempts = ?, locked_until = ?, updated_at = ? WHERE id = ?',
        ).run(locked ? 0 : attempts, locked, nowIso(), user.id)

        writeAudit(db, {
          actor: { id: user.id, name: user.name, role: user.role },
          category: 'auth',
          action: 'Login gagal',
          summary: locked
            ? `PIN salah ${MAX_FAILED}× - akun ${user.name} dikunci ${LOCK_MINUTES} menit`
            : `PIN salah untuk ${user.name} (percobaan ${attempts}/${MAX_FAILED})`,
          entityType: 'user',
          entityId: user.id,
          requestId: request.id,
        })

        throw new AppError(
          401,
          'INVALID_CREDENTIALS',
          locked
            ? `PIN salah. Akun dikunci ${LOCK_MINUTES} menit.`
            : 'Nama pengguna atau PIN salah.',
        )
      }

      db.prepare(
        'UPDATE users SET failed_attempts = 0, locked_until = NULL, updated_at = ? WHERE id = ?',
      ).run(nowIso(), user.id)

      const session = createSession(db, user, {
        ip: request.ip,
        userAgent: request.headers['user-agent'],
      })
      reply.setCookie(SESSION_COOKIE, session.token, cookieOptions(session.expiresAt))

      writeAudit(db, {
        actor: { id: user.id, name: user.name, role: user.role },
        category: 'auth',
        action: 'Login',
        summary: `Masuk sebagai ${user.name} (${user.role})`,
        entityType: 'user',
        entityId: user.id,
        requestId: request.id,
      })

      return {
        user: session.user,
        expiresAt: session.expiresAt,
      }
    },
  )

  app.post('/auth/logout', async (request, reply) => {
    const token = request.cookies[SESSION_COOKIE]
    const auth = resolveSession(db, token)
    revokeSession(db, token)
    reply.clearCookie(SESSION_COOKIE, { path: '/' })
    if (auth) {
      writeAudit(db, {
        actor: { id: auth.id, name: auth.name, role: auth.role },
        category: 'auth',
        action: 'Logout',
        summary: `${auth.name} keluar dari aplikasi`,
        requestId: request.id,
      })
    }
    return { ok: true }
  })

  app.get('/auth/me', async (request) => {
    if (!request.auth) return { user: null }
    return { user: request.auth }
  })

  app.post('/auth/change-pin', async (request, reply) => {
    const auth = requireAuth(request)
    const body = changePinSchema.parse(request.body)
    if (!validPin(body.newPin)) {
      throw badRequest('PIN harus 4–6 digit angka.')
    }

    const target = db
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(body.userId) as UserRow | undefined
    if (!target) throw new AppError(404, 'NOT_FOUND', 'Pengguna tidak ditemukan.')

    const isSelf = target.id === auth.id
    if (!isSelf) {
      requirePermission(request, 'user:manage')
    } else {
      if (!body.currentPin) {
        throw badRequest('Masukkan PIN lama untuk mengubah PIN Anda sendiri.')
      }
      const ok = await verifyPin(target.pin_hash, body.currentPin)
      if (!ok) {
        throw new AppError(403, 'INVALID_PIN', 'PIN lama salah.')
      }
    }

    const pinHash = await hashPin(body.newPin)
    db.prepare(
      'UPDATE users SET pin_hash = ?, failed_attempts = 0, locked_until = NULL, updated_at = ? WHERE id = ?',
    ).run(pinHash, nowIso(), target.id)
    revokeUserSessions(db, target.id)
    if (isSelf) {
      reply.clearCookie(SESSION_COOKIE, { path: '/' })
    }

    writeAudit(db, {
      actor: { id: auth.id, name: auth.name, role: auth.role },
      category: 'security',
      action: 'PIN diubah',
      summary: `PIN ${target.name} diperbarui${isSelf ? ' (sesi diakhiri)' : ''}`,
      entityType: 'user',
      entityId: target.id,
      requestId: request.id,
    })

    return { ok: true, signedOut: isSelf }
  })

  app.post(
    '/approvals',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (request) => {
      const auth = requireAuth(request)
      const body = approvalSchema.parse(request.body)

      let owners = db
        .prepare("SELECT * FROM users WHERE role = 'owner' AND active = 1")
        .all() as UserRow[]
      if (body.ownerUsername) {
        owners = owners.filter(
          (owner) =>
            owner.username.toLowerCase() === body.ownerUsername!.toLowerCase(),
        )
      }

      let approvedBy: UserRow | null = null
      for (const owner of owners) {
        if (await verifyPin(owner.pin_hash, body.pin)) {
          approvedBy = owner
          break
        }
      }

      if (!approvedBy) {
        writeAudit(db, {
          actor: { id: auth.id, name: auth.name, role: auth.role },
          category: 'security',
          action: 'Otorisasi owner gagal',
          summary: `PIN owner salah untuk ${body.purpose}`,
          requestId: request.id,
        })
        throw new AppError(403, 'INVALID_PIN', 'PIN owner salah.')
      }

      const approval = issueApproval(db, {
        purpose: body.purpose,
        payload: body.payload,
        requestedBy: auth.id,
        approvedBy: approvedBy.id,
      })

      writeAudit(db, {
        actor: { id: approvedBy.id, name: approvedBy.name, role: 'owner' },
        category: 'security',
        action: 'Otorisasi owner',
        summary: `Menyetujui ${body.purpose} untuk ${auth.name}`,
        entityType: 'approval',
        entityId: approval.id,
        metadata: { purpose: body.purpose, payload: body.payload },
        requestId: request.id,
      })

      return {
        token: approval.token,
        expiresAt: approval.expiresAt,
        approvedBy: { id: approvedBy.id, name: approvedBy.name },
      }
    },
  )

  // Expose pending/consumed approvals to the owner audit screen if needed.
  app.get('/approvals', async (request) => {
    requirePermission(request, 'report:view')
    const rows = db
      .prepare('SELECT * FROM approvals ORDER BY created_at DESC LIMIT 100')
      .all() as ApprovalRow[]
    return {
      approvals: rows.map((row) => ({
        id: row.id,
        purpose: row.purpose,
        requestedBy: row.requested_by,
        approvedBy: row.approved_by,
        createdAt: row.created_at,
        expiresAt: row.expires_at,
        consumedAt: row.consumed_at ?? undefined,
      })),
    }
  })

  app.get('/auth/sessions', async (request) => {
    const auth = requirePermission(request, 'report:view')
    if (auth.role !== 'owner') throw unauthorized()
    const rows = db
      .prepare(
        `SELECT s.created_at, s.expires_at, s.revoked_at, u.name, u.username
         FROM sessions s JOIN users u ON u.id = s.user_id
         ORDER BY s.created_at DESC LIMIT 50`,
      )
      .all()
    return { sessions: rows }
  })
}
