import type { DB } from '../db/database.js'
import { AppError, forbidden } from './errors.js'
import { randomToken, sha256, uuid } from './ids.js'
import { stableStringify } from './money.js'
import { nowIso } from '../db/database.js'
import type { ApprovalRow } from './rows.js'

export const APPROVAL_TTL_SECONDS = 120

export type ApprovalPurpose = 'discount_override' | 'order_refund'

export interface IssuedApproval {
  id: string
  token: string
  expiresAt: string
  purpose: ApprovalPurpose
}

export function issueApproval(
  db: DB,
  input: {
    purpose: ApprovalPurpose
    payload: unknown
    requestedBy: string
    approvedBy: string
  },
): IssuedApproval {
  const token = randomToken(32)
  const now = new Date()
  const expiresAt = new Date(
    now.getTime() + APPROVAL_TTL_SECONDS * 1000,
  ).toISOString()
  const id = uuid()

  db.prepare(
    `INSERT INTO approvals
      (id, token_hash, purpose, payload_hash, requested_by, approved_by, created_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    sha256(token),
    input.purpose,
    sha256(stableStringify(input.payload)),
    input.requestedBy,
    input.approvedBy,
    now.toISOString(),
    expiresAt,
  )

  return { id, token, expiresAt, purpose: input.purpose }
}

/**
 * Consumes a single-use owner approval. Must be called inside the same
 * transaction as the sensitive mutation it authorises.
 */
export function consumeApproval(
  db: DB,
  input: {
    token: string | undefined | null
    purpose: ApprovalPurpose
    payload: unknown
  },
): ApprovalRow {
  if (!input.token) {
    throw new AppError(
      403,
      'APPROVAL_REQUIRED',
      'Aksi ini membutuhkan persetujuan PIN owner.',
    )
  }
  const row = db
    .prepare('SELECT * FROM approvals WHERE token_hash = ?')
    .get(sha256(input.token)) as ApprovalRow | undefined

  if (!row) {
    throw forbidden('Token persetujuan owner tidak valid.')
  }
  if (row.purpose !== input.purpose) {
    throw forbidden('Token persetujuan tidak sesuai untuk aksi ini.')
  }
  if (row.consumed_at) {
    throw forbidden('Token persetujuan sudah dipakai. Minta owner menyetujui ulang.')
  }
  if (new Date(row.expires_at).getTime() < Date.now()) {
    throw forbidden('Token persetujuan sudah kedaluwarsa. Minta owner menyetujui ulang.')
  }
  if (row.payload_hash !== sha256(stableStringify(input.payload))) {
    throw forbidden('Detail aksi berubah sejak disetujui. Minta owner menyetujui ulang.')
  }

  db.prepare('UPDATE approvals SET consumed_at = ? WHERE id = ?').run(
    nowIso(),
    row.id,
  )
  return { ...row, consumed_at: nowIso() }
}


