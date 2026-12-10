import { cn } from '../../../lib/cn'
import { formatIDR } from '../../../lib/format'
import type { ShiftCashRow } from '../../../types'

function signed(value: number): string {
  const formatted = formatIDR(Math.abs(value))
  if (value > 0) return `+${formatted}`
  if (value < 0) return `-${formatted}`
  return formatted
}

/** Bar divergen selisih kas tiap shift yang sudah ditutup. */
export function ShiftVarianceChart({ shifts }: { shifts: ShiftCashRow[] }) {
  if (shifts.length === 0) return null

  const max = Math.max(...shifts.map((shift) => Math.abs(shift.difference)), 1)
  const rows = [...shifts].sort((a, b) =>
    b.businessDate.localeCompare(a.businessDate),
  )

  return (
    <div className="flex h-full flex-col rounded-2xl border border-line bg-surface p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[13px] font-bold text-ink">Selisih kas per shift</p>
          <p className="text-[11px] text-muted">
            Kas dihitung dikurangi kas seharusnya pada shift yang sudah tutup.
          </p>
        </div>
        <div className="flex items-center gap-3 text-[10px] font-semibold text-muted">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-emerald-500" /> Lebih
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-red-500" /> Kurang
          </span>
        </div>
      </div>

      <ul className="max-h-72 space-y-2 overflow-y-auto pr-1">
        {rows.map((shift) => {
          const ratio = (Math.abs(shift.difference) / max) * 50
          const positive = shift.difference >= 0
          return (
            <li key={shift.code} className="flex items-center gap-2">
              <div className="w-28 shrink-0">
                <p className="truncate text-[11px] font-semibold text-ink">
                  {shift.cashierName || 'Kasir'}
                </p>
                <p className="text-[9px] text-muted tabular-nums">
                  {shift.businessDate}
                </p>
              </div>
              <div className="relative flex h-4 flex-1 items-center">
                <div className="absolute inset-y-0 left-1/2 w-px bg-line" />
                <div
                  className={cn(
                    'absolute h-3 rounded-sm',
                    positive ? 'bg-emerald-500' : 'bg-red-500',
                  )}
                  style={
                    positive
                      ? { left: '50%', width: `${Math.max(ratio, 1)}%` }
                      : { right: '50%', width: `${Math.max(ratio, 1)}%` }
                  }
                  title={`${signed(shift.difference)} · ${shift.code}`}
                />
              </div>
              <span
                className={cn(
                  'w-20 shrink-0 text-right text-[10px] font-bold tabular-nums',
                  shift.difference === 0
                    ? 'text-muted'
                    : positive
                      ? 'text-emerald-600'
                      : 'text-red-500',
                )}
              >
                {signed(shift.difference)}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
