import { ChevronRight } from 'lucide-react'
import { Badge } from '../../components/ui/Badge'
import { Card } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/EmptyState'
import { cn } from '../../lib/cn'
import { formatDate, formatIDR, formatTime } from '../../lib/format'
import { computeShiftTotals, shiftDuration } from '../../lib/shift'
import type { CashMovement, Order, Shift } from '../../types'

export function ShiftTable({
  shifts,
  orders,
  movements,
  onSelect,
}: {
  shifts: Shift[]
  orders: Order[]
  movements: CashMovement[]
  onSelect: (shift: Shift) => void
}) {
  if (shifts.length === 0) {
    return (
      <Card>
        <EmptyState
          title="Belum ada shift"
          description="Riwayat shift akan muncul di sini setelah kasir tutup."
        />
      </Card>
    )
  }

  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[780px] text-left">
          <thead className="border-b border-line text-xs font-medium text-muted ">
            <tr>
              <th className="px-5 py-3">Shift</th>
              <th className="px-4 py-3">Kasir</th>
              <th className="px-4 py-3">Penjualan</th>
              <th className="px-4 py-3">Kas seharusnya</th>
              <th className="px-4 py-3">Dihitung</th>
              <th className="px-4 py-3">Selisih</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-5 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {shifts.map((shift) => {
              const totals =
                shift.totals ?? computeShiftTotals(shift.id, orders, movements)
              const difference = shift.difference ?? 0
              return (
                <tr
                  key={shift.id}
                  onClick={() => onSelect(shift)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      onSelect(shift)
                    }
                  }}
                  tabIndex={0}
                  role="button"
                  className="cursor-pointer transition hover:bg-paper/70 focus:bg-paper focus:outline-none"
                >
                  <td className="px-5 py-3">
                    <p className="text-[13px] font-semibold text-ink">
                      {shift.code}
                    </p>
                    <p className="text-xs text-muted">
                      {formatDate(shift.openedAt)} ,{' '}
                      {formatTime(shift.openedAt)} ,{' '}
                      {shiftDuration(shift.openedAt, shift.closedAt)}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-[13px] text-muted">
                    {shift.cashierName}
                  </td>
                  <td className="px-4 py-3 text-[13px] font-semibold text-ink tabular-nums">
                    {formatIDR(totals.grossSales)}
                  </td>
                  <td className="px-4 py-3 text-[13px] text-muted tabular-nums">
                    {formatIDR(shift.expectedCash ?? 0)}
                  </td>
                  <td className="px-4 py-3 text-[13px] text-muted tabular-nums">
                    {formatIDR(shift.countedCash ?? 0)}
                  </td>
                  <td
                    className={cn(
                      'px-4 py-3 text-[13px] font-semibold tabular-nums',
                      difference === 0
                        ? 'text-muted'
                        : difference > 0
                          ? 'text-ink/70'
                          : 'text-red-600',
                    )}
                  >
                    {difference === 0 ? '-' : formatIDR(difference)}
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={shift.status === 'open' ? 'success' : 'neutral'}
                      dot
                    >
                      {shift.status === 'open' ? 'Berjalan' : 'Tutup'}
                    </Badge>
                  </td>
                  <td className="px-5 py-3 text-right">
                    <ChevronRight className="ml-auto size-4 text-muted/60" />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </Card>
  )
}
