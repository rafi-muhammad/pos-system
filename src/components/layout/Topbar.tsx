import {
  CalendarDays,
  ChevronDown,
  Clock3,
  LogOut,
  Menu,
  ShieldCheck,
  UserRound,
  Wallet,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { formatLongDate, formatTime, initials } from '../../lib/format'
import { roleLabels } from '../../lib/permissions'
import { shiftDuration } from '../../lib/shift'
import { cn } from '../../lib/cn'
import { selectCurrentUser, selectOpenShift, useApp } from '../../store/AppStore'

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
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200/70 bg-slate-50/85 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMenu}
          className="grid size-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:bg-slate-100 lg:hidden"
          aria-label="Buka menu"
        >
          <Menu className="size-5" />
        </button>
        <div className="flex min-w-0 items-center gap-2 text-sm text-slate-500">
          <CalendarDays className="size-4 shrink-0 text-primary-500" />
          <span className="truncate font-medium">
            {formatLongDate(now)}
          </span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        {openShift ? (
          <button
            type="button"
            onClick={() => navigate('/shift')}
            className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-700 transition hover:bg-emerald-100 sm:inline-flex"
          >
            <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />
            {openShift.cashierName} · {shiftDuration(openShift.openedAt)}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => navigate('/shift')}
            className="hidden items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] font-bold text-amber-700 transition hover:bg-amber-100 sm:inline-flex"
          >
            <Wallet className="size-3.5" />
            Shift belum dibuka
          </button>
        )}

        <div className="hidden flex-col items-end leading-tight sm:flex">
          <span className="text-sm font-bold text-slate-900 tabular-nums">
            {formatTime(now)}
          </span>
          <span className="text-[10px] font-semibold tracking-wide text-slate-400">
            WIB
          </span>
        </div>

        <div className="relative ml-1">
          <button
            type="button"
            onClick={() => setMenuOpen((value) => !value)}
            className="flex items-center gap-2.5 rounded-full border border-slate-200 bg-white py-1 pr-2.5 pl-1 shadow-sm transition hover:border-slate-300"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
          >
            <span className="grid size-8 place-items-center rounded-full bg-primary-100 text-xs font-bold text-primary-700">
              {initials(user?.name ?? '') || '?'}
            </span>
            <div className="hidden leading-tight md:block">
              <p className="max-w-28 truncate text-xs font-bold text-slate-900">
                {user?.name ?? 'Pengguna'}
              </p>
              <p className="flex items-center gap-1 text-[10px] text-slate-400">
                {user?.role === 'owner' ? (
                  <ShieldCheck className="size-2.5" />
                ) : (
                  <UserRound className="size-2.5" />
                )}
                {user ? roleLabels[user.role] : 'Tamu'}
              </p>
            </div>
            <ChevronDown
              className={cn(
                'size-4 text-slate-400 transition',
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
                className="absolute top-full right-0 z-50 mt-2 w-64 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl animate-fade-in"
                role="menu"
              >
                <div className="border-b border-slate-100 p-4">
                  <p className="text-sm font-bold text-slate-900">
                    {user?.name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    @{user?.username} ·{' '}
                    {user ? roleLabels[user.role] : 'Tamu'}
                  </p>
                  <div className="mt-2.5 flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-500">
                    <Clock3 className="size-3.5 shrink-0" />
                    {openShift
                      ? `Shift aktif · ${shiftDuration(openShift.openedAt)}`
                      : 'Belum ada shift aktif'}
                  </div>
                </div>
                <div className="p-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false)
                      navigate('/shift')
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[13px] font-semibold text-slate-600 transition hover:bg-slate-50"
                    role="menuitem"
                  >
                    <Wallet className="size-4" />
                    Shift & Kas
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[13px] font-semibold text-red-600 transition hover:bg-red-50"
                    role="menuitem"
                  >
                    <LogOut className="size-4" />
                    Ganti pengguna / keluar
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
