import type { Role } from '../types'

/**
 * Permission matrix. These checks are enforced in the UI *and* in the store
 * reducer. A browser-only app cannot stop a determined user from editing
 * localStorage — the real enforcement must live in the backend.
 */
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
  ],
  kasir: [
    'dashboard:view',
    'pos:use',
    'product:view',
    'order:refund',
    'shift:use',
  ],
}

export function can(
  role: Role | undefined | null,
  permission: Permission,
): boolean {
  if (!role) return false
  return matrix[role].includes(permission)
}

export const roleLabels: Record<Role, string> = {
  owner: 'Owner',
  kasir: 'Kasir',
}

/** Roles allowed to approve a cashier's sensitive action via PIN. */
export function isOwnerRole(role: Role | undefined | null): boolean {
  return role === 'owner'
}
