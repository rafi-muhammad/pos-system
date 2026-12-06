import { ChevronDown, LogOut, Menu, Wallet } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { formatLongDate, formatTime, initials } from '../../lib/format'
import { roleLabels } from '../../lib/permissions'
import { shiftDuration } from '../../lib/shift'
import { cn } from '../../lib/cn'
import {
  selectCurrentUser,
  selectOpenShift,
  useApp,
} from '../../store/AppStore'

export function Topbar({ onOpenMenu }: { onOpenMenu: () => void }) {
  const { state, logout } = useApp()
  const navigate = useNavigate()
  const [now, setNow] = useState(() => new Date())
  const [menuOpen, setMenuOpen] = useState(false)

  const user = selectCurrentUser(state)
  const openShift = selectOpenShift(state)

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  const handleLogout = async () => {
    setMenuOpen(false)
    try {
      await logout()
    } finally {
      navigate('/login', { replace: true })
    }
  }

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-line bg-paper px-4 sm:px-5">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMenu}
          className="grid size-9 place-items-center rounded-control border border-line bg-surface text-ink transition-colors hover:bg-paper lg:hidden"
          aria-label="Buka menu"
        >
          <Menu className="size-5" />
        </button>
        <p className="truncate text-sm text-muted">{formatLongDate(now)}</p>
      </div>

      <div className="flex shrink-0 items-center gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => navigate('/shift')}
          className={cn(
            'hidden items-center gap-1.5 text-xs font-medium sm:inline-flex',
            openShift ? 'text-emerald-700' : 'text-amber-700',
          )}
        >
          <span
            className={cn(
              'size-1.5 rounded-full',
              openShift ? 'bg-emerald-600' : 'bg-amber-500',
            )}
          />
          {openShift
            ? `${openShift.cashierName}, ${shiftDuration(openShift.openedAt)}`
            : 'Shift belum dibuka'}
          {!openShift && <Wallet className="size-3.5" />}
        </button>

        <span className="hidden font-display text-base font-semibold text-ink tabular-nums sm:inline">
          {formatTime(now)}
        </span>

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((value) => !value)}
            className="flex items-center gap-2 rounded-control border border-line bg-surface py-1 pr-2 pl-1 transition-colors hover:border-ink/25"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
          >
            <span className="grid size-7 place-items-center rounded-control bg-paper text-xs font-semibold text-ink">
              {initials(user?.name ?? '') || '?'}
            </span>
            <span className="hidden text-xs font-medium text-ink md:inline">
              {user?.name ?? 'Pengguna'}
            </span>
            <ChevronDown
              className={cn(
                'size-3.5 text-muted transition-transform',
                menuOpen && 'rotate-180',
              )}
            />
          </button>

          {menuOpen && (
            <>
              <button
                type="button"
                className="fixed inset-0 z-40 cursor-default"
                aria-label="Tutup menu pengguna"
                onClick={() => setMenuOpen(false)}
              />
              <div
                className="absolute top-full right-0 z-50 mt-2 w-60 overflow-hidden rounded-panel border border-line bg-surface shadow-overlay animate-panel-in"
                role="menu"
              >
                <div className="border-b border-line p-3.5">
                  <p className="text-sm font-semibold text-ink">{user?.name}</p>
                  <p className="mt-0.5 text-xs text-muted">
                    @{user?.username}, {user ? roleLabels[user.role] : 'Tamu'}
                  </p>
                  <p className="mt-2 text-xs text-muted">
                    {openShift
                      ? `Shift aktif ${shiftDuration(openShift.openedAt)}`
                      : 'Belum ada shift aktif'}
                  </p>
                </div>
                <div className="p-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false)
                      navigate('/shift')
                    }}
                    className="flex w-full items-center gap-2 rounded-control px-2.5 py-2 text-left text-[13px] font-medium text-muted transition-colors hover:bg-paper hover:text-ink"
                    role="menuitem"
                  >
                    <Wallet className="size-4" />
                    Shift & kas
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-control px-2.5 py-2 text-left text-[13px] font-medium text-red-700 transition-colors hover:bg-red-50"
                    role="menuitem"
                  >
                    <LogOut className="size-4" />
                    Keluar
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
