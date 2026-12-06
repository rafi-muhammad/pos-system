import type { DB } from '../db/database.js'
import { nowIso } from '../db/database.js'
import { config } from '../config.js'
import { randomToken, sha256 } from './ids.js'
import { toAuthUser } from './guard.js'
import type { AuthUser } from './guard.js'
import type { UserRow } from './rows.js'

export const SESSION_COOKIE = 'pos_session'
const SESSION_IDLE_MS = 2 * 60 * 60 * 1000

export interface SessionResult {
  token: string
  user: AuthUser
  expiresAt: string
}

export function createSession(
  db: DB,
  user: UserRow,
  meta: { ip?: string; userAgent?: string },
): SessionResult {
  const token = randomToken(32)
  const tokenHash = sha256(token)
  const now = new Date()
  const expiresAt = new Date(
    now.getTime() + config.sessionHours * 60 * 60 * 1000,
  ).toISOString()

  db.prepare(
    `INSERT INTO sessions (token_hash, user_id, created_at, expires_at, ip, user_agent)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(
    tokenHash,
    user.id,
    now.toISOString(),
    expiresAt,
    meta.ip ?? null,
    meta.userAgent ?? null,
  )

  return { token, user: toAuthUser(user), expiresAt }
}

export function resolveSession(db: DB, token: string | undefined): AuthUser | null {
  if (!token) return null
  const tokenHash = sha256(token)
  const row = db
    .prepare(
      `SELECT u.*, s.created_at AS session_created_at, s.expires_at AS session_expires_at
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.revoked_at IS NULL`,
    )
    .get(tokenHash) as
    | (UserRow & {
        session_created_at: string
        session_expires_at: string
      })
    | undefined

  if (!row) return null
  if (row.active !== 1) return null

  const now = Date.now()
  const hardExpiry = new Date(row.session_expires_at).getTime()
  const idleExpiry = new Date(row.session_created_at).getTime() + SESSION_IDLE_MS
  if (hardExpiry < now || idleExpiry < now) {
    db.prepare('UPDATE sessions SET revoked_at = ? WHERE token_hash = ?').run(
      nowIso(),
      tokenHash,
    )
    return null
  }

  return toAuthUser(row)
}

export function revokeSession(db: DB, token: string | undefined): void {
  if (!token) return
  db.prepare(
    'UPDATE sessions SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL',
  ).run(nowIso(), sha256(token))
}

export function revokeUserSessions(
  db: DB,
  userId: string,
  exceptToken?: string,
): void {
  if (exceptToken) {
    db.prepare(
      'UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND token_hash <> ? AND revoked_at IS NULL',
    ).run(nowIso(), userId, sha256(exceptToken))
    return
  }
  db.prepare(
    'UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL',
  ).run(nowIso(), userId)
}

export function cookieOptions(expiresAt: string) {
  const maxAgeSeconds = Math.max(
    0,
    Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000),
  )
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: config.cookieSecure,
    path: '/',
    maxAge: maxAgeSeconds,
  }
}
