import { useMemo } from 'react'
import type { HourlyCell } from '../../../types'

const DAYS: Array<{ value: number; label: string; long: string }> = [
  { value: 1, label: 'Sen', long: 'Senin' },
  { value: 2, label: 'Sel', long: 'Selasa' },
  { value: 3, label: 'Rab', long: 'Rabu' },
  { value: 4, label: 'Kam', long: 'Kamis' },
  { value: 5, label: 'Jum', long: 'Jumat' },
  { value: 6, label: 'Sab', long: 'Sabtu' },
  { value: 0, label: 'Min', long: 'Minggu' },
]

/** Heatmap jam x hari untuk melihat waktu paling ramai. */
export function BusyHourHeatmap({
  cells,
  maxOrders,
}: {
  cells: HourlyCell[]
  maxOrders: number
}) {
  const byKey = useMemo(() => {
    const map = new Map<string, HourlyCell>()
    for (const cell of cells) map.set(`${cell.weekday}-${cell.hour}`, cell)
    return map
  }, [cells])

  const peak = useMemo(() => {
    let best: HourlyCell | null = null
    for (const cell of cells) {
      if (!best || cell.orders > best.orders) best = cell
    }
    return best
  }, [cells])

  const hours = Array.from({ length: 24 }, (_, hour) => hour)
  const peakDay = peak
    ? DAYS.find((day) => day.value === peak.weekday)
    : undefined

  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[13px] font-bold text-ink">Jam sibuk</p>
          <p className="text-[11px] text-muted">
            Jumlah transaksi per jam dan hari pada rentang ini.
          </p>
        </div>
        {peak && (
          <p className="rounded-full bg-primary-50 px-2.5 py-1 text-[11px] font-bold text-primary-700">
            Puncak: {peakDay?.long} {String(peak.hour).padStart(2, '0')}.00 ·{' '}
            {peak.orders} transaksi
          </p>
        )}
      </div>

      <div className="overflow-x-auto">
        <div className="min-w-[560px]">
          <div className="mb-1 grid grid-cols-[36px_repeat(24,minmax(0,1fr))] gap-1">
            <span />
            {hours.map((hour) => (
              <span
                key={hour}
                className="text-center text-[9px] font-semibold text-muted tabular-nums"
              >
                {hour % 3 === 0 ? String(hour).padStart(2, '0') : ''}
              </span>
            ))}
          </div>

          {DAYS.map((day) => (
            <div
              key={day.value}
              className="mb-1 grid grid-cols-[36px_repeat(24,minmax(0,1fr))] items-center gap-1"
            >
              <span className="text-[10px] font-bold text-muted">
                {day.label}
              </span>
              {hours.map((hour) => {
                const cell = byKey.get(`${day.value}-${hour}`)
                const value = cell?.orders ?? 0
                const ratio = maxOrders > 0 ? value / maxOrders : 0
                return (
                  <span
                    key={hour}
                    title={
                      cell
                        ? `${day.long} ${String(hour).padStart(2, '0')}.00 · ${cell.orders} transaksi`
                        : `${day.long} ${String(hour).padStart(2, '0')}.00 · tidak ada transaksi`
                    }
                    className="h-3.5 rounded-[4px]"
                    style={{
                      backgroundColor:
                        value > 0
                          ? `rgba(249, 115, 22, ${0.12 + ratio * 0.88})`
                          : undefined,
                    }}
                    data-empty={value > 0 ? undefined : true}
                  >
                    {value === 0 && (
                      <span className="block size-full rounded-[4px] bg-paper" />
                    )}
                  </span>
                )
              })}
            </div>
          ))}

          <div className="mt-2 flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold text-muted">
              <span>Sepi</span>
              {[0.15, 0.35, 0.55, 0.75, 1].map((ratio) => (
                <span
                  key={ratio}
                  className="size-2.5 rounded-sm"
                  style={{
                    backgroundColor: `rgba(249, 115, 22, ${0.12 + ratio * 0.88})`,
                  }}
                />
              ))}
              <span>Ramai</span>
            </div>
            <p className="text-[10px] text-muted">
              {cells.length} slot aktif ·{' '}
              {cells.reduce((sum, cell) => sum + cell.orders, 0)} transaksi
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
