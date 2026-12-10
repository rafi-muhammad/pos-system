import { formatCompact } from '../../../lib/format'
import type { PaymentDailyRow } from '../../../types'

const SHORT_DATE = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
})

function dateFromKey(key: string): Date {
  return new Date(`${key}T00:00:00`)
}

const METHODS = [
  { key: 'cash', label: 'Tunai', color: '#f97316' },
  { key: 'card', label: 'Kartu', color: '#0ea5e9' },
  { key: 'qris', label: 'QRIS', color: '#10b981' },
  { key: 'other', label: 'Lainnya', color: '#94a3b8' },
] as const

/** Komposisi 100% metode pembayaran per hari. */
export function PaymentMixChart({ rows }: { rows: PaymentDailyRow[] }) {
  if (rows.length === 0) return null

  const totals = METHODS.map((method) => ({
    ...method,
    total: rows.reduce((sum, row) => sum + row[method.key], 0),
  }))
  const grandTotal = totals.reduce((sum, method) => sum + method.total, 0)

  return (
    <div className="flex h-full flex-col rounded-2xl border border-line bg-surface p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[13px] font-bold text-ink">Komposisi metode bayar</p>
          <p className="text-[11px] text-muted">
            Porsi tunai, kartu, dan QRIS per hari.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[10px] font-semibold text-muted">
          {totals.map((method) => (
            <span key={method.key} className="flex items-center gap-1.5">
              <span
                className="size-2.5 rounded-sm"
                style={{ backgroundColor: method.color }}
              />
              {method.label}{' '}
              {grandTotal > 0
                ? `${Math.round((method.total / grandTotal) * 100)}%`
                : '0%'}
            </span>
          ))}
        </div>
      </div>

      <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
        {rows.map((row) => {
          const total = METHODS.reduce((sum, method) => sum + row[method.key], 0)
          return (
            <div key={row.date} className="flex items-center gap-2">
              <span className="w-12 shrink-0 text-[10px] font-semibold text-muted tabular-nums">
                {SHORT_DATE.format(dateFromKey(row.date))}
              </span>
              <div className="flex h-5 flex-1 overflow-hidden rounded-md bg-paper">
                {total > 0 &&
                  METHODS.map((method) => {
                    const value = row[method.key]
                    if (value <= 0) return null
                    return (
                      <div
                        key={method.key}
                        className="h-full"
                        style={{
                          width: `${(value / total) * 100}%`,
                          backgroundColor: method.color,
                        }}
                        title={`${method.label} ${formatCompact(value)} (${Math.round((value / total) * 100)}%)`}
                      />
                    )
                  })}
              </div>
              <span className="w-14 shrink-0 text-right text-[10px] font-semibold text-muted tabular-nums">
                {formatCompact(total)}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
