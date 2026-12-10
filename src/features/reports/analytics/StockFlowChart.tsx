import { formatCompact, formatNumber } from '../../../lib/format'
import type { StockFlowRow } from '../../../types'

const SHORT_WEEK = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
})

function weekLabel(weekStart: string): string {
  return SHORT_WEEK.format(new Date(`${weekStart}T00:00:00`))
}

/** Qty stok masuk vs keluar per minggu. */
export function StockFlowChart({ rows }: { rows: StockFlowRow[] }) {
  if (rows.length === 0) return null

  const max = Math.max(
    ...rows.map((row) => Math.max(row.incoming, row.outgoing)),
    1,
  )

  return (
    <div className="flex h-full flex-col rounded-2xl border border-line bg-surface p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[13px] font-bold text-ink">Arus stok mingguan</p>
          <p className="text-[11px] text-muted">
            Qty masuk dan keluar dari pergerakan stok per minggu.
          </p>
        </div>
        <div className="flex items-center gap-3 text-[10px] font-semibold text-muted">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-emerald-500" /> Masuk
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-primary-400" /> Keluar
          </span>
        </div>
      </div>

      <div className="flex h-48 items-end gap-3 overflow-x-auto pb-1">
        {rows.map((row) => (
          <div
            key={row.weekStart}
            className="flex min-w-14 flex-1 flex-col items-center gap-1.5"
          >
            <div className="flex h-36 items-end gap-1.5">
              <div
                className="w-4 rounded-t-md bg-emerald-500"
                style={{ height: `${Math.max((row.incoming / max) * 100, 2)}%` }}
                title={`Masuk ${formatNumber(row.incoming)}`}
              />
              <div
                className="w-4 rounded-t-md bg-primary-400"
                style={{ height: `${Math.max((row.outgoing / max) * 100, 2)}%` }}
                title={`Keluar ${formatNumber(row.outgoing)}`}
              />
            </div>
            <p className="text-[9px] font-semibold text-muted tabular-nums">
              {weekLabel(row.weekStart)}
            </p>
            <p className="text-[9px] text-muted tabular-nums">
              +{formatCompact(row.incoming)} / -{formatCompact(row.outgoing)}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}
