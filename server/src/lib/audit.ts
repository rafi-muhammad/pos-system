import type { DB } from '../db/database.js'
import { nowIso } from '../db/database.js'
import { uuid } from './ids.js'
import type { AuditCategory, AuditRow, Role } from './rows.js'

export interface AuditActor {
  id: string | null
  name: string
  role: Role | 'system'
}

export interface AuditInput {
  actor: AuditActor
  category: AuditCategory
  action: string
  summary: string
  entityType?: string | null
  entityId?: string | null
  metadata?: unknown
  requestId?: string | null
}

export function systemActor(name = 'Sistem'): AuditActor {
  return { id: null, name, role: 'system' }
}

export function writeAudit(db: DB, input: AuditInput): void {
  db.prepare(
    `INSERT INTO audit_log
      (id, at, actor_id, actor_name, role, category, action, summary, entity_type, entity_id, metadata, request_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    uuid(),
    nowIso(),
    input.actor.id,
    input.actor.name,
    input.actor.role,
    input.category,
    input.action,
    input.summary,
    input.entityType ?? null,
    input.entityId ?? null,
    input.metadata === undefined ? null : JSON.stringify(input.metadata),
    input.requestId ?? null,
  )
}

export function listAudit(
  db: DB,
  options: { limit?: number; offset?: number; category?: string } = {},
): AuditRow[] {
  const limit = Math.min(Math.max(options.limit ?? 300, 1), 1000)
  const offset = Math.max(options.offset ?? 0, 0)
  if (options.category) {
    return db
      .prepare(
        'SELECT * FROM audit_log WHERE category = ? ORDER BY at DESC LIMIT ? OFFSET ?',
      )
      .all(options.category, limit, offset) as AuditRow[]
  }
  return db
    .prepare('SELECT * FROM audit_log ORDER BY at DESC LIMIT ? OFFSET ?')
    .all(limit, offset) as AuditRow[]
}
