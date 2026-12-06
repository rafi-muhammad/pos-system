import type { ReactNode } from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import { can } from '../../lib/permissions'
import type { Permission } from '../../lib/permissions'
import { selectCurrentUser, useApp } from '../../store/AppStore'

/** Blocks every app route until a user is signed in. */
export function RequireAuth() {
  const { state } = useApp()
  if (!state.session || !selectCurrentUser(state)) {
    return <Navigate to="/login" replace />
  }
  return <Outlet />
}

/** Redirects away from owner-only screens. */
export function RequirePermission({
  permission,
  children,
}: {
  permission: Permission
  children: ReactNode
}) {
  const { state } = useApp()
  const user = selectCurrentUser(state)
  if (!can(user?.role, permission)) {
    return <Navigate to="/" replace />
  }
  return <>{children}</>
}
