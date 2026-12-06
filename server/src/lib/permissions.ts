import type { Role } from './rows.js'

export type Permission =
  | 'dashboard:view'
  | 'pos:use'
  | 'product:view'
  | 'product:write'
  | 'category:write'
  | 'order:viewAll'
  | 'order:refund'
  | 'order:export'
  | 'discount:unlimited'
  | 'shift:use'
  | 'shift:viewAll'
  | 'settings:write'
  | 'report:view'
  | 'user:manage'

const matrix: Record<Role, Permission[]> = {
  owner: [
    'dashboard:view',
    'pos:use',
    'product:view',
    'product:write',
    'category:write',
    'order:viewAll',
    'order:refund',
    'order:export',
    'discount:unlimited',
    'shift:use',
    'shift:viewAll',
    'settings:write',
    'report:view',
    'user:manage',
  ],
  kasir: ['dashboard:view', 'pos:use', 'product:view', 'order:refund', 'shift:use'],
}

export function permissionsFor(role: Role): Permission[] {
  return matrix[role]
}

export function can(role: Role | undefined | null, permission: Permission): boolean {
  if (!role) return false
  return matrix[role].includes(permission)
}
