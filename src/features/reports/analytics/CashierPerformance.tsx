import { formatIDR, formatNumber } from '../../../lib/format'
import type { CashierRow } from '../../../types'

/** Kontribusi omzet dan jumlah transaksi per kasir. */
export function CashierPerformance({ rows }: { rows: CashierRow[] }) {
  if (rows.length === 0) return null

  const total = rows.reduce((sum, row) => sum + row.revenue, 0)

  return (
    <div className="flex h-full flex-col rounded-2xl border border-line bg-surface p-4">
      <div className="mb-3">
        <p className="text-[13px] font-bold text-ink">Performa kasir</p>
        <p className="text-[11px] text-muted">
          Omzet, transaksi, dan rata-rata basket per kasir.
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] text-left">
          <thead>
            <tr className="text-[10px] font-bold tracking-wide text-muted uppercase">
              <th className="pb-2 font-bold">Kasir</th>
              <th className="pb-2 text-right font-bold">Transaksi</th>
              <th className="pb-2 text-right font-bold">Omzet</th>
              <th className="pb-2 text-right font-bold">Basket</th>
              <th className="pb-2 text-right font-bold">Kontribusi</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const share = total > 0 ? (row.revenue / total) * 100 : 0
              return (
                <tr key={row.cashier} className="border-t border-line">
                  <td className="py-2 pr-3">
                    <p className="text-[11px] font-semibold text-ink">
                      {row.cashier}
                    </p>
                    <div className="mt-1 h-1 w-24 overflow-hidden rounded-full bg-paper">
                      <div
                        className="h-full rounded-full bg-primary-400"
                        style={{ width: `${Math.max(share, 3)}%` }}
                      />
                    </div>
                  </td>
                  <td className="py-2 text-right text-[11px] text-muted tabular-nums">
                    {formatNumber(row.orders)}
                  </td>
                  <td className="py-2 text-right text-[11px] font-semibold text-ink tabular-nums">
                    {formatIDR(row.revenue)}
                  </td>
                  <td className="py-2 text-right text-[11px] text-muted tabular-nums">
                    {formatIDR(row.basket)}
                  </td>
                  <td className="py-2 text-right text-[11px] font-bold text-primary-700 tabular-nums">
                    {Math.round(share * 10) / 10}%
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
