import {
  ArrowRight,
  ArrowUpRight,
  PackageMinus,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card, CardHeader } from '../components/ui/Card'
import { PageHeader } from '../components/ui/PageHeader'
import { ProductThumb } from '../components/ui/ProductThumb'
import {
  formatDate,
  formatIDR,
  formatLongDate,
  formatNumber,
  formatTime,
} from '../lib/format'
import { paymentLabels } from '../lib/orders'
import { can } from '../lib/permissions'
import { selectCurrentUser, useApp } from '../store/AppStore'
import type { PaymentMethod } from '../types'

const weekdayFormatter = new Intl.DateTimeFormat('id-ID', { weekday: 'short' })

function startOfDay(date: Date): Date {
  const copy = new Date(date)
  copy.setHours(0, 0, 0, 0)
  return copy
}

const methodStyles: Record<PaymentMethod, { bar: string; swatch: string }> = {
  cash: { bar: 'bg-primary-500', swatch: 'bg-primary-500' },
  card: { bar: 'bg-ink', swatch: 'bg-ink' },
  qris: { bar: 'bg-primary-200', swatch: 'bg-primary-200' },
}

export function DashboardPage() {
  const { state } = useApp()
  const navigate = useNavigate()
  const { settings } = state
  const user = selectCurrentUser(state)
  const seesAll = can(user?.role, 'order:viewAll')

  const scopedOrders = useMemo(
    () =>
      seesAll
        ? state.orders
        : state.orders.filter((order) => order.cashierId === user?.id),
    [state.orders, seesAll, user?.id],
  )

  const data = useMemo(() => {
    const paid = scopedOrders.filter((order) => order.status === 'paid')
    const todayStart = startOfDay(new Date())
    const tomorrowStart = new Date(todayStart)
    tomorrowStart.setDate(tomorrowStart.getDate() + 1)
    const yesterdayStart = new Date(todayStart)
    yesterdayStart.setDate(yesterdayStart.getDate() - 1)

    const inRange = (iso: string, from: Date, to: Date) => {
      const time = new Date(iso).getTime()
      return time >= from.getTime() && time < to.getTime()
    }

    const todayOrders = paid.filter((order) =>
      inRange(order.createdAt, todayStart, tomorrowStart),
    )
    const yesterdayOrders = paid.filter((order) =>
      inRange(order.createdAt, yesterdayStart, todayStart),
    )

    const revenue = (orders: typeof paid) =>
      orders.reduce((sum, order) => sum + order.total, 0)

    const todayRevenue = revenue(todayOrders)
    const yesterdayRevenue = revenue(yesterdayOrders)
    const trend =
      yesterdayRevenue > 0
        ? Math.round(
            ((todayRevenue - yesterdayRevenue) / yesterdayRevenue) * 100,
          )
        : null

    const itemsToday = todayOrders.reduce(
      (sum, order) =>
        sum + order.lines.reduce((lineSum, line) => lineSum + line.qty, 0),
      0,
    )

    const days = Array.from({ length: 7 }, (_, index) => {
      const day = new Date(todayStart)
      day.setDate(day.getDate() - (6 - index))
      const end = new Date(day)
      end.setDate(end.getDate() + 1)
      const orders = paid.filter((order) => inRange(order.createdAt, day, end))
      return {
        date: day,
        label: weekdayFormatter.format(day),
        dayNumber: day.getDate(),
        total: revenue(orders),
        count: orders.length,
      }
    })

    const weekStart = days[0].date
    const weekOrders = paid.filter(
      (order) => new Date(order.createdAt).getTime() >= weekStart.getTime(),
    )

    const methodTotals = (['cash', 'card', 'qris'] as PaymentMethod[]).map(
      (method) => {
        const orders = weekOrders.filter((order) => order.method === method)
        return {
          method,
          total: revenue(orders),
          count: orders.length,
        }
      },
    )

    const productMap = new Map<
      string,
      {
        productId: string
        name: string
        emoji: string
        imageId?: string
        qty: number
        revenue: number
      }
    >()

    for (const order of weekOrders) {
      for (const line of order.lines) {
        const current = productMap.get(line.productId) ?? {
          productId: line.productId,
          name: line.name,
          emoji: line.emoji,
          imageId: line.imageId,
          qty: 0,
          revenue: 0,
        }
        current.qty += line.qty
        current.revenue += line.price * line.qty
        productMap.set(line.productId, current)
      }
    }

    const topProducts = [...productMap.values()]
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5)

    const lowStock = state.products
      .filter((product) => product.active && product.stock <= 5)
      .sort((a, b) => a.stock - b.stock)
      .slice(0, 4)

    return {
      todayRevenue,
      todayCount: todayOrders.length,
      avgBasket: todayOrders.length > 0 ? todayRevenue / todayOrders.length : 0,
      itemsToday,
      trend,
      days,
      weekTotal: days.reduce((sum, day) => sum + day.total, 0),
      weekOrders,
      methodTotals,
      topProducts,
      lowStock,
    }
  }, [scopedOrders, state.products])

  const maxDay = Math.max(...data.days.map((day) => day.total), 1)
  const methodTotal =
    data.methodTotals.reduce((sum, item) => sum + item.total, 0) || 1
  const todayKey = startOfDay(new Date()).getTime()

  const sparkPoints = data.days
    .map((day, index) => {
      const x = (index / (data.days.length - 1)) * 280
      const y = 56 - (day.total / maxDay) * 48
      return `${x},${y}`
    })
    .join(' ')
  const sparkArea = `0,64 ${sparkPoints} 280,64`

  return (
    <div className="space-y-4">
      <PageHeader
        title="Ringkasan"
        description={`${formatLongDate()}, ${settings.storeName}`}
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/transaksi')}>
              Lihat transaksi
            </Button>
            <Button onClick={() => navigate('/kasir')}>
              Buka kasir
              <ArrowRight className="size-4" />
            </Button>
          </>
        }
      />

      <section className="grid gap-6 rounded-panel border border-line bg-surface p-5 sm:p-6 lg:grid-cols-[1fr_320px] lg:items-end">
        <div>
          <p className="text-sm text-muted">Penjualan hari ini</p>
          <p className="mt-1 font-display text-5xl leading-none font-semibold tracking-tight text-ink tabular-nums sm:text-6xl">
            {formatIDR(data.todayRevenue)}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            {data.trend !== null ? (
              <span
                className={
                  data.trend >= 0
                    ? 'inline-flex items-center gap-1 text-emerald-700'
                    : 'inline-flex items-center gap-1 text-red-700'
                }
              >
                {data.trend >= 0 ? (
                  <TrendingUp className="size-3.5" />
                ) : (
                  <TrendingDown className="size-3.5" />
                )}
                {data.trend >= 0 ? '+' : ''}
                {data.trend}% dari kemarin
              </span>
            ) : (
              <span className="text-muted">Belum ada data kemarin</span>
            )}
            <span className="text-muted">
              {formatNumber(data.todayCount)} transaksi, rata-rata{' '}
              {formatIDR(data.avgBasket)}
            </span>
            <span className="text-muted">
              {formatNumber(data.itemsToday)} item terjual
            </span>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between text-xs text-muted">
            <span>7 hari terakhir</span>
            <span className="font-display text-base font-semibold text-ink tabular-nums">
              {formatIDR(data.weekTotal)}
            </span>
          </div>
          <svg
            viewBox="0 0 280 64"
            className="mt-2 h-16 w-full"
            role="img"
            aria-label="Grafik penjualan tujuh hari terakhir"
          >
            <polygon points={sparkArea} fill="var(--color-primary-50)" />
            <polyline
              points={sparkPoints}
              fill="none"
              stroke="var(--color-primary-500)"
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </svg>
          <div className="mt-1 flex justify-between text-xs text-muted">
            {data.days.map((day) => (
              <span key={day.date.toISOString()}>{day.label}</span>
            ))}
          </div>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <Card>
          <CardHeader
            title="Penjualan 7 hari"
            description="Omzet harian dari transaksi lunas"
          />
          <div className="px-4 pt-4 pb-4">
            <div className="flex h-40 items-end gap-3">
              {data.days.map((day) => {
                const isToday = day.date.getTime() === todayKey
                return (
                  <div
                    key={day.date.toISOString()}
                    className="group flex h-full flex-1 flex-col items-center justify-end gap-2"
                  >
                    <div className="relative flex w-full flex-1 items-end justify-center">
                      <div
                        className={
                          isToday
                            ? 'w-full max-w-[44px] rounded-t-control bg-primary-500 transition-colors group-hover:bg-primary-600'
                            : 'w-full max-w-[44px] rounded-t-control bg-ink/15 transition-colors group-hover:bg-ink/25'
                        }
                        style={{
                          height: `${Math.max((day.total / maxDay) * 100, 3)}%`,
                        }}
                      />
                      <span className="pointer-events-none absolute bottom-full mb-1 rounded-control border border-line bg-surface px-1.5 py-0.5 text-xs whitespace-nowrap text-ink opacity-0 transition-opacity group-hover:opacity-100">
                        {formatIDR(day.total)}
                      </span>
                    </div>
                    <div className="text-center">
                      <p
                        className={
                          isToday
                            ? 'text-xs font-semibold text-ink'
                            : 'text-xs text-muted'
                        }
                      >
                        {day.label}
                      </p>
                      <p className="font-display text-xs text-muted tabular-nums">
                        {day.dayNumber}
                      </p>
                    </div>
                  </div>
                )
              })}
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-xs text-muted">
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-control bg-primary-500" />
                Hari ini
              </span>
              <span>
                Rata-rata{' '}
                {formatIDR(Math.round(data.weekTotal / 7 / 1000) * 1000)} per
                hari
              </span>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Metode pembayaran"
            description="Kontribusi 7 hari terakhir"
          />
          <div className="p-4">
            <div className="flex h-2 overflow-hidden rounded-control bg-paper">
              {data.methodTotals.map((item) => (
                <div
                  key={item.method}
                  className={methodStyles[item.method].bar}
                  style={{ width: `${(item.total / methodTotal) * 100}%` }}
                />
              ))}
            </div>
            <div className="mt-4 space-y-3">
              {data.methodTotals.map((item) => {
                const percent = Math.round((item.total / methodTotal) * 100)
                return (
                  <div key={item.method}>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="flex items-center gap-2 text-[13px] font-medium text-ink">
                        <span
                          className={`size-2 rounded-control ${methodStyles[item.method].swatch}`}
                        />
                        {paymentLabels[item.method]}
                      </span>
                      <span className="font-display text-base font-semibold text-ink tabular-nums">
                        {formatIDR(item.total)}
                      </span>
                    </div>
                    <p className="mt-0.5 pl-4 text-xs text-muted">
                      {item.count} transaksi, {percent}%
                    </p>
                  </div>
                )
              })}
            </div>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Menu terlaris"
            description="Berdasarkan item terjual 7 hari terakhir"
          />
          {data.topProducts.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted">
              Belum ada penjualan minggu ini.
            </p>
          ) : (
            <ul className="divide-y divide-line px-4">
              {data.topProducts.map((product, index) => (
                <li
                  key={product.productId}
                  className="flex items-center gap-3 py-2.5"
                >
                  <span className="w-4 shrink-0 font-display text-sm text-muted tabular-nums">
                    {index + 1}
                  </span>
                  <ProductThumb
                    imageId={product.imageId}
                    emoji={product.emoji}
                    alt={product.name}
                    className="size-8 shrink-0 rounded-control text-base"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-ink">
                      {product.name}
                    </p>
                    <p className="text-xs text-muted">{product.qty} terjual</p>
                  </div>
                  <span className="shrink-0 font-display text-base font-semibold text-ink tabular-nums">
                    {formatIDR(product.revenue)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Stok menipis"
            description="Produk dengan stok 5 atau kurang"
            action={
              <button
                type="button"
                onClick={() => navigate('/produk')}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary-700 hover:text-primary-800"
              >
                Kelola
                <ArrowUpRight className="size-3.5" />
              </button>
            }
          />
          {data.lowStock.length === 0 ? (
            <div className="flex items-center gap-2.5 px-4 py-8 text-sm text-muted">
              <PackageMinus className="size-4" />
              Semua stok aman.
            </div>
          ) : (
            <ul className="divide-y divide-line px-4">
              {data.lowStock.map((product) => (
                <li key={product.id} className="flex items-center gap-3 py-2.5">
                  <ProductThumb
                    imageId={product.imageId}
                    emoji={product.emoji}
                    alt={product.name}
                    className="size-8 shrink-0 rounded-control text-base"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-ink">
                      {product.name}
                    </p>
                    <p className="font-display text-sm text-muted tabular-nums">
                      {formatIDR(product.price)}
                    </p>
                  </div>
                  <Badge variant={product.stock === 0 ? 'danger' : 'warning'}>
                    {product.stock === 0 ? 'Habis' : `${product.stock} pcs`}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Transaksi terbaru"
          description={
            seesAll
              ? '5 transaksi terakhir dari semua kasir'
              : '5 transaksi terakhir yang Anda proses'
          }
          action={
            <button
              type="button"
              onClick={() => navigate('/transaksi')}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary-700 hover:text-primary-800"
            >
              Lihat semua
              <ArrowUpRight className="size-3.5" />
            </button>
          }
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left">
            <thead className="border-b border-line text-xs font-medium text-muted">
              <tr>
                <th className="px-4 py-2 font-medium">No. transaksi</th>
                <th className="px-3 py-2 font-medium">Waktu</th>
                <th className="px-3 py-2 font-medium">Kasir</th>
                <th className="px-3 py-2 font-medium">Metode</th>
                <th className="px-4 py-2 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {scopedOrders.slice(0, 5).map((order) => (
                <tr
                  key={order.id}
                  className="transition-colors hover:bg-paper/70"
                >
                  <td className="px-4 py-2.5 font-display text-sm font-semibold text-ink">
                    {order.number}
                  </td>
                  <td className="px-3 py-2.5 text-xs text-muted">
                    {formatDate(order.createdAt)}, {formatTime(order.createdAt)}
                  </td>
                  <td className="px-3 py-2.5 text-xs text-muted">
                    {order.cashier}
                  </td>
                  <td className="px-3 py-2.5 text-xs text-ink">
                    {paymentLabels[order.method]}
                  </td>
                  <td className="px-4 py-2.5 text-right font-display text-base font-semibold text-ink tabular-nums">
                    {formatIDR(order.total)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
