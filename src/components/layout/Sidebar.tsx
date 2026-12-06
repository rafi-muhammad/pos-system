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
  UtensilsCrossed,
  Wallet,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { NavLink, useNavigate } from 'react-router-dom'
import { cn } from '../../lib/cn'
import { initials } from '../../lib/format'
import { can, roleLabels } from '../../lib/permissions'
import type { Permission } from '../../lib/permissions'
import { selectCurrentUser, selectOpenShift, useApp } from '../../store/AppStore'

interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  end?: boolean
  permission?: Permission
}

const mainNav: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/kasir', label: 'Kasir', icon: ShoppingCart, permission: 'pos:use' },
  { to: '/shift', label: 'Shift & Kas', icon: Wallet, permission: 'shift:use' },
  { to: '/produk', label: 'Produk', icon: Package, permission: 'product:view' },
  {
    to: '/transaksi',
    label: 'Transaksi',
    icon: ReceiptText,
  },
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
    <div className="space-y-1">
      {collapsed ? (
        <div className="mx-3 mb-2 border-t border-slate-100" />
      ) : (
        <p className="px-3 pb-1 text-[10px] font-bold tracking-[0.14em] text-slate-400 uppercase">
          {label}
        </p>
      )}
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          onClick={onNavigate}
          title={collapsed ? item.label : undefined}
          className={({ isActive }) =>
            cn(
              'group flex items-center gap-3 rounded-xl py-2.5 text-sm font-semibold transition-all duration-150',
              collapsed ? 'justify-center px-0' : 'px-3',
              isActive
                ? 'bg-primary-500 text-white shadow-md shadow-primary-500/30'
                : 'text-slate-500 hover:bg-slate-100/80 hover:text-slate-900',
            )
          }
        >
          <item.icon className="size-5 shrink-0" strokeWidth={2.1} />
          {!collapsed && <span className="truncate">{item.label}</span>}
        </NavLink>
      ))}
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
          'flex h-16 shrink-0 items-center gap-3 border-b border-slate-100',
          collapsed ? 'justify-center px-2' : 'px-5',
        )}
      >
        <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-primary-400 to-primary-600 text-white shadow-float">
          <UtensilsCrossed className="size-5" strokeWidth={2.2} />
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <p className="truncate text-[15px] leading-tight font-extrabold tracking-tight text-slate-900">
              {state.settings.storeName}
            </p>
            <p className="text-[11px] font-medium text-slate-400">POS Kasir</p>
          </div>
        )}
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
        <NavSection
          label="Menu Utama"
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

      <div className="shrink-0 space-y-2 border-t border-slate-100 p-3">
        <NavLink
          to="/shift"
          onClick={onNavigate}
          title={collapsed ? 'Shift & Kas' : undefined}
          className={cn(
            'flex items-center gap-2.5 rounded-2xl bg-slate-900 p-2.5 text-white transition hover:bg-slate-800',
            collapsed && 'justify-center',
          )}
        >
          <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-500 text-sm font-bold">
            {initials(user?.name ?? '') || '?'}
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] leading-tight font-bold">
                {user?.name ?? 'Pengguna'}
              </p>
              <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <span
                  className={cn(
                    'size-1.5 rounded-full',
                    openShift ? 'animate-pulse bg-emerald-400' : 'bg-amber-400',
                  )}
                />
                {openShift ? 'Shift aktif' : 'Shift belum dibuka'}
              </p>
            </div>
          )}
        </NavLink>

        {!collapsed && (
          <div className="flex items-center justify-between gap-1 px-1">
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
              {role ? roleLabels[role] : 'Tamu'}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-[10px] font-bold text-slate-400 transition hover:bg-red-50 hover:text-red-600"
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
              'flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-slate-400 transition hover:bg-slate-100 hover:text-slate-700',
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
        'fixed inset-y-0 left-0 z-40 hidden border-r border-slate-200/80 bg-white transition-all duration-200 lg:flex',
        collapsed ? 'w-20' : 'w-64',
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
