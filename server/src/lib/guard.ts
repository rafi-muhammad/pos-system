import type { FastifyReply, FastifyRequest } from 'fastify'
import { forbidden, unauthorized } from './errors.js'
import { can } from './permissions.js'
import type { Permission } from './permissions.js'
import { rowToUser } from './serializers.js'
import type { UserRow } from './rows.js'

export interface AuthUser {
  id: string
  username: string
  name: string
  role: 'owner' | 'kasir'
  active: boolean
}

declare module 'fastify' {
  interface FastifyRequest {
    auth: AuthUser | null
    sessionTokenHash: string | null
  }
}

export function toAuthUser(row: UserRow): AuthUser {
  return {
    id: row.id,
    username: row.username,
    name: row.name,
    role: row.role,
    active: row.active === 1,
  }
}

export function requireAuth(request: FastifyRequest): AuthUser {
  if (!request.auth) throw unauthorized()
  return request.auth
}

export function requirePermission(
  request: FastifyRequest,
  permission: Permission,
): AuthUser {
  const user = requireAuth(request)
  if (!can(user.role, permission)) {
    throw forbidden('Peran Anda tidak memiliki izin untuk aksi ini.')
  }
  return user
}

export function requireOwner(request: FastifyRequest): AuthUser {
  const user = requireAuth(request)
  if (user.role !== 'owner') {
    throw forbidden('Aksi ini hanya dapat dilakukan owner.')
  }
  return user
}

export function sessionUserFromRow(row: UserRow | undefined) {
  return row ? rowToUser(row) : null
}

export function assertActiveShiftOwner(
  shiftCashierId: string,
  user: AuthUser,
): void {
  if (user.role !== 'owner' && shiftCashierId !== user.id) {
    throw forbidden('Anda hanya dapat mengubah shift milik sendiri.')
  }
}

export function sendError(reply: FastifyReply, error: unknown) {
  return reply.send(error)
}
