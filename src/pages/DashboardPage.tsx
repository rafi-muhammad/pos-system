import {
  ArrowRight,
  ArrowUpRight,
  Banknote,
  CreditCard,
  PackageMinus,
  QrCode,
  ReceiptText,
  ShoppingBag,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card, CardHeader } from '../components/ui/Card'
import { PageHeader } from '../components/ui/PageHeader'
import { ProductThumb } from '../components/ui/ProductThumb'
import {
  formatCompact,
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

const methodStyles: Record<
  PaymentMethod,
  { icon: typeof Banknote; bar: string; chip: string }
> = {
  cash: {
    icon: Banknote,
    bar: 'bg-emerald-400',
    chip: 'bg-emerald-50 text-emerald-600',
  },
  card: {
    icon: CreditCard,
    bar: 'bg-sky-400',
    chip: 'bg-sky-50 text-sky-600',
  },
  qris: {
    icon: QrCode,
    bar: 'bg-violet-400',
    chip: 'bg-violet-50 text-violet-600',
  },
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
        ? Math.round(((todayRevenue - yesterdayRevenue) / yesterdayRevenue) * 100)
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
      const orders = paid.filter((order) =>
        inRange(order.createdAt, day, end),
      )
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
      avgBasket:
        todayOrders.length > 0 ? todayRevenue / todayOrders.length : 0,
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

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={seesAll ? 'Ringkasan' : 'Ringkasan · shift saya'}
        title={`Selamat datang, ${user?.name ?? 'Kasir'} 👋`}
        description={
          seesAll
            ? `${formatLongDate()} · ${settings.storeName} sedang buka.`
            : `${formatLongDate()} · ringkasan transaksi yang Anda proses di ${settings.storeName}.`
        }
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/transaksi')}>
              Lihat Transaksi
            </Button>
            <Button onClick={() => navigate('/kasir')}>
              Buka Kasir
              <ArrowRight className="size-4" />
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-start justify-between gap-2">
            <span className="grid size-10 place-items-center rounded-xl bg-primary-50 text-primary-600">
              <Wallet className="size-5" />
            </span>
            {data.trend !== null && (
              <span
                className={
                  data.trend >= 0
                    ? 'inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-600'
                    : 'inline-flex items-center gap-0.5 rounded-full bg-red-50 px-2 py-1 text-[10px] font-bold text-red-600'
                }
              >
                {data.trend >= 0 ? (
                  <TrendingUp className="size-3" />
                ) : (
                  <TrendingDown className="size-3" />
                )}
                {Math.abs(data.trend)}%
              </span>
            )}
          </div>
          <p className="mt-3 text-[11px] font-semibold text-slate-400">
            Penjualan hari ini
          </p>
          <p className="mt-0.5 truncate text-[22px] font-extrabold tracking-tight text-slate-900 tabular-nums">
            {formatIDR(data.todayRevenue)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {data.trend === null
              ? 'Belum ada data kemarin'
              : 'Dibanding kemarin'}
          </p>
        </Card>

        <Card className="p-4">
          <span className="grid size-10 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
            <ReceiptText className="size-5" />
          </span>
          <p className="mt-3 text-[11px] font-semibold text-slate-400">
            Transaksi hari ini
          </p>
          <p className="mt-0.5 text-[22px] font-extrabold tracking-tight text-slate-900 tabular-nums">
            {formatNumber(data.todayCount)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {data.weekOrders.length} transaksi dalam 7 hari
          </p>
        </Card>

        <Card className="p-4">
          <span className="grid size-10 place-items-center rounded-xl bg-sky-50 text-sky-600">
            <TrendingUp className="size-5" />
          </span>
          <p className="mt-3 text-[11px] font-semibold text-slate-400">
            Rata-rata basket
          </p>
          <p className="mt-0.5 truncate text-[22px] font-extrabold tracking-tight text-slate-900 tabular-nums">
            {formatIDR(data.avgBasket)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">Per transaksi</p>
        </Card>

        <Card className="p-4">
          <span className="grid size-10 place-items-center rounded-xl bg-violet-50 text-violet-600">
            <ShoppingBag className="size-5" />
          </span>
          <p className="mt-3 text-[11px] font-semibold text-slate-400">
            Item terjual
          </p>
          <p className="mt-0.5 text-[22px] font-extrabold tracking-tight text-slate-900 tabular-nums">
            {formatNumber(data.itemsToday)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Total item hari ini
          </p>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Penjualan 7 hari terakhir"
            description="Omzet harian dari transaksi lunas"
            action={
              <div className="text-right">
                <p className="text-[10px] font-semibold tracking-wide text-slate-400 uppercase">
                  Total
                </p>
                <p className="text-sm font-extrabold text-slate-900 tabular-nums">
                  {formatIDR(data.weekTotal)}
                </p>
              </div>
            }
          />
          <div className="px-5 pt-4 pb-5">
            <div className="flex h-48 items-end gap-2 sm:gap-4">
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
                            ? 'relative w-full max-w-[52px] rounded-t-lg bg-gradient-to-t from-primary-500 to-primary-400 transition-all group-hover:from-primary-600'
                            : 'relative w-full max-w-[52px] rounded-t-lg bg-primary-100 transition-all group-hover:bg-primary-200'
                        }
                        style={{
                          height: `${Math.max((day.total / maxDay) * 100, 3)}%`,
                        }}
                      >
                        <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1.5 -translate-x-1/2 rounded-md bg-slate-900 px-2 py-1 text-[10px] font-bold whitespace-nowrap text-white opacity-0 transition group-hover:opacity-100">
                          {formatIDR(day.total)}
                        </span>
                      </div>
                    </div>
                    <div className="text-center">
                      <p
                        className={
                          isToday
                            ? 'text-[10px] font-bold text-primary-600'
                            : 'text-[10px] font-semibold text-slate-400'
                        }
                      >
                        {day.label}
                      </p>
                      <p className="text-[10px] text-slate-300 tabular-nums">
                        {day.dayNumber}
                      </p>
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-slate-100 pt-3 text-[11px] text-slate-400">
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-primary-500" />
                Hari ini
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-primary-100" />
                Hari sebelumnya
              </span>
              <span className="ml-auto">
                Rata-rata{' '}
                {formatIDR(Math.round(data.weekTotal / 7 / 1000) * 1000)}/hari
              </span>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Metode pembayaran"
            description="Kontribusi 7 hari terakhir"
          />
          <div className="space-y-4 px-5 py-5">
            {data.methodTotals.map((item) => {
              const style = methodStyles[item.method]
              const percent = Math.round((item.total / methodTotal) * 100)
              return (
                <div key={item.method}>
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`grid size-9 place-items-center rounded-xl ${style.chip}`}
                    >
                      <style.icon className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="text-[13px] font-bold text-slate-800">
                          {paymentLabels[item.method]}
                        </p>
                        <p className="text-[13px] font-extrabold text-slate-900 tabular-nums">
                          {formatIDR(item.total)}
                        </p>
                      </div>
                      <p className="text-[11px] text-slate-400">
                        {item.count} transaksi · {percent}%
                      </p>
                    </div>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${style.bar}`}
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Menu terlaris"
            description="Berdasarkan jumlah item terjual 7 hari terakhir"
          />
          {data.topProducts.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-slate-400">
              Belum ada penjualan minggu ini.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 px-5">
              {data.topProducts.map((product, index) => (
                <li
                  key={product.productId}
                  className="flex items-center gap-3 py-3"
                >
                  <span
                    className={
                      index === 0
                        ? 'grid size-7 shrink-0 place-items-center rounded-lg bg-primary-500 text-[11px] font-extrabold text-white'
                        : 'grid size-7 shrink-0 place-items-center rounded-lg bg-slate-100 text-[11px] font-extrabold text-slate-500'
                    }
                  >
                    {index + 1}
                  </span>
                  <ProductThumb
                    imageId={product.imageId}
                    emoji={product.emoji}
                    alt={product.name}
                    className="size-9 shrink-0 rounded-lg bg-orange-50 text-base"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-bold text-slate-800">
                      {product.name}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {product.qty} terjual
                    </p>
                  </div>
                  <span className="shrink-0 text-[13px] font-bold text-slate-800 tabular-nums">
                    {formatIDR(product.revenue)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Stok perlu diisi"
            description="Produk dengan stok ≤ 5"
            action={
              <button
                type="button"
                onClick={() => navigate('/produk')}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-primary-600 hover:text-primary-700"
              >
                Kelola
                <ArrowUpRight className="size-3.5" />
              </button>
            }
          />
          {data.lowStock.length === 0 ? (
            <div className="flex flex-col items-center px-5 py-10 text-center">
              <span className="grid size-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-500">
                <ShoppingBag className="size-5" />
              </span>
              <p className="mt-3 text-sm font-semibold text-slate-700">
                Semua stok aman
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Tidak ada produk yang perlu restock.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 px-5">
              {data.lowStock.map((product) => (
                <li
                  key={product.id}
                  className="flex items-center gap-3 py-3"
                >
                  <ProductThumb
                    imageId={product.imageId}
                    emoji={product.emoji}
                    alt={product.name}
                    className="size-9 shrink-0 rounded-lg bg-slate-50 text-base"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-bold text-slate-800">
                      {product.name}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {formatCompact(product.price)}
                    </p>
                  </div>
                  <Badge
                    variant={product.stock === 0 ? 'danger' : 'warning'}
                    dot
                  >
                    {product.stock === 0
                      ? 'Habis'
                      : `${product.stock} pcs`}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
          <div className="border-t border-slate-100 px-5 py-3">
            <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <PackageMinus className="size-3.5" />
              Segera lakukan restock agar menu tetap tersedia.
            </p>
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Transaksi terbaru"
          description={
            seesAll
              ? '5 transaksi terakhir di semua outlet kasir'
              : '5 transaksi terakhir yang Anda proses'
          }
          action={
            <button
              type="button"
              onClick={() => navigate('/transaksi')}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-primary-600 hover:text-primary-700"
            >
              Lihat semua
              <ArrowUpRight className="size-3.5" />
            </button>
          }
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left">
            <thead className="bg-slate-50/80 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              <tr>
                <th className="px-5 py-2.5">No. Transaksi</th>
                <th className="px-4 py-2.5">Waktu</th>
                <th className="px-4 py-2.5">Kasir</th>
                <th className="px-4 py-2.5">Metode</th>
                <th className="px-5 py-2.5 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {scopedOrders.slice(0, 5).map((order) => {
                const style = methodStyles[order.method]
                return (
                  <tr
                    key={order.id}
                    className="transition hover:bg-slate-50/70"
                  >
                    <td className="px-5 py-3 text-[13px] font-bold text-slate-800">
                      {order.number}
                    </td>
                    <td className="px-4 py-3 text-[12px] text-slate-500">
                      {formatDate(order.createdAt)} ·{' '}
                      {formatTime(order.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-[12px] text-slate-500">
                      {order.cashier}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[10px] font-bold ${style.chip}`}
                      >
                        <style.icon className="size-3" />
                        {paymentLabels[order.method]}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right text-[13px] font-extrabold text-slate-900 tabular-nums">
                      {formatIDR(order.total)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
