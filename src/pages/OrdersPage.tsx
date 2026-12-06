import { Download, ReceiptText, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { EmptyState } from '../components/ui/EmptyState'
import { Input, Select } from '../components/ui/Input'
import { PageHeader } from '../components/ui/PageHeader'
import { OrderDetailDrawer } from '../features/orders/OrderDetailDrawer'
import { formatDate, formatIDR, formatNumber, formatTime } from '../lib/format'
import { paymentLabels } from '../lib/orders'
import { can } from '../lib/permissions'
import { selectCurrentUser, useApp } from '../store/AppStore'
import type { PaymentMethod } from '../types'

type RangeFilter = 'today' | '7d' | '30d' | 'all'
type MethodFilter = PaymentMethod | 'all'

const methodStyles: Record<
  PaymentMethod,
  { badge: 'success' | 'primary' | 'warning' }
> = {
  cash: { badge: 'success' },
  card: { badge: 'primary' },
  qris: { badge: 'warning' },
}

export function OrdersPage() {
  const { state } = useApp()
  const user = selectCurrentUser(state)
  const seesAll = can(user?.role, 'order:viewAll')
  const canExport = can(user?.role, 'order:export')
  const [search, setSearch] = useState('')
  const [range, setRange] = useState<RangeFilter>('7d')
  const [method, setMethod] = useState<MethodFilter>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const scopedOrders = useMemo(
    () =>
      seesAll
        ? state.orders
        : state.orders.filter((order) => order.cashierId === user?.id),
    [state.orders, seesAll, user?.id],
  )

  const selected = state.orders.find((order) => order.id === selectedId) ?? null

  const filtered = useMemo(() => {
    const keyword = search.trim().toLowerCase()
    const start = new Date()
    start.setHours(0, 0, 0, 0)
    if (range === '7d') start.setDate(start.getDate() - 6)
    if (range === '30d') start.setDate(start.getDate() - 29)

    return scopedOrders
      .filter((order) => (method === 'all' ? true : order.method === method))
      .filter((order) =>
        range === 'all'
          ? true
          : new Date(order.createdAt).getTime() >= start.getTime(),
      )
      .filter((order) => {
        if (!keyword) return true
        return (
          order.number.toLowerCase().includes(keyword) ||
          order.cashier.toLowerCase().includes(keyword) ||
          order.lines.some((line) => line.name.toLowerCase().includes(keyword))
        )
      })
  }, [scopedOrders, method, range, search])

  const stats = useMemo(() => {
    const paid = filtered.filter((order) => order.status === 'paid')
    const revenue = paid.reduce((sum, order) => sum + order.total, 0)
    const items = paid.reduce(
      (sum, order) =>
        sum + order.lines.reduce((lineSum, line) => lineSum + line.qty, 0),
      0,
    )
    return {
      revenue,
      count: filtered.length,
      average: paid.length > 0 ? revenue / paid.length : 0,
      items,
    }
  }, [filtered])

  const exportCsv = () => {
    const header = [
      'No. Transaksi',
      'Tanggal',
      'Kasir',
      'Metode',
      'Item',
      'Total',
      'Status',
    ]
    const rows = filtered.map((order) => [
      order.number,
      new Date(order.createdAt).toISOString(),
      order.cashier,
      paymentLabels[order.method],
      String(order.lines.reduce((sum, line) => sum + line.qty, 0)),
      String(order.total),
      order.status === 'paid' ? 'Lunas' : 'Refund',
    ])
    const csv = [header, ...rows]
      .map((row) =>
        row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(','),
      )
      .join('\r\n')

    const blob = new Blob([`\uFEFF${csv}`], {
      type: 'text/csv;charset=utf-8;',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `transaksi-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Transaksi"
        description={
          seesAll
            ? 'Pantau seluruh transaksi kasir, cetak ulang struk, atau proses refund.'
            : 'Daftar transaksi yang Anda proses. Refund membutuhkan persetujuan owner.'
        }
        actions={
          canExport ? (
            <Button
              variant="secondary"
              onClick={exportCsv}
              disabled={filtered.length === 0}
            >
              <Download className="size-4" />
              Ekspor CSV
            </Button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-panel border border-line bg-line sm:grid-cols-4">
        {[
          { label: 'Pendapatan', value: formatIDR(stats.revenue) },
          { label: 'Transaksi', value: formatNumber(stats.count) },
          { label: 'Rata-rata basket', value: formatIDR(stats.average) },
          { label: 'Item terjual', value: formatNumber(stats.items) },
        ].map((item) => (
          <div key={item.label} className="bg-surface px-4 py-3">
            <p className="text-xs text-muted">{item.label}</p>
            <p className="mt-0.5 truncate font-display text-2xl font-semibold text-ink tabular-nums">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center">
          <div className="flex-1">
            <Input
              icon={Search}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari no. struk, kasir, atau menu..."
              aria-label="Cari transaksi"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <Select
              compact
              value={range}
              onChange={(event) => setRange(event.target.value as RangeFilter)}
              className="sm:w-40"
              aria-label="Rentang tanggal"
            >
              <option value="today">Hari ini</option>
              <option value="7d">7 hari terakhir</option>
              <option value="30d">30 hari terakhir</option>
              <option value="all">Semua waktu</option>
            </Select>
            <Select
              compact
              value={method}
              onChange={(event) =>
                setMethod(event.target.value as MethodFilter)
              }
              className="sm:w-36"
              aria-label="Metode pembayaran"
            >
              <option value="all">Semua metode</option>
              <option value="cash">Tunai</option>
              <option value="card">Kartu</option>
              <option value="qris">QRIS</option>
            </Select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left">
            <thead className="border-b border-line text-xs font-medium text-muted">
              <tr>
                <th className="px-5 py-3">No. Transaksi</th>
                <th className="px-4 py-3">Kasir</th>
                <th className="px-4 py-3">Item</th>
                <th className="px-4 py-3">Metode</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((order) => {
                const style = methodStyles[order.method]
                const itemCount = order.lines.reduce(
                  (sum, line) => sum + line.qty,
                  0,
                )
                return (
                  <tr
                    key={order.id}
                    onClick={() => setSelectedId(order.id)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        setSelectedId(order.id)
                      }
                    }}
                    tabIndex={0}
                    role="button"
                    className="cursor-pointer transition hover:bg-paper/70 focus:bg-paper focus:outline-none"
                  >
                    <td className="px-5 py-3">
                      <p className="text-[13px] font-semibold text-ink">
                        {order.number}
                      </p>
                      <p className="text-xs text-muted">
                        {formatDate(order.createdAt)} ,{' '}
                        {formatTime(order.createdAt)}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-[13px] font-medium text-muted">
                      {order.cashier}
                    </td>
                    <td className="px-4 py-3 text-[13px] text-muted tabular-nums">
                      {itemCount} item
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={style.badge}>
                        {paymentLabels[order.method]}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-[13px] font-semibold text-ink tabular-nums">
                      {formatIDR(order.total)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={order.status === 'paid' ? 'success' : 'danger'}
                        dot
                      >
                        {order.status === 'paid' ? 'Lunas' : 'Refund'}
                      </Badge>
                    </td>
                    <td className="px-5 py-3 text-right text-xs font-semibold text-muted">
                      Detail
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>

          {filtered.length === 0 && (
            <EmptyState
              icon={<ReceiptText className="size-6" />}
              title="Belum ada transaksi"
              description="Transaksi baru akan muncul di sini setelah pembayaran di kasir."
            />
          )}
        </div>

        <div className="flex flex-col gap-1 border-t border-line px-5 py-3 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <span>
            Menampilkan {filtered.length} dari {scopedOrders.length} transaksi
            {!seesAll && ' (shift Anda)'}
          </span>
          <span>Klik baris untuk melihat detail dan struk</span>
        </div>
      </Card>

      <OrderDetailDrawer order={selected} onClose={() => setSelectedId(null)} />
    </div>
  )
}
