import { useMemo } from 'react'
import { formatNumber } from '../../../lib/format'
import type { ProfitProductRow } from '../../../types'

const W = 720
const H = 300
const PAD = { top: 18, right: 18, bottom: 40, left: 48 }

function median(values: number[]): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid]
}

/**
 * Scatter volume terjual vs margin kotor per menu. Kuadran membantu
 * memisahkan menu bintang dari menu yang perlu dievaluasi.
 */
export function VolumeMarginScatter({
  products,
  onProductClick,
}: {
  products: ProfitProductRow[]
  onProductClick?: (row: ProfitProductRow) => void
}) {
  const model = useMemo(() => {
    const rows = products.filter((row) => row.qty > 0 && row.revenue > 0)
    if (rows.length === 0) return null

    const maxQty = Math.max(...rows.map((row) => row.qty), 1)
    const maxMargin = Math.max(...rows.map((row) => row.marginPct), 10)
    const innerW = W - PAD.left - PAD.right
    const innerH = H - PAD.top - PAD.bottom
    const x = (qty: number) => PAD.left + (qty / maxQty) * innerW
    const y = (margin: number) => PAD.top + innerH * (1 - margin / maxMargin)
    const midQty = median(rows.map((row) => row.qty))
    const midMargin = median(rows.map((row) => row.marginPct))

    const points = rows.map((row) => ({
      row,
      cx: x(row.qty),
      cy: y(row.marginPct),
      r: Math.min(6 + Math.sqrt(row.revenue / 1000), 16),
    }))

    return {
      rows,
      points,
      x,
      y,
      maxQty,
      maxMargin,
      midQty,
      midMargin,
      innerW,
      innerH,
    }
  }, [products])

  if (!model) return null

  const quadrants = [
    { label: 'Bintang', x: PAD.left + model.innerW * 0.75, y: PAD.top + 14 },
    {
      label: 'Volume tinggi, margin tipis',
      x: PAD.left + model.innerW * 0.75,
      y: PAD.top + model.innerH - 8,
    },
    {
      label: 'Margin tinggi, jarang',
      x: PAD.left + model.innerW * 0.25,
      y: PAD.top + 14,
    },
    {
      label: 'Evaluasi',
      x: PAD.left + model.innerW * 0.25,
      y: PAD.top + model.innerH - 8,
    },
  ]

  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <div className="mb-3">
        <p className="text-[13px] font-bold text-ink">Volume vs margin</p>
        <p className="text-[11px] text-muted">
          Qty terjual (x) dan margin kotor (y). Ukuran titik mengikuti omzet.
          Klik titik untuk detail menu.
        </p>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-label="Sebaran volume terjual dan margin kotor per menu"
      >
        {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
          const margin = model.maxMargin * ratio
          const gy = model.y(margin)
          return (
            <g key={`grid-${ratio}`}>
              <line
                x1={PAD.left}
                x2={W - PAD.right}
                y1={gy}
                y2={gy}
                stroke="currentColor"
                className="text-line"
                strokeDasharray="3 5"
              />
              <text
                x={PAD.left - 8}
                y={gy + 3.5}
                textAnchor="end"
                className="fill-muted text-[10px] font-semibold"
              >
                {Math.round(margin)}%
              </text>
            </g>
          )
        })}

        <line
          x1={model.x(model.midQty)}
          x2={model.x(model.midQty)}
          y1={PAD.top}
          y2={PAD.top + model.innerH}
          stroke="currentColor"
          className="text-ink/25"
          strokeDasharray="4 4"
        />
        <line
          x1={PAD.left}
          x2={W - PAD.right}
          y1={model.y(model.midMargin)}
          y2={model.y(model.midMargin)}
          stroke="currentColor"
          className="text-ink/25"
          strokeDasharray="4 4"
        />

        {quadrants.map((quadrant) => (
          <text
            key={quadrant.label}
            x={quadrant.x}
            y={quadrant.y}
            textAnchor="middle"
            className="fill-muted/70 text-[9px] font-bold tracking-wide uppercase"
          >
            {quadrant.label}
          </text>
        ))}

        {model.points.map(({ row, cx, cy, r }) => (
          <g
            key={row.productId ?? row.name}
            className={onProductClick ? 'cursor-pointer' : undefined}
            onClick={() => onProductClick?.(row)}
          >
            <circle
              cx={cx}
              cy={cy}
              r={r}
              fill="#f97316"
              fillOpacity="0.22"
              stroke="#f97316"
              strokeWidth="1.5"
            >
              <title>
                {`${row.name}\n${formatNumber(row.qty)} terjual · margin ${row.marginPct}%`}
              </title>
            </circle>
            {r > 10 && (
              <text
                x={cx}
                y={cy + 3}
                textAnchor="middle"
                className="pointer-events-none fill-primary-900 text-[8px] font-bold"
              >
                {Math.round(row.marginPct)}
              </text>
            )}
          </g>
        ))}

        <text
          x={PAD.left + model.innerW / 2}
          y={H - 8}
          textAnchor="middle"
          className="fill-muted text-[10px] font-semibold"
        >
          Qty terjual (maks {formatNumber(model.maxQty)})
        </text>
      </svg>
    </div>
  )
}
