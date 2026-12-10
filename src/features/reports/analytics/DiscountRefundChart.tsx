import { useState } from 'react'
import { formatCompact, formatIDR } from '../../../lib/format'
import type { AnalyticsDailyRow } from '../../../types'

const W = 720
const H = 240
const PAD = { top: 16, right: 14, bottom: 32, left: 46 }

const SHORT_DATE = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
})

const LONG_DATE = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})

function dateFromKey(key: string): Date {
  return new Date(`${key}T00:00:00`)
}

function niceMax(value: number): number {
  if (value <= 0) return 1
  const magnitude = 10 ** Math.floor(Math.log10(value))
  return Math.ceil(value / magnitude) * magnitude
}

const DISCOUNT_COLOR = '#f59e0b'
const REFUND_COLOR = '#ef4444'

/** Diskon dan refund harian terhadap omzet. */
export function DiscountRefundChart({ daily }: { daily: AnalyticsDailyRow[] }) {
  const [active, setActive] = useState<number | null>(null)

  if (daily.length === 0) return null

  const innerW = W - PAD.left - PAD.right
  const innerH = H - PAD.top - PAD.bottom
  const max = niceMax(
    Math.max(...daily.map((row) => row.discount + row.refunds), 1),
  )
  const slot = innerW / daily.length
  const barW = Math.min(26, slot * 0.6)
  const x = (index: number) => PAD.left + slot * index + slot / 2

  const labelIndexes = new Set<number>()
  const stride = Math.max(1, Math.ceil(daily.length / 7))
  for (let index = 0; index < daily.length; index += stride) {
    labelIndexes.add(index)
  }
  labelIndexes.add(daily.length - 1)

  const activeRow = active !== null ? daily[active] : null
  const totalDiscount = daily.reduce((sum, row) => sum + row.discount, 0)
  const totalRefund = daily.reduce((sum, row) => sum + row.refunds, 0)
  const totalRevenue = daily.reduce((sum, row) => sum + row.revenue, 0)

  return (
    <div className="flex h-full flex-col rounded-2xl border border-line bg-surface p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[13px] font-bold text-ink">Diskon & refund harian</p>
          <p className="text-[11px] text-muted">
            Nilai diskon dan refund per hari pada rentang ini.
          </p>
        </div>
        <div className="flex items-center gap-3 text-[10px] font-semibold text-muted">
          <span className="flex items-center gap-1.5">
            <span
              className="size-2.5 rounded-sm"
              style={{ backgroundColor: DISCOUNT_COLOR }}
            />
            Diskon {formatCompact(totalDiscount)}
          </span>
          <span className="flex items-center gap-1.5">
            <span
              className="size-2.5 rounded-sm"
              style={{ backgroundColor: REFUND_COLOR }}
            />
            Refund {formatCompact(totalRefund)}
          </span>
          <span className="text-muted/70">
            {totalRevenue > 0
              ? `${Math.round(((totalDiscount + totalRefund) / totalRevenue) * 1000) / 10}% omzet`
              : '0% omzet'}
          </span>
        </div>
      </div>

      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full"
          role="img"
          aria-label="Grafik diskon dan refund per hari"
          onMouseLeave={() => setActive(null)}
        >
          {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
            const gy = PAD.top + innerH * ratio
            return (
              <g key={ratio}>
                <line
                  x1={PAD.left}
                  x2={W - PAD.right}
                  y1={gy}
                  y2={gy}
                  stroke="currentColor"
                  className="text-line"
                  strokeDasharray={ratio === 1 ? undefined : '3 5'}
                />
                <text
                  x={PAD.left - 8}
                  y={gy + 3.5}
                  textAnchor="end"
                  className="fill-muted text-[9px] font-semibold"
                >
                  {formatCompact(max * (1 - ratio))}
                </text>
              </g>
            )
          })}

          {daily.map((row, index) => {
            const discountH = innerH * (row.discount / max)
            const refundH = innerH * (row.refunds / max)
            const bottom = PAD.top + innerH
            return (
              <g key={row.date}>
                <rect
                  x={x(index) - barW / 2}
                  y={bottom - discountH}
                  width={barW}
                  height={Math.max(discountH, row.discount > 0 ? 1 : 0)}
                  rx="2"
                  fill={DISCOUNT_COLOR}
                  fillOpacity={active === index ? 1 : 0.85}
                />
                <rect
                  x={x(index) - barW / 2}
                  y={bottom - discountH - refundH}
                  width={barW}
                  height={Math.max(refundH, row.refunds > 0 ? 1 : 0)}
                  rx="2"
                  fill={REFUND_COLOR}
                  fillOpacity={active === index ? 1 : 0.85}
                />
              </g>
            )
          })}

          {daily.map((row, index) => {
            if (!labelIndexes.has(index)) return null
            return (
              <text
                key={`label-${row.date}`}
                x={x(index)}
                y={H - 10}
                textAnchor={
                  index === 0
                    ? 'start'
                    : index === daily.length - 1
                      ? 'end'
                      : 'middle'
                }
                className="fill-muted text-[9px] font-semibold"
              >
                {SHORT_DATE.format(dateFromKey(row.date))}
              </text>
            )
          })}

          {daily.map((row, index) => (
            <rect
              key={`hit-${row.date}`}
              x={PAD.left + slot * index}
              y={PAD.top}
              width={slot}
              height={innerH}
              fill="transparent"
              onMouseEnter={() => setActive(index)}
            />
          ))}
        </svg>

        {activeRow && (
          <div
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-xl border border-line bg-surface px-3 py-2 text-[11px] shadow-lg"
            style={{
              left: `${Math.min(Math.max((x(active ?? 0) / W) * 100, 14), 86)}%`,
              top: '2%',
            }}
          >
            <p className="mb-1 font-bold text-ink">
              {LONG_DATE.format(dateFromKey(activeRow.date))}
            </p>
            <p className="flex items-center justify-between gap-4 text-muted">
              <span>Diskon</span>
              <span className="font-semibold text-ink tabular-nums">
                {formatIDR(activeRow.discount)}
              </span>
            </p>
            <p className="flex items-center justify-between gap-4 text-muted">
              <span>Refund</span>
              <span className="font-semibold text-ink tabular-nums">
                {formatIDR(activeRow.refunds)}
              </span>
            </p>
            <p className="flex items-center justify-between gap-4 text-muted">
              <span>% omzet</span>
              <span className="font-semibold text-ink tabular-nums">
                {activeRow.revenue > 0
                  ? `${Math.round(((activeRow.discount + activeRow.refunds) / activeRow.revenue) * 1000) / 10}%`
                  : '0%'}
              </span>
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
