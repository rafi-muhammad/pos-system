import { formatCompact, formatIDR, formatNumber } from '../../../lib/format'
import type { WeekdayRow } from '../../../types'

const LABELS: Record<number, { short: string; long: string }> = {
  1: { short: 'Sen', long: 'Senin' },
  2: { short: 'Sel', long: 'Selasa' },
  3: { short: 'Rab', long: 'Rabu' },
  4: { short: 'Kam', long: 'Kamis' },
  5: { short: 'Jum', long: 'Jumat' },
  6: { short: 'Sab', long: 'Sabtu' },
  0: { short: 'Min', long: 'Minggu' },
}

/** Rata-rata omzet per hari dalam seminggu pada rentang terpilih. */
export function WeekdayChart({ rows }: { rows: WeekdayRow[] }) {
  if (rows.length === 0) return null

  const max = Math.max(...rows.map((row) => row.avg), 1)
  const busiest = rows.reduce(
    (best, row) => (row.avg > best.avg ? row : best),
    rows[0],
  )

  return (
    <div className="flex h-full flex-col rounded-2xl border border-line bg-surface p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[13px] font-bold text-ink">Rata-rata per hari</p>
          <p className="text-[11px] text-muted">
            Omzet rata-rata tiap hari dalam seminggu pada rentang ini.
          </p>
        </div>
        <p className="rounded-full bg-primary-50 px-2.5 py-1 text-[11px] font-bold text-primary-700">
          Tertinggi: {LABELS[busiest.weekday]?.long ?? '-'} ·{' '}
          {formatIDR(busiest.avg)}
        </p>
      </div>

      <div className="flex h-44 items-stretch gap-2">
        {rows.map((row) => {
          const height = (row.avg / max) * 100
          const top = row.weekday === busiest.weekday
          return (
            <div
              key={row.weekday}
              className="flex min-w-0 flex-1 flex-col items-center gap-1"
              title={`${LABELS[row.weekday]?.long}: ${formatIDR(row.avg)} rata-rata · ${formatNumber(row.orders)} transaksi`}
            >
              <span className="text-[9px] font-bold text-muted tabular-nums">
                {formatCompact(row.avg)}
              </span>
              <div className="flex w-full flex-1 items-end">
                <div
                  className={
                    top
                      ? 'w-full rounded-t-md bg-primary-600'
                      : 'w-full rounded-t-md bg-primary-300'
                  }
                  style={{ height: `${Math.max(height, 2)}%` }}
                />
              </div>
              <span className="text-[10px] font-bold text-muted">
                {LABELS[row.weekday]?.short}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
