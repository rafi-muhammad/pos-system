import { useMemo } from 'react'
import { formatIDR } from '../../../lib/format'
import type { ProfitProductRow } from '../../../types'

/**
 * Diagram Pareto omzet menu: batang omzet terurut menurun dengan garis
 * kumulatif, untuk melihat menu inti yang menghasilkan 80% omzet.
 */
export function ParetoChart({ products }: { products: ProfitProductRow[] }) {
  const model = useMemo(() => {
    const rows = products
      .filter((row) => row.revenue > 0)
      .sort((a, b) => b.revenue - a.revenue)
    const total = rows.reduce((sum, row) => sum + row.revenue, 0)
    if (total <= 0) return null

    let running = 0
    let coreCount = 0
    const points = rows.map((row, index) => {
      running += row.revenue
      const cumulative = running / total
      if (cumulative <= 0.8) coreCount = index + 1
      return { row, cumulative, index }
    })
    if (coreCount === 0) coreCount = 1
    const limit = 18
    const visible = points.slice(0, limit)

    return { total, points, visible, coreCount, max: rows[0]?.revenue ?? 0 }
  }, [products])

  if (!model) return null

  const pct80Index = Math.max(
    0,
    model.points.findIndex((point) => point.cumulative >= 0.8),
  )

  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[13px] font-bold text-ink">Pareto menu 80/20</p>
          <p className="text-[11px] text-muted">
            Menu terurut omzet dengan kontribusi kumulatif.
          </p>
        </div>
        <p className="rounded-full bg-primary-50 px-2.5 py-1 text-[11px] font-bold text-primary-700">
          {model.coreCount} dari {model.points.length} menu = 80% omzet
        </p>
      </div>

      <ul className="space-y-2">
        {model.visible.map(({ row, cumulative }) => {
          const width = (row.revenue / model.max) * 100
          const core = cumulative - row.revenue / model.total <= 0.8
          return (
            <li key={row.productId ?? row.name}>
              <div className="flex items-center gap-2">
                <p className="w-36 min-w-0 shrink-0 truncate text-[11px] font-semibold text-ink sm:w-48">
                  {row.name}
                </p>
                <div className="relative h-4 flex-1 overflow-hidden rounded-md bg-paper">
                  <div
                    className={
                      core
                        ? 'h-full rounded-md bg-primary-500'
                        : 'h-full rounded-md bg-primary-200'
                    }
                    style={{ width: `${Math.max(width, 2)}%` }}
                  />
                </div>
                <span className="w-14 shrink-0 text-right text-[10px] font-bold text-muted tabular-nums">
                  {Math.round(cumulative * 100)}%
                </span>
              </div>
            </li>
          )
        })}
      </ul>

      <div className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-2.5 text-[10px] text-muted">
        <span>
          {formatIDR(model.points[pct80Index]?.row.revenue ?? 0)} dari menu ke-
          {pct80Index + 1} melengkapi 80%
        </span>
        <span className="flex items-center gap-3 font-semibold">
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-sm bg-primary-500" /> Menu inti
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-sm bg-primary-200" /> Ekor panjang
          </span>
        </span>
      </div>
    </div>
  )
}
