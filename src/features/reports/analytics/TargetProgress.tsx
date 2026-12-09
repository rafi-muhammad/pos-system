import { Target } from 'lucide-react'
import { formatIDR } from '../../../lib/format'

function daysBetween(from: string, to: string): number {
  const start = new Date(`${from}T00:00:00Z`).getTime()
  const end = new Date(`${to}T00:00:00Z`).getTime()
  return Math.max(1, Math.round((end - start) / 86_400_000) + 1)
}

/** Target omzet bulanan dibandingkan dengan proyeksi dari rentang terpilih. */
export function TargetProgress({
  revenue,
  from,
  to,
  target,
}: {
  revenue: number
  from: string
  to: string
  target: number
}) {
  if (target <= 0) return null

  const days = daysBetween(from, to)
  const monthDate = new Date(`${to}T00:00:00Z`)
  const daysInMonth = new Date(
    Date.UTC(monthDate.getUTCFullYear(), monthDate.getUTCMonth() + 1, 0),
  ).getUTCDate()
  const projected = Math.round((revenue / days) * daysInMonth)
  const pct = Math.round((projected / target) * 1000) / 10
  const remaining = Math.max(target - projected, 0)
  const tone =
    pct >= 100
      ? 'bg-emerald-500'
      : pct >= 70
        ? 'bg-primary-500'
        : 'bg-amber-500'

  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-primary-50 text-primary-600">
            <Target className="size-4.5" />
          </span>
          <div>
            <p className="text-[13px] font-bold text-ink">Target omzet bulanan</p>
            <p className="text-[11px] text-muted">
              Proyeksi dari rata-rata omzet {days} hari pada rentang ini.
            </p>
          </div>
        </div>
        <p className="text-[13px] font-bold text-ink tabular-nums">{pct}%</p>
      </div>

      <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-paper">
        <div
          className={`h-full rounded-full ${tone}`}
          style={{ width: `${Math.min(Math.max(pct, 2), 100)}%` }}
        />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div>
          <p className="text-[11px] font-semibold tracking-wide text-muted uppercase">
            Realisasi rentang
          </p>
          <p className="text-[14px] font-bold text-ink tabular-nums">
            {formatIDR(revenue)}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-semibold tracking-wide text-muted uppercase">
            Proyeksi bulan
          </p>
          <p className="text-[14px] font-bold text-ink tabular-nums">
            {formatIDR(projected)}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-semibold tracking-wide text-muted uppercase">
            Target
          </p>
          <p className="text-[14px] font-bold text-ink tabular-nums">
            {formatIDR(target)}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-semibold tracking-wide text-muted uppercase">
            {remaining > 0 ? 'Sisa ke target' : 'Melebihi target'}
          </p>
          <p className="text-[14px] font-bold text-ink tabular-nums">
            {formatIDR(remaining > 0 ? remaining : projected - target)}
          </p>
        </div>
      </div>
    </div>
  )
}
