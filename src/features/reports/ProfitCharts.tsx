import { useMemo, useState } from 'react'
import { cn } from '../../lib/cn'
import { formatCompact, formatIDR } from '../../lib/format'
import { useApp } from '../../store/AppStore'
import type {
  ProfitCategoryRow,
  ProfitDailyRow,
  ProfitProductRow,
} from '../../types'
import { ProductAvatar } from './ProductSpotlight'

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

function marginOf(revenue: number, profit: number): number {
  return revenue > 0 ? Math.round((profit / revenue) * 1000) / 10 : 0
}

/* ------------------------------------------------------------------ */
/* Tren omzet & laba                                                   */
/* ------------------------------------------------------------------ */

const CHART = { width: 720, height: 236, top: 16, right: 14, bottom: 32, left: 46 }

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

export function ProfitTrendChart({ daily }: { daily: ProfitDailyRow[] }) {
  const [active, setActive] = useState<number | null>(null)

  const model = useMemo(() => {
    const innerW = CHART.width - CHART.left - CHART.right
    const innerH = CHART.height - CHART.top - CHART.bottom
    const max = niceMax(
      Math.max(...daily.map((row) => Math.max(row.revenue, row.profit)), 1),
    )
    const stepX = daily.length > 1 ? innerW / (daily.length - 1) : 0
    const x = (index: number) =>
      CHART.left + (daily.length > 1 ? index * stepX : innerW / 2)
    const y = (value: number) =>
      CHART.top + innerH * (1 - Math.max(value, 0) / max)

    const line = (key: 'revenue' | 'profit') =>
      daily
        .map((row, index) => `${index === 0 ? 'M' : 'L'} ${x(index)} ${y(row[key])}`)
        .join(' ')

    const area =
      daily.length > 0
        ? `${line('revenue')} L ${x(daily.length - 1)} ${CHART.top + innerH} L ${x(0)} ${CHART.top + innerH} Z`
        : ''

    const labelIndexes = new Set<number>()
    const maxLabels = 7
    const stride = Math.max(1, Math.ceil(daily.length / maxLabels))
    for (let index = 0; index < daily.length; index += stride) {
      labelIndexes.add(index)
    }
    labelIndexes.add(daily.length - 1)

    const ma7: Array<number | null> = daily.map((_, index) => {
      if (index < 6) return null
      let sum = 0
      for (let offset = index - 6; offset <= index; offset += 1) {
        sum += daily[offset].revenue
      }
      return sum / 7
    })
    const ma7Line = ma7
      .map((value, index) =>
        value === null
          ? null
          : `${index === 6 ? 'M' : 'L'} ${x(index)} ${y(value)}`,
      )
      .filter((segment): segment is string => segment !== null)
      .join(' ')

    return {
      innerW,
      innerH,
      max,
      x,
      y,
      line,
      area,
      labelIndexes,
      stepX,
      ma7,
      ma7Line,
    }
  }, [daily])

  if (daily.length === 0) return null

  const activeRow = active !== null ? daily[active] : null
  const activeX = active !== null ? model.x(active) : 0
  const activeY =
    activeRow !== null
      ? model.y(Math.max(activeRow.revenue, activeRow.profit))
      : 0

  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[13px] font-bold text-ink">Tren omzet & laba</p>
          <p className="text-[11px] text-muted">
            Omzet menu dan laba kotor per hari pada rentang ini.
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-semibold text-muted">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-primary-500" />
            Omzet
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-emerald-500" />
            Laba kotor
          </span>
          {daily.length >= 7 && (
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded-full bg-violet-500" />
              MA7
            </span>
          )}
        </div>
      </div>

      <div className="relative">
        <svg
          viewBox={`0 0 ${CHART.width} ${CHART.height}`}
          className="w-full"
          role="img"
          aria-label="Grafik tren omzet dan laba kotor harian"
          onMouseLeave={() => setActive(null)}
        >
          <defs>
            <linearGradient id="profit-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f97316" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#f97316" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {[0, 1, 2, 3, 4].map((tick) => {
            const value = (model.max / 4) * (4 - tick)
            const y = CHART.top + (model.innerH / 4) * tick
            return (
              <g key={tick}>
                <line
                  x1={CHART.left}
                  x2={CHART.width - CHART.right}
                  y1={y}
                  y2={y}
                  stroke="currentColor"
                  className="text-line"
                  strokeDasharray={tick === 4 ? undefined : '3 5'}
                />
                <text
                  x={CHART.left - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-muted text-[10px] font-semibold"
                >
                  {formatCompact(value)}
                </text>
              </g>
            )
          })}

          <path d={model.area} fill="url(#profit-area)" />
          <path
            d={model.line('revenue')}
            fill="none"
            stroke="#f97316"
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <path
            d={model.line('profit')}
            fill="none"
            stroke="#10b981"
            strokeWidth="2"
            strokeDasharray="5 4"
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {model.ma7Line && (
            <path
              d={model.ma7Line}
              fill="none"
              stroke="#8b5cf6"
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}

          {daily.length <= 14 &&
            daily.map((row, index) => (
              <g key={`dot-${row.date}`}>
                <circle
                  cx={model.x(index)}
                  cy={model.y(row.revenue)}
                  r="2.5"
                  fill="#f97316"
                />
                <circle
                  cx={model.x(index)}
                  cy={model.y(row.profit)}
                  r="2.5"
                  fill="#10b981"
                />
              </g>
            ))}

          {daily.map((row, index) => {
            if (model.labelIndexes.has(index)) {
              return (
                <text
                  key={`label-${row.date}`}
                  x={model.x(index)}
                  y={CHART.height - 10}
                  textAnchor={
                    index === 0
                      ? 'start'
                      : index === daily.length - 1
                        ? 'end'
                        : 'middle'
                  }
                  className="fill-muted text-[10px] font-semibold"
                >
                  {SHORT_DATE.format(dateFromKey(row.date))}
                </text>
              )
            }
            return null
          })}

          {activeRow && active !== null && (
            <>
              <line
                x1={activeX}
                x2={activeX}
                y1={CHART.top}
                y2={CHART.top + model.innerH}
                stroke="currentColor"
                className="text-ink/20"
                strokeDasharray="3 3"
              />
              <circle
                cx={activeX}
                cy={model.y(activeRow.revenue)}
                r="3.5"
                fill="#f97316"
                stroke="white"
                strokeWidth="2"
              />
              <circle
                cx={activeX}
                cy={model.y(activeRow.profit)}
                r="3.5"
                fill="#10b981"
                stroke="white"
                strokeWidth="2"
              />
            </>
          )}

          {daily.map((row, index) => (
            <rect
              key={`hit-${row.date}`}
              x={
                index === 0
                  ? CHART.left
                  : model.x(index) - model.stepX / 2
              }
              y={CHART.top}
              width={
                daily.length === 1
                  ? model.innerW
                  : index === 0 || index === daily.length - 1
                    ? model.stepX / 2
                    : model.stepX
              }
              height={model.innerH}
              fill="transparent"
              onMouseEnter={() => setActive(index)}
            />
          ))}
        </svg>

        {activeRow && active !== null && (
          <div
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-xl border border-line bg-surface px-3 py-2 text-[11px] shadow-lg"
            style={{
              left: `${Math.min(Math.max((activeX / CHART.width) * 100, 12), 88)}%`,
              top: `${Math.max((activeY / CHART.height) * 100, 2)}%`,
            }}
          >
            <p className="mb-1 font-bold text-ink">
              {LONG_DATE.format(dateFromKey(activeRow.date))}
            </p>
            <p className="flex items-center justify-between gap-4 text-muted">
              <span>Omzet</span>
              <span className="font-semibold text-ink tabular-nums">
                {formatIDR(activeRow.revenue)}
              </span>
            </p>
            <p className="flex items-center justify-between gap-4 text-muted">
              <span>Laba kotor</span>
              <span className="font-semibold text-emerald-600 tabular-nums">
                {formatIDR(activeRow.profit)}
              </span>
            </p>
            <p className="flex items-center justify-between gap-4 text-muted">
              <span>Margin</span>
              <span className="font-semibold text-ink tabular-nums">
                {marginOf(activeRow.revenue, activeRow.profit)}%
              </span>
            </p>
            {model.ma7[active] !== null && model.ma7[active] !== undefined && (
              <p className="flex items-center justify-between gap-4 text-muted">
                <span>MA7 omzet</span>
                <span className="font-semibold text-violet-600 tabular-nums">
                  {formatIDR(model.ma7[active] as number)}
                </span>
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Komposisi omzet per kategori                                        */
/* ------------------------------------------------------------------ */

const DONUT_COLORS = [
  '#f97316',
  '#10b981',
  '#0ea5e9',
  '#8b5cf6',
  '#f59e0b',
  '#94a3b8',
]

export function ProfitCategoryDonut({
  categories,
}: {
  categories: ProfitCategoryRow[]
}) {
  const rows = useMemo(() => {
    const sorted = categories
      .filter((row) => row.revenue > 0)
      .sort((a, b) => b.revenue - a.revenue)
    const head = sorted.slice(0, 5)
    const rest = sorted.slice(5)
    const restRevenue = rest.reduce((sum, row) => sum + row.revenue, 0)
    const list = restRevenue > 0
      ? [
          ...head,
          {
            categoryId: '__rest__',
            categoryName: 'Kategori lain',
            qty: rest.reduce((sum, row) => sum + row.qty, 0),
            revenue: restRevenue,
            cogs: rest.reduce((sum, row) => sum + row.cogs, 0),
            profit: rest.reduce((sum, row) => sum + row.profit, 0),
            marginPct: marginOf(
              restRevenue,
              rest.reduce((sum, row) => sum + row.profit, 0),
            ),
          },
        ]
      : head

    const total = list.reduce((sum, row) => sum + row.revenue, 0)
    const segments = list.reduce<
      Array<
        (typeof list)[number] & {
          share: number
          color: string
          from: number
          to: number
        }
      >
    >((acc, row, index) => {
      const share = total > 0 ? row.revenue / total : 0
      const from = index === 0 ? 0 : acc[index - 1].to
      acc.push({
        ...row,
        share,
        color: DONUT_COLORS[index % DONUT_COLORS.length],
        from,
        to: from + share * 100,
      })
      return acc
    }, [])
    return { segments, total }
  }, [categories])

  if (rows.segments.length === 0) return null

  const gradient = rows.segments
    .map((segment) => `${segment.color} ${segment.from}% ${segment.to}%`)
    .join(', ')

  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <div className="mb-4">
        <p className="text-[13px] font-bold text-ink">Komposisi omzet</p>
        <p className="text-[11px] text-muted">
          Kontribusi tiap kategori terhadap omzet menu.
        </p>
      </div>

      <div className="flex flex-col items-center gap-5 sm:flex-row">
        <div
          className="relative grid size-36 shrink-0 place-items-center rounded-full"
          style={{ background: `conic-gradient(${gradient})` }}
          role="img"
          aria-label="Diagram donat komposisi omzet per kategori"
        >
          <div className="grid size-24 place-items-center rounded-full bg-surface text-center shadow-inner">
            <div>
              <p className="text-[10px] font-semibold text-muted">Omzet</p>
              <p className="text-[13px] font-bold text-ink tabular-nums">
                {formatCompact(rows.total)}
              </p>
            </div>
          </div>
        </div>

        <ul className="w-full min-w-0 flex-1 space-y-2">
          {rows.segments.map((segment) => (
            <li key={segment.categoryId ?? segment.categoryName}>
              <div className="flex items-center gap-2">
                <span
                  className="size-2.5 shrink-0 rounded-sm"
                  style={{ backgroundColor: segment.color }}
                />
                <p className="min-w-0 flex-1 truncate text-[12px] font-semibold text-ink">
                  {segment.categoryName}
                </p>
                <span className="text-[11px] font-bold text-muted tabular-nums">
                  {Math.round(segment.share * 100)}%
                </span>
              </div>
              <p className="ml-4.5 text-[11px] text-muted tabular-nums">
                {formatIDR(segment.revenue)} · margin {segment.marginPct}%
              </p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Produk dengan laba terbesar                                         */
/* ------------------------------------------------------------------ */

export function ProfitProductBars({
  products,
  onProductClick,
}: {
  products: ProfitProductRow[]
  onProductClick?: (row: ProfitProductRow) => void
}) {
  const { state } = useApp()
  const rows = useMemo(
    () =>
      [...products]
        .filter((row) => row.revenue > 0 || row.profit !== 0)
        .sort((a, b) => b.profit - a.profit)
        .slice(0, 6),
    [products],
  )

  if (rows.length === 0) return null

  const max = Math.max(...rows.map((row) => Math.abs(row.profit)), 1)

  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <div className="mb-4">
        <p className="text-[13px] font-bold text-ink">Laba terbesar</p>
        <p className="text-[11px] text-muted">
          Enam menu dengan kontribusi laba kotor tertinggi.
        </p>
      </div>

      <ul className="space-y-3">
        {rows.map((row, index) => {
          const width = (Math.abs(row.profit) / max) * 100
          const product = row.productId
            ? state.products.find((item) => item.id === row.productId)
            : undefined
          const photo = row.productId ? (
            <ProductAvatar
              imageId={product?.imageId}
              alt={row.name}
              className="size-11 rounded-xl ring-1 ring-line"
            />
          ) : null
          return (
            <li key={`${row.productId ?? row.name}-${index}`}>
              <div className="flex items-center gap-2.5">
                <span className="w-4 shrink-0 text-[11px] font-bold text-muted tabular-nums">
                  {index + 1}
                </span>

                {row.productId && onProductClick ? (
                  <button
                    type="button"
                    onClick={() => onProductClick(row)}
                    className="shrink-0 overflow-hidden rounded-xl transition hover:opacity-80"
                    aria-label={`Lihat detail ${row.name}`}
                  >
                    {photo}
                  </button>
                ) : (
                  photo
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    {row.productId && onProductClick ? (
                      <button
                        type="button"
                        onClick={() => onProductClick(row)}
                        className="min-w-0 flex-1 truncate text-left text-[12px] font-semibold text-ink transition hover:opacity-80"
                      >
                        {row.name}
                      </button>
                    ) : (
                      <p className="min-w-0 flex-1 truncate text-[12px] font-semibold text-ink">
                        {row.name}
                      </p>
                    )}
                    <span
                      className={cn(
                        'shrink-0 text-[12px] font-bold tabular-nums',
                        row.profit >= 0 ? 'text-emerald-600' : 'text-red-500',
                      )}
                    >
                      {formatIDR(row.profit)}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-paper">
                      <div
                        className={cn(
                          'h-full rounded-full',
                          row.profit >= 0 ? 'bg-emerald-400' : 'bg-red-400',
                        )}
                        style={{ width: `${Math.max(width, 4)}%` }}
                      />
                    </div>
                    <span className="w-12 shrink-0 text-right text-[10px] font-semibold text-muted tabular-nums">
                      {row.marginPct}%
                    </span>
                  </div>
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
