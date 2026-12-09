import { useMemo } from 'react'
import { formatCompact, formatIDR } from '../../../lib/format'
import type { AnalyticsSummary } from '../../../types'

interface Step {
  label: string
  value: number
  kind: 'total' | 'down' | 'up'
}

function niceMax(value: number): number {
  if (value <= 0) return 1
  const magnitude = 10 ** Math.floor(Math.log10(value))
  return Math.ceil(value / magnitude) * magnitude
}

/** Waterfall dari omzet kotor sampai laba kotor. */
export function RevenueWaterfall({ summary }: { summary: AnalyticsSummary }) {
  const model = useMemo(() => {
    const steps: Step[] = [
      { label: 'Omzet kotor', value: summary.subtotal, kind: 'total' },
      { label: 'Diskon', value: -summary.discount, kind: 'down' },
      { label: 'Omzet bersih', value: summary.revenue, kind: 'total' },
      { label: 'HPP', value: -summary.cogs, kind: 'down' },
      { label: 'Laba kotor', value: summary.profit, kind: 'total' },
    ]

    let running = 0
    const bars = steps.map((step) => {
      if (step.kind === 'total') {
        const from = 0
        const to = step.value
        running = step.value
        return { ...step, from, to }
      }
      const from = running
      const to = running + step.value
      running = to
      return { ...step, from, to }
    })

    const max = niceMax(
      Math.max(
        ...bars.map((bar) => Math.max(bar.from, bar.to)),
        1,
      ),
    )
    return { bars, max }
  }, [summary])

  const width = 720
  const height = 250
  const pad = { top: 18, right: 12, bottom: 34, left: 48 }
  const innerW = width - pad.left - pad.right
  const innerH = height - pad.top - pad.bottom
  const slot = innerW / model.bars.length
  const barW = Math.min(74, slot * 0.6)
  const y = (value: number) => pad.top + innerH * (1 - value / model.max)

  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <div className="mb-3">
        <p className="text-[13px] font-bold text-ink">Omzet ke laba kotor</p>
        <p className="text-[11px] text-muted">
          Waterfall dari omzet kotor, dikurangi diskon dan HPP.
        </p>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full"
        role="img"
        aria-label="Waterfall omzet kotor ke laba kotor"
      >
        {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
          const value = model.max * ratio
          const gy = y(value)
          return (
            <g key={ratio}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={gy}
                y2={gy}
                stroke="currentColor"
                className="text-line"
                strokeDasharray={ratio === 0 ? undefined : '3 5'}
              />
              <text
                x={pad.left - 8}
                y={gy + 3.5}
                textAnchor="end"
                className="fill-muted text-[10px] font-semibold"
              >
                {formatCompact(value)}
              </text>
            </g>
          )
        })}

        {model.bars.map((bar, index) => {
          const cx = pad.left + slot * index + slot / 2
          const top = y(Math.max(bar.from, bar.to))
          const bottom = y(Math.min(bar.from, bar.to))
          const barHeight = Math.max(bottom - top, 2)
          const color =
            bar.kind === 'total'
              ? bar.value >= 0
                ? '#f97316'
                : '#ef4444'
              : bar.value < 0
                ? '#ef4444'
                : '#10b981'
          return (
            <g key={bar.label}>
              {index > 0 && (
                <line
                  x1={pad.left + slot * (index - 1) + slot / 2 + barW / 2}
                  x2={cx - barW / 2}
                  y1={y(bar.kind === 'total' ? bar.to : model.bars[index - 1].to)}
                  y2={y(bar.kind === 'total' ? bar.to : model.bars[index - 1].to)}
                  stroke="currentColor"
                  className="text-muted/40"
                  strokeDasharray="3 3"
                />
              )}
              <rect
                x={cx - barW / 2}
                y={top}
                width={barW}
                height={barHeight}
                rx="6"
                fill={color}
                fillOpacity={bar.kind === 'total' ? 1 : 0.85}
              >
                <title>{`${bar.label}: ${formatIDR(bar.value)}`}</title>
              </rect>
              <text
                x={cx}
                y={top - 6}
                textAnchor="middle"
                className="fill-ink text-[10px] font-bold tabular-nums"
              >
                {bar.kind === 'total'
                  ? formatCompact(bar.value)
                  : `-${formatCompact(Math.abs(bar.value))}`}
              </text>
              <text
                x={cx}
                y={height - 8}
                textAnchor="middle"
                className="fill-muted text-[10px] font-semibold"
              >
                {bar.label}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}
