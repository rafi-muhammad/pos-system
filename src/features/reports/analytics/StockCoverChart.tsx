import { cn } from '../../../lib/cn'
import { formatNumber } from '../../../lib/format'
import type { StockCoverRow } from '../../../types'

function toneOf(daysCover: number): { bar: string; text: string } {
  if (daysCover < 3) return { bar: 'bg-red-500', text: 'text-red-600' }
  if (daysCover < 7) return { bar: 'bg-amber-500', text: 'text-amber-600' }
  return { bar: 'bg-emerald-500', text: 'text-emerald-600' }
}

/** Perkiraan hari sampai stok habis berdasarkan rata-rata penjualan. */
export function StockCoverChart({ rows }: { rows: StockCoverRow[] }) {
  if (rows.length === 0) return null

  const capped = rows.map((row) => Math.min(row.daysCover, 30))
  const max = Math.max(...capped, 30)

  return (
    <div className="flex h-full flex-col rounded-2xl border border-line bg-surface p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[13px] font-bold text-ink">Days of cover stok</p>
          <p className="text-[11px] text-muted">
            Perkiraan hari sampai stok habis dari rata-rata jual harian.
          </p>
        </div>
        <div className="flex items-center gap-3 text-[10px] font-semibold text-muted">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-red-500" /> &lt; 3 hari
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-amber-500" /> &lt; 7 hari
          </span>
        </div>
      </div>

      <ul className="space-y-2.5">
        {rows.map((row) => {
          const cappedDays = Math.min(row.daysCover, 30)
          const width = (cappedDays / max) * 100
          const tone = toneOf(row.daysCover)
          return (
            <li key={row.productId}>
              <div className="mb-1 flex items-center justify-between gap-3">
                <p className="min-w-0 flex-1 truncate text-[11px] font-semibold text-ink">
                  {row.name}
                </p>
                <span className="shrink-0 text-[10px] text-muted tabular-nums">
                  stok {formatNumber(row.stock)} · jual {row.avgDaily}/hari
                </span>
                <span
                  className={cn(
                    'w-16 shrink-0 text-right text-[10px] font-bold tabular-nums',
                    tone.text,
                  )}
                >
                  {row.daysCover >= 999 ? '999+' : `${row.daysCover} hari`}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-paper">
                <div
                  className={cn('h-full rounded-full', tone.bar)}
                  style={{ width: `${Math.max(width, 3)}%` }}
                />
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
