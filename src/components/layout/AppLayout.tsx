import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { cn } from '../../lib/cn'
import { Sidebar, SidebarContent } from './Sidebar'
import { Topbar } from './Topbar'

export function AppLayout() {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()

  return (
    <div className="min-h-svh bg-paper">
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((value) => !value)}
      />

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Tutup menu"
            onClick={() => setMobileOpen(false)}
            className="absolute inset-0 bg-ink/45 animate-fade-in"
          />
          <aside className="absolute inset-y-0 left-0 flex w-64 max-w-[80vw] flex-col border-r border-line bg-surface shadow-overlay animate-slide-in-right">
            <SidebarContent
              collapsed={false}
              onNavigate={() => setMobileOpen(false)}
            />
          </aside>
        </div>
      )}

      <div
        className={cn(
          'flex min-h-svh flex-col transition-[padding] duration-150',
          collapsed ? 'lg:pl-16' : 'lg:pl-[200px]',
        )}
      >
        <Topbar onOpenMenu={() => setMobileOpen(true)} />
        <main className="flex-1 px-4 py-4 sm:px-5 lg:px-6 lg:py-5">
          <Outlet />
        </main>
        {location.pathname !== '/kasir' && (
          <footer className="px-4 pb-4 text-center text-xs text-muted sm:px-5 lg:px-6">
            Warung Nusantara POS
          </footer>
        )}
      </div>
    </div>
  )
}
