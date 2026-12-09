import { useMemo, useState } from 'react'
import { formatCompact, formatIDR, formatNumber } from '../../../lib/format'
import type { AnalyticsDailyRow } from '../../../types'

const W = 720
const H = 250
const PAD = { top: 18, right: 54, bottom: 32, left: 46 }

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
  const raw = value / 4
  const magnitude = 10 ** Math.floor(Math.log10(raw))
  const normalized = raw / magnitude
  const step = [1, 2, 2.5, 3, 4, 5, 6, 8, 10].find(
    (candidate) => candidate >= normalized,
  )
  return (step ?? 10) * magnitude * 4
}

/** Jumlah transaksi per hari (bar) dengan rata-rata basket (garis). */
export function TransactionBasketChart({ daily }: { daily: AnalyticsDailyRow[] }) {
  const [active, setActive] = useState<number | null>(null)

  const model = useMemo(() => {
    const innerW = W - PAD.left - PAD.right
    const innerH = H - PAD.top - PAD.bottom
    const maxOrders = niceMax(Math.max(...daily.map((row) => row.orders), 1))
    const baskets = daily.map((row) =>
      row.orders > 0 ? row.revenue / row.orders : 0,
    )
    const maxBasket = niceMax(Math.max(...baskets, 1))
    const slot = daily.length > 0 ? innerW / daily.length : 0
    const barW = Math.min(28, slot * 0.58)
    const x = (index: number) => PAD.left + slot * index + slot / 2
    const yOrders = (value: number) =>
      PAD.top + innerH * (1 - value / maxOrders)
    const yBasket = (value: number) =>
      PAD.top + innerH * (1 - value / maxBasket)

    const line = daily
      .map(
        (_row, index) =>
          `${index === 0 ? 'M' : 'L'} ${x(index)} ${yBasket(baskets[index] ?? 0)}`,
      )
      .join(' ')

    const labelIndexes = new Set<number>()
    const stride = Math.max(1, Math.ceil(daily.length / 7))
    for (let index = 0; index < daily.length; index += stride) {
      labelIndexes.add(index)
    }
    if (daily.length > 0) labelIndexes.add(daily.length - 1)

    return {
      innerW,
      innerH,
      maxOrders,
      maxBasket,
      baskets,
      slot,
      barW,
      x,
      yOrders,
      yBasket,
      line,
      labelIndexes,
    }
  }, [daily])

  if (daily.length === 0) return null

  const activeRow = active !== null ? daily[active] : null
  const activeBasket = active !== null ? model.baskets[active] : 0

  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[13px] font-bold text-ink">Transaksi & basket</p>
          <p className="text-[11px] text-muted">
            Jumlah transaksi per hari dan rata-rata nilai basket.
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-semibold text-muted">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-primary-500" />
            Transaksi
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded-full bg-sky-500" />
            Basket
          </span>
        </div>
      </div>

      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full"
          role="img"
          aria-label="Grafik jumlah transaksi dan rata-rata basket harian"
          onMouseLeave={() => setActive(null)}
        >
          {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
            const gy = PAD.top + model.innerH * ratio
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
                  {Math.round(model.maxOrders * (1 - ratio))}
                </text>
                <text
                  x={W - PAD.right + 8}
                  y={gy + 3.5}
                  textAnchor="start"
                  className="fill-muted text-[9px] font-semibold"
                >
                  {formatCompact(model.maxBasket * (1 - ratio))}
                </text>
              </g>
            )
          })}

          {daily.map((row, index) => {
            const height = model.innerH * (row.orders / model.maxOrders)
            return (
              <rect
                key={`bar-${row.date}`}
                x={model.x(index) - model.barW / 2}
                y={PAD.top + model.innerH - height}
                width={model.barW}
                height={Math.max(height, 1)}
                rx="3"
                className={
                  active === index ? 'fill-primary-600' : 'fill-primary-400'
                }
              />
            )
          })}

          <path
            d={model.line}
            fill="none"
            stroke="#0ea5e9"
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {daily.map((row, index) => {
            if (!model.labelIndexes.has(index)) return null
            return (
              <text
                key={`label-${row.date}`}
                x={model.x(index)}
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
              x={PAD.left + model.slot * index}
              y={PAD.top}
              width={model.slot}
              height={model.innerH}
              fill="transparent"
              onMouseEnter={() => setActive(index)}
            />
          ))}
        </svg>

        {activeRow && (
          <div
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-xl border border-line bg-surface px-3 py-2 text-[11px] shadow-lg"
            style={{
              left: `${Math.min(Math.max((model.x(active ?? 0) / W) * 100, 14), 86)}%`,
              top: '2%',
            }}
          >
            <p className="mb-1 font-bold text-ink">
              {LONG_DATE.format(dateFromKey(activeRow.date))}
            </p>
            <p className="flex items-center justify-between gap-4 text-muted">
              <span>Transaksi</span>
              <span className="font-semibold text-ink tabular-nums">
                {formatNumber(activeRow.orders)}
              </span>
            </p>
            <p className="flex items-center justify-between gap-4 text-muted">
              <span>Basket</span>
              <span className="font-semibold text-ink tabular-nums">
                {formatIDR(activeBasket)}
              </span>
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
