import { formatIDR, formatNumber } from '../../../lib/format'
import type { PairRow } from '../../../types'

/** Pasangan menu yang paling sering muncul di transaksi yang sama. */
export function MenuPairsList({ pairs }: { pairs: PairRow[] }) {
  if (pairs.length === 0) return null

  const max = Math.max(...pairs.map((pair) => pair.count), 1)

  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <div className="mb-3">
        <p className="text-[13px] font-bold text-ink">Sering dibeli bersama</p>
        <p className="text-[11px] text-muted">
          Sepuluh pasangan menu yang paling sering ada di transaksi yang sama.
        </p>
      </div>

      <ol className="space-y-2.5">
        {pairs.map((pair, index) => (
          <li key={`${pair.a}-${pair.b}`}>
            <div className="flex items-start gap-2">
              <span className="w-4 shrink-0 pt-0.5 text-[11px] font-bold text-muted tabular-nums">
                {index + 1}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                  <p className="min-w-0 text-[11px] font-semibold text-ink">
                    {pair.a} <span className="text-muted">+</span> {pair.b}
                  </p>
                  <p className="shrink-0 text-[10px] text-muted tabular-nums">
                    {formatNumber(pair.count)}x · {formatIDR(pair.revenue)}
                  </p>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-paper">
                  <div
                    className="h-full rounded-full bg-primary-400"
                    style={{ width: `${Math.max((pair.count / max) * 100, 4)}%` }}
                  />
                </div>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
