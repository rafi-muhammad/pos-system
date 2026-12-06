import {
  ChevronsLeft,
  ChevronsRight,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Package,
  ReceiptText,
  Settings,
  ShoppingCart,
  Wallet,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { NavLink, useNavigate } from 'react-router-dom'
import { cn } from '../../lib/cn'
import { initials } from '../../lib/format'
import { can, roleLabels } from '../../lib/permissions'
import type { Permission } from '../../lib/permissions'
import {
  selectCurrentUser,
  selectOpenShift,
  useApp,
} from '../../store/AppStore'

interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  end?: boolean
  permission?: Permission
}

const mainNav: NavItem[] = [
  { to: '/', label: 'Ringkasan', icon: LayoutDashboard, end: true },
  { to: '/kasir', label: 'Kasir', icon: ShoppingCart, permission: 'pos:use' },
  { to: '/transaksi', label: 'Transaksi', icon: ReceiptText },
  { to: '/produk', label: 'Produk', icon: Package, permission: 'product:view' },
  { to: '/shift', label: 'Shift & kas', icon: Wallet, permission: 'shift:use' },
]

const secondaryNav: NavItem[] = [
  {
    to: '/laporan',
    label: 'Laporan',
    icon: ClipboardList,
    permission: 'report:view',
  },
  {
    to: '/pengaturan',
    label: 'Pengaturan',
    icon: Settings,
    permission: 'settings:write',
  },
]

function NavSection({
  label,
  items,
  collapsed,
  onNavigate,
}: {
  label: string
  items: NavItem[]
  collapsed: boolean
  onNavigate?: () => void
}) {
  if (items.length === 0) return null

  return (
    <div>
      {!collapsed && (
        <p className="px-3 pb-1 text-xs font-medium text-muted">{label}</p>
      )}
      <div className="space-y-0.5">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            title={collapsed ? item.label : undefined}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-2.5 border-l-2 py-2 text-sm font-medium transition-colors',
                collapsed ? 'justify-center px-0' : 'px-3',
                isActive
                  ? 'border-primary-500 bg-primary-50/70 text-primary-800'
                  : 'border-transparent text-muted hover:bg-paper hover:text-ink',
              )
            }
          >
            <item.icon className="size-[18px] shrink-0" strokeWidth={1.8} />
            {!collapsed && <span className="truncate">{item.label}</span>}
          </NavLink>
        ))}
      </div>
    </div>
  )
}

export function SidebarContent({
  collapsed,
  onNavigate,
  onToggleCollapse,
}: {
  collapsed: boolean
  onNavigate?: () => void
  onToggleCollapse?: () => void
}) {
  const { state, logout } = useApp()
  const navigate = useNavigate()
  const user = selectCurrentUser(state)
  const openShift = selectOpenShift(state)
  const role = user?.role

  const visible = (item: NavItem) =>
    !item.permission || can(role, item.permission)

  const handleLogout = async () => {
    try {
      await logout()
    } finally {
      onNavigate?.()
      navigate('/login', { replace: true })
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div
        className={cn(
          'flex h-14 shrink-0 items-center gap-2.5 border-b border-line',
          collapsed ? 'justify-center px-2' : 'px-4',
        )}
      >
        <div className="grid size-8 shrink-0 place-items-center rounded-control bg-ink font-display text-lg font-semibold text-surface">
          WN
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <p className="truncate font-display text-lg leading-tight font-semibold text-ink">
              {state.settings.storeName}
            </p>
            <p className="text-xs text-muted">Kasir</p>
          </div>
        )}
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4">
        <NavSection
          label="Operasional"
          items={mainNav.filter(visible)}
          collapsed={collapsed}
          onNavigate={onNavigate}
        />
        <NavSection
          label="Owner"
          items={secondaryNav.filter(visible)}
          collapsed={collapsed}
          onNavigate={onNavigate}
        />
      </nav>

      <div className="shrink-0 border-t border-line p-2.5">
        <NavLink
          to="/shift"
          onClick={onNavigate}
          title={collapsed ? 'Shift & kas' : undefined}
          className={cn(
            'flex items-center gap-2.5 rounded-control border border-line bg-paper/60 p-2 transition-colors hover:border-ink/20',
            collapsed && 'justify-center',
          )}
        >
          <div className="grid size-8 shrink-0 place-items-center rounded-control bg-surface text-xs font-semibold text-ink">
            {initials(user?.name ?? '') || '?'}
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] leading-tight font-semibold text-ink">
                {user?.name ?? 'Pengguna'}
              </p>
              <p className="flex items-center gap-1.5 text-xs text-muted">
                <span
                  className={cn(
                    'size-1.5 rounded-full',
                    openShift ? 'bg-emerald-600' : 'bg-amber-500',
                  )}
                />
                {openShift ? 'Shift aktif' : 'Shift belum dibuka'}
              </p>
            </div>
          )}
        </NavLink>

        {!collapsed && (
          <div className="mt-1.5 flex items-center justify-between gap-1 px-1">
            <span className="text-xs text-muted">
              {role ? roleLabels[role] : 'Tamu'}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 rounded-control px-1.5 py-1 text-xs font-medium text-muted transition-colors hover:bg-red-50 hover:text-red-700"
            >
              <LogOut className="size-3.5" />
              Keluar
            </button>
          </div>
        )}

        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            className={cn(
              'mt-1 flex w-full items-center gap-2 rounded-control px-2 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-paper hover:text-ink',
              collapsed && 'justify-center px-0',
            )}
          >
            {collapsed ? (
              <ChevronsRight className="size-4" />
            ) : (
              <>
                <ChevronsLeft className="size-4" />
                Ciutkan menu
              </>
            )}
          </button>
        )}
      </div>
    </div>
  )
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
}: {
  collapsed: boolean
  onToggleCollapse: () => void
}) {
  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-40 hidden border-r border-line bg-surface transition-[width] duration-150 lg:flex',
        collapsed ? 'w-16' : 'w-[200px]',
      )}
    >
      <div className="w-full">
        <SidebarContent
          collapsed={collapsed}
          onToggleCollapse={onToggleCollapse}
        />
      </div>
    </aside>
  )
}
