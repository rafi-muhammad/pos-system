import { formatIDR, formatNumber } from '../../../lib/format'
import type { RefundReasonRow } from '../../../types'

/** Alasan refund terurut nominal, dengan jumlah kejadian. */
export function RefundReasonsChart({ reasons }: { reasons: RefundReasonRow[] }) {
  if (reasons.length === 0) return null

  const max = Math.max(...reasons.map((reason) => reason.amount), 1)
  const total = reasons.reduce((sum, reason) => sum + reason.amount, 0)

  return (
    <div className="flex h-full flex-col rounded-2xl border border-line bg-surface p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[13px] font-bold text-ink">Alasan refund</p>
          <p className="text-[11px] text-muted">
            Distribusi nominal refund berdasarkan alasan.
          </p>
        </div>
        <p className="rounded-full bg-red-50 px-2.5 py-1 text-[11px] font-bold text-red-600">
          Total {formatIDR(total)}
        </p>
      </div>

      <ul className="space-y-2.5">
        {reasons.map((reason) => {
          const width = (reason.amount / max) * 100
          return (
            <li key={reason.reason}>
              <div className="mb-1 flex items-center justify-between gap-3">
                <p className="min-w-0 flex-1 truncate text-[11px] font-semibold text-ink">
                  {reason.reason}
                </p>
                <span className="shrink-0 text-[10px] font-bold text-muted tabular-nums">
                  {formatNumber(reason.count)}x · {formatIDR(reason.amount)}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-paper">
                <div
                  className="h-full rounded-full bg-red-400"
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
