import {
  Activity,
  BarChart3,
  CircleDollarSign,
  ClipboardList,
  Download,
  Loader2,
  Package,
  Percent,
  Printer,
  ReceiptText,
  Search,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Drawer } from '../components/ui/Drawer'
import { EmptyState } from '../components/ui/EmptyState'
import { Input, Select } from '../components/ui/Input'
import { PageHeader } from '../components/ui/PageHeader'
import { ShiftReport } from '../features/shift/ShiftReport'
import { ShiftTable } from '../features/shift/ShiftTable'
import {
  ProfitCategoryDonut,
  ProfitProductBars,
  ProfitTrendChart,
} from '../features/reports/ProfitCharts'
import { AnalyticsPanel } from '../features/reports/analytics/AnalyticsPanel'
import { ParetoChart } from '../features/reports/analytics/ParetoChart'
import { TargetProgress } from '../features/reports/analytics/TargetProgress'
import { VolumeMarginScatter } from '../features/reports/analytics/VolumeMarginScatter'
import {
  ProductAvatar,
  ProductDetailModal,
  type ProductProfitInsight,
} from '../features/reports/ProductSpotlight'
import { api, errorMessage } from '../lib/api'
import { cn } from '../lib/cn'
import { isReportChartEnabled } from '../lib/reportCharts'
import {
  formatDate,
  formatDateTime,
  formatIDR,
  formatNumber,
} from '../lib/format'
import { computeShiftTotals } from '../lib/shift'
import { useApp } from '../store/AppStore'
import type { AnalyticsReport, AuditCategory, ProfitReport, Shift } from '../types'

type Tab = 'shift' | 'profit' | 'analytics' | 'audit'
type ProfitView = 'product' | 'category'

function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function currentMonthRange() {
  const today = new Date()
  return {
    from: localDateKey(new Date(today.getFullYear(), today.getMonth(), 1)),
    to: localDateKey(today),
  }
}

const categoryStyles: Record<
  AuditCategory,
  { label: string; variant: 'neutral' | 'primary' | 'success' | 'warning' | 'danger' }
> = {
  auth: { label: 'Akses', variant: 'neutral' },
  product: { label: 'Produk', variant: 'primary' },
  order: { label: 'Transaksi', variant: 'success' },
  shift: { label: 'Shift', variant: 'warning' },
  settings: { label: 'Pengaturan', variant: 'neutral' },
  security: { label: 'Keamanan', variant: 'danger' },
}

export function ReportsPage() {
  const { state } = useApp()
  const [tab, setTab] = useState<Tab>('shift')
  const [selected, setSelected] = useState<Shift | null>(null)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<AuditCategory | 'all'>('all')
  const [profitFrom, setProfitFrom] = useState(() => currentMonthRange().from)
  const [profitTo, setProfitTo] = useState(() => currentMonthRange().to)
  const [profit, setProfit] = useState<ProfitReport | null>(null)
  const [profitLoading, setProfitLoading] = useState(false)
  const [profitError, setProfitError] = useState('')
  const [profitView, setProfitView] = useState<ProfitView>('product')
  const [analytics, setAnalytics] = useState<AnalyticsReport | null>(null)
  const [analyticsLoading, setAnalyticsLoading] = useState(false)
  const [analyticsError, setAnalyticsError] = useState('')
  const [productDetail, setProductDetail] =
    useState<ProductProfitInsight | null>(null)

  const rangeInvalid =
    !profitFrom || !profitTo || profitFrom > profitTo

  useEffect(() => {
    if (tab !== 'profit') return
    if (rangeInvalid) {
      setProfit(null)
      setProfitError('Tanggal awal tidak boleh melewati tanggal akhir.')
      return
    }

    let active = true
    setProfitLoading(true)
    setProfitError('')
    void api
      .profitReport(profitFrom, profitTo)
      .then((result) => {
        if (active) setProfit(result)
      })
      .catch((caught: unknown) => {
        if (active) setProfitError(errorMessage(caught))
      })
      .finally(() => {
        if (active) setProfitLoading(false)
      })
    return () => {
      active = false
    }
  }, [tab, profitFrom, profitTo, rangeInvalid])

  useEffect(() => {
    if (tab !== 'analytics') return
    if (rangeInvalid) {
      setAnalytics(null)
      setAnalyticsError('Tanggal awal tidak boleh melewati tanggal akhir.')
      return
    }

    let active = true
    setAnalyticsLoading(true)
    setAnalyticsError('')
    void api
      .analyticsReport(profitFrom, profitTo)
      .then((result) => {
        if (active) setAnalytics(result)
      })
      .catch((caught: unknown) => {
        if (active) setAnalyticsError(errorMessage(caught))
      })
      .finally(() => {
        if (active) setAnalyticsLoading(false)
      })
    return () => {
      active = false
    }
  }, [tab, profitFrom, profitTo, rangeInvalid])

  const shiftStats = useMemo(() => {
    const closed = state.shifts.filter((shift) => shift.status === 'closed')
    let sales = 0
    let variance = 0
    let cash = 0
    for (const shift of closed) {
      const totals =
        shift.totals ??
        computeShiftTotals(shift.id, state.orders, state.cashMovements)
      sales += totals.grossSales
      variance += shift.difference ?? 0
      cash += shift.countedCash ?? 0
    }
    return { count: closed.length, sales, variance, cash }
  }, [state.shifts, state.orders, state.cashMovements])

  const sortedShifts = useMemo(
    () =>
      [...state.shifts].sort(
        (a, b) =>
          new Date(b.openedAt).getTime() - new Date(a.openedAt).getTime(),
      ),
    [state.shifts],
  )

  const filteredAudit = useMemo(() => {
    const keyword = search.trim().toLowerCase()
    return state.audit.filter((entry) => {
      if (category !== 'all' && entry.category !== category) return false
      if (!keyword) return true
      return (
        entry.action.toLowerCase().includes(keyword) ||
        entry.summary.toLowerCase().includes(keyword) ||
        entry.actorName.toLowerCase().includes(keyword)
      )
    })
  }, [state.audit, search, category])

  const exportAudit = () => {
    const header = ['Waktu', 'Aktor', 'Peran', 'Kategori', 'Aksi', 'Ringkasan']
    const rows = filteredAudit.map((entry) => [
      new Date(entry.at).toISOString(),
      entry.actorName,
      entry.role,
      entry.category,
      entry.action,
      entry.summary,
    ])
    const csv = [header, ...rows]
      .map((row) =>
        row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(','),
      )
      .join('\r\n')
    const blob = new Blob([`\uFEFF${csv}`], {
      type: 'text/csv;charset=utf-8;',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `aktivitas-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const exportProfit = () => {
    if (!profit) return
    const header = [
      'Produk',
      'Kategori',
      'Terjual',
      'Omzet',
      'HPP',
      'Laba kotor',
      'Margin %',
    ]
    const rows = profit.products.map((row) => [
      row.name,
      row.categoryName,
      row.qty,
      row.revenue,
      row.cogs,
      row.profit,
      row.marginPct,
    ])
    const csv = [header, ...rows]
      .map((row) =>
        row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(','),
      )
      .join('\r\n')
    const blob = new Blob([`\uFEFF${csv}`], {
      type: 'text/csv;charset=utf-8;',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `laba-${profit.from}-${profit.to}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const profitTable = useMemo(() => {
    if (!profit) return []
    if (profitView === 'product') {
      return profit.products.map((row) => ({
        key: `${row.productId ?? row.name}-${row.categoryId ?? ''}`,
        productId: row.productId,
        name: row.name,
        label: row.name,
        sub: row.categoryName,
        qty: row.qty,
        revenue: row.revenue,
        cogs: row.cogs,
        profit: row.profit,
        marginPct: row.marginPct,
      }))
    }
    return profit.categories.map((row) => ({
      key: row.categoryId ?? row.categoryName,
      productId: null,
      name: row.categoryName,
      label: row.categoryName,
      sub: null,
      qty: row.qty,
      revenue: row.revenue,
      cogs: row.cogs,
      profit: row.profit,
      marginPct: row.marginPct,
    }))
  }, [profit, profitView])

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Owner"
        title="Laporan"
        description="Rekap shift, laba kotor, dan jejak aktivitas sensitif di seluruh aplikasi."
        actions={
          tab === 'profit' ? (
            <Button
              variant="secondary"
              onClick={exportProfit}
              disabled={!profit || profitLoading || rangeInvalid}
            >
              <Download className="size-4" />
              Ekspor CSV
            </Button>
          ) : tab === 'audit' ? (
            <Button
              variant="secondary"
              onClick={exportAudit}
              disabled={filteredAudit.length === 0}
            >
              <Download className="size-4" />
              Ekspor CSV
            </Button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {(tab === 'profit'
          ? [
              {
                label: 'Omzet menu',
                value: profit ? formatIDR(profit.summary.revenue) : '-',
                icon: TrendingUp,
                color: 'bg-primary-50 text-primary-600',
              },
              {
                label: 'HPP',
                value: profit ? formatIDR(profit.summary.cogs) : '-',
                icon: Package,
                color: 'bg-amber-50 text-amber-600',
              },
              {
                label: 'Laba kotor',
                value: profit ? formatIDR(profit.summary.profit) : '-',
                icon: CircleDollarSign,
                color: 'bg-emerald-50 text-emerald-600',
              },
              {
                label: 'Margin kotor',
                value: profit ? `${profit.summary.marginPct}%` : '-',
                icon: Percent,
                color: 'bg-sky-50 text-sky-600',
              },
            ]
          : [
              {
                label: 'Shift selesai',
                value: String(shiftStats.count),
                icon: ClipboardList,
                color: 'bg-primary-50 text-primary-600',
              },
              {
                label: 'Total penjualan',
                value: formatIDR(shiftStats.sales),
                icon: TrendingUp,
                color: 'bg-emerald-50 text-emerald-600',
              },
              {
                label: 'Kas tercatat',
                value: formatIDR(shiftStats.cash),
                icon: Wallet,
                color: 'bg-sky-50 text-sky-600',
              },
              {
                label: 'Total selisih',
                value: formatIDR(shiftStats.variance),
                icon: ShieldCheck,
                color:
                  shiftStats.variance === 0
                    ? 'bg-emerald-50 text-emerald-600'
                    : 'bg-amber-50 text-amber-600',
              },
            ]
        ).map((item) => (
          <Card key={item.label} className="p-4">
            <span className={`grid size-9 place-items-center rounded-xl ${item.color}`}>
              <item.icon className="size-4.5" />
            </span>
            <p className="mt-2.5 text-[12px] font-semibold text-muted">
              {item.label}
            </p>
            <p className="truncate text-lg font-semibold tracking-tight text-ink tabular-nums">
              {item.value}
            </p>
          </Card>
        ))}
      </div>

      <div className="flex w-full gap-1 rounded-xl border border-line bg-surface p-1 shadow-sm sm:w-fit">
        {(
          [
            { id: 'shift', label: 'Shift & Kas', icon: ReceiptText },
            { id: 'profit', label: 'Laba', icon: CircleDollarSign },
            { id: 'analytics', label: 'Analitik', icon: BarChart3 },
            { id: 'audit', label: 'Aktivitas', icon: Activity },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={cn(
              'flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-bold transition sm:flex-none',
              tab === item.id
                ? 'bg-primary-500 text-white shadow-sm'
                : 'text-muted hover:bg-paper',
            )}
          >
            <item.icon className="size-4" />
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'shift' ? (
        <ShiftTable
          shifts={sortedShifts}
          orders={state.orders}
          movements={state.cashMovements}
          onSelect={setSelected}
        />
      ) : tab === 'profit' ? (
        <Card className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-line p-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div>
                <label
                  htmlFor="profit-from"
                  className="mb-1.5 block text-[12px] font-semibold text-muted"
                >
                  Dari tanggal
                </label>
                <Input
                  id="profit-from"
                  type="date"
                  value={profitFrom}
                  max={profitTo || undefined}
                  onChange={(event) => setProfitFrom(event.target.value)}
                  className="sm:w-44"
                />
              </div>
              <div>
                <label
                  htmlFor="profit-to"
                  className="mb-1.5 block text-[12px] font-semibold text-muted"
                >
                  Sampai tanggal
                </label>
                <Input
                  id="profit-to"
                  type="date"
                  value={profitTo}
                  min={profitFrom || undefined}
                  onChange={(event) => setProfitTo(event.target.value)}
                  className="sm:w-44"
                />
              </div>
            </div>

            <div className="flex gap-1 rounded-xl border border-line bg-paper p-1 sm:w-fit">
              {(
                [
                  { id: 'product', label: 'Per produk' },
                  { id: 'category', label: 'Per kategori' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setProfitView(item.id)}
                  className={cn(
                    'flex-1 rounded-lg px-3 py-1.5 text-[13px] font-bold transition sm:flex-none',
                    profitView === item.id
                      ? 'bg-surface text-ink shadow-sm'
                      : 'text-muted hover:text-ink',
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {!profitLoading &&
            !profitError &&
            profit &&
            profit.products.length > 0 && (
              <div className="grid gap-3 border-b border-line bg-paper/40 p-4 lg:grid-cols-2">
                {isReportChartEnabled(state.settings, 'target') && (
                  <div className="lg:col-span-2">
                    <TargetProgress
                      revenue={profit.summary.revenue}
                      from={profit.from}
                      to={profit.to}
                      target={state.settings.monthlyTarget}
                    />
                  </div>
                )}
                {isReportChartEnabled(state.settings, 'trend') && (
                  <div className="lg:col-span-2">
                    <ProfitTrendChart
                      key={`${profit.from}-${profit.to}`}
                      daily={profit.daily}
                    />
                  </div>
                )}
                <ProfitCategoryDonut categories={profit.categories} />
                <ProfitProductBars
                  products={profit.products}
                  onProductClick={(row) => {
                    if (!row.productId) return
                    setProductDetail({
                      productId: row.productId,
                      name: row.name,
                      qty: row.qty,
                      revenue: row.revenue,
                      cogs: row.cogs,
                      profit: row.profit,
                      marginPct: row.marginPct,
                    })
                  }}
                />
                {isReportChartEnabled(state.settings, 'pareto') && (
                  <div className="lg:col-span-2">
                    <ParetoChart products={profit.products} />
                  </div>
                )}
                {isReportChartEnabled(state.settings, 'scatter') && (
                  <div className="lg:col-span-2">
                    <VolumeMarginScatter
                      products={profit.products}
                      onProductClick={(row) => {
                        if (!row.productId) return
                        setProductDetail({
                          productId: row.productId,
                          name: row.name,
                          qty: row.qty,
                          revenue: row.revenue,
                          cogs: row.cogs,
                          profit: row.profit,
                          marginPct: row.marginPct,
                        })
                      }}
                    />
                  </div>
                )}
              </div>
            )}

          {profitLoading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted">
              <Loader2 className="size-4 animate-spin" />
              Menghitung laba…
            </div>
          ) : profitError ? (
            <p className="m-4 rounded-xl bg-red-50 px-3.5 py-3 text-sm text-red-600">
              {profitError}
            </p>
          ) : !profit || profit.products.length === 0 ? (
            <EmptyState
              icon={<CircleDollarSign className="size-6" />}
              title="Belum ada penjualan"
              description="Tidak ada transaksi lunas pada rentang tanggal ini. Coba pilih rentang lain."
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-line bg-paper/70 text-[11px] font-bold uppercase tracking-wide text-muted">
                      <th className="px-4 py-2.5">
                        {profitView === 'product' ? 'Produk' : 'Kategori'}
                      </th>
                      <th className="px-3 py-2.5 text-right">Terjual</th>
                      <th className="px-3 py-2.5 text-right">Omzet</th>
                      <th className="px-3 py-2.5 text-right">HPP</th>
                      <th className="px-3 py-2.5 text-right">Laba kotor</th>
                      <th className="px-4 py-2.5 text-right">Margin</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {profitTable.map((row) => {
                      const product = row.productId
                        ? state.products.find((item) => item.id === row.productId)
                        : undefined
                      const action = row.productId
                        ? () =>
                            setProductDetail({
                              productId: row.productId!,
                              name: row.name,
                              qty: row.qty,
                              revenue: row.revenue,
                              cogs: row.cogs,
                              profit: row.profit,
                              marginPct: row.marginPct,
                            })
                        : undefined
                      const content = (
                        <>
                          {row.productId && (
                            <ProductAvatar
                              imageId={product?.imageId}
                              alt={row.name}
                              className="size-8 rounded-lg ring-1 ring-line"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-ink">
                              {row.label}
                            </p>
                            {row.sub && (
                              <p className="truncate text-[11px] text-muted">
                                {row.sub}
                              </p>
                            )}
                          </div>
                        </>
                      )
                      return (
                        <tr key={row.key}>
                          <td className="px-4 py-3">
                            {action ? (
                              <button
                                type="button"
                                onClick={action}
                                className="flex min-w-0 items-center gap-2 text-left transition hover:opacity-80"
                              >
                                {content}
                              </button>
                            ) : (
                              <div className="flex min-w-0 items-center gap-2">
                                {content}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-3 text-right text-muted tabular-nums">
                            {formatNumber(row.qty)}
                          </td>
                          <td className="px-3 py-3 text-right font-semibold text-ink tabular-nums">
                            {formatIDR(row.revenue)}
                          </td>
                          <td className="px-3 py-3 text-right text-muted tabular-nums">
                            {formatIDR(row.cogs)}
                          </td>
                          <td className="px-3 py-3 text-right font-semibold tabular-nums">
                            <span
                              className={
                                row.profit >= 0 ? 'text-emerald-600' : 'text-red-500'
                              }
                            >
                              {formatIDR(row.profit)}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums">
                            <Badge
                              variant={
                                row.marginPct >= 30
                                  ? 'success'
                                  : row.marginPct >= 10
                                    ? 'warning'
                                    : 'danger'
                              }
                            >
                              {row.marginPct}%
                            </Badge>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-line bg-paper/70 text-[13px] font-bold text-ink">
                      <td className="px-4 py-3">Total</td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        {formatNumber(profit.summary.items)}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        {formatIDR(profit.summary.revenue)}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        {formatIDR(profit.summary.cogs)}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-emerald-600">
                        {formatIDR(profit.summary.profit)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {profit.summary.marginPct}%
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              <div className="flex flex-col gap-1 border-t border-line px-5 py-3 text-[12px] text-muted sm:flex-row sm:items-center sm:justify-between">
                <span>
                  {formatDate(`${profit.from}T00:00:00`)} –{' '}
                  {formatDate(`${profit.to}T00:00:00`)} ·{' '}
                  {formatNumber(profit.summary.transactions)} transaksi lunas
                </span>
                <span>
                  HPP memakai harga modal saat transaksi ·{' '}
                  {profit.summary.refunds.count > 0
                    ? `${profit.summary.refunds.count} refund tidak dihitung sebagai omzet`
                    : 'tanpa refund'}
                </span>
              </div>
            </>
          )}
        </Card>
      ) : tab === 'analytics' ? (
        <Card className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-end">
            <div>
              <label
                htmlFor="analytics-from"
                className="mb-1.5 block text-[12px] font-semibold text-muted"
              >
                Dari tanggal
              </label>
              <Input
                id="analytics-from"
                type="date"
                value={profitFrom}
                max={profitTo || undefined}
                onChange={(event) => setProfitFrom(event.target.value)}
                className="sm:w-44"
              />
            </div>
            <div>
              <label
                htmlFor="analytics-to"
                className="mb-1.5 block text-[12px] font-semibold text-muted"
              >
                Sampai tanggal
              </label>
              <Input
                id="analytics-to"
                type="date"
                value={profitTo}
                min={profitFrom || undefined}
                onChange={(event) => setProfitTo(event.target.value)}
                className="sm:w-44"
              />
            </div>
          </div>

          {analyticsLoading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted">
              <Loader2 className="size-4 animate-spin" />
              Menyusun analitik…
            </div>
          ) : analyticsError ? (
            <p className="m-4 rounded-xl bg-red-50 px-3.5 py-3 text-sm text-red-600">
              {analyticsError}
            </p>
          ) : !analytics || analytics.summary.orders === 0 ? (
            <EmptyState
              icon={<BarChart3 className="size-6" />}
              title="Belum ada data"
              description="Tidak ada transaksi pada rentang tanggal ini. Coba pilih rentang lain."
            />
          ) : (
            <div className="p-4">
              <AnalyticsPanel
                report={analytics}
                enabled={(id) => isReportChartEnabled(state.settings, id)}
              />
            </div>
          )}
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center">
            <div className="flex-1">
              <Input
                icon={Search}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cari aksi, aktor, atau ringkasan…"
                aria-label="Cari aktivitas"
              />
            </div>
            <Select
              compact
              value={category}
              onChange={(event) =>
                setCategory(event.target.value as AuditCategory | 'all')
              }
              className="sm:w-48"
              aria-label="Filter kategori aktivitas"
            >
              <option value="all">Semua kategori</option>
              <option value="auth">Akses / login</option>
              <option value="product">Produk</option>
              <option value="order">Transaksi</option>
              <option value="shift">Shift & kas</option>
              <option value="settings">Pengaturan</option>
              <option value="security">Keamanan</option>
            </Select>
          </div>

          {filteredAudit.length === 0 ? (
            <EmptyState
              icon={<Activity className="size-6" />}
              title="Tidak ada aktivitas"
              description="Coba ubah kata kunci atau filter kategori."
            />
          ) : (
            <ul className="divide-y divide-line">
              {filteredAudit.map((entry) => {
                const style = categoryStyles[entry.category]
                return (
                  <li
                    key={entry.id}
                    className="flex items-start gap-3 px-5 py-3.5"
                  >
                    <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-paper text-[12px] font-semibold text-muted">
                      {entry.actorName
                        .split(' ')
                        .slice(0, 2)
                        .map((part) => part[0])
                        .join('')
                        .toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-[14px] font-bold text-ink">
                          {entry.action}
                        </p>
                        <Badge variant={style.variant}>{style.label}</Badge>
                        <span className="text-[11px] font-semibold text-muted">
                          {entry.role === 'owner' ? 'Owner' : entry.role === 'kasir' ? 'Kasir' : 'Sistem'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[13px] leading-relaxed text-muted">
                        {entry.summary}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted">
                        {entry.actorName} · {formatDateTime(entry.at)}
                      </p>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}

          <div className="border-t border-line px-5 py-3 text-[12px] text-muted">
            Menampilkan {filteredAudit.length} dari {state.audit.length}{' '}
            aktivitas · maksimal 500 entri terbaru
          </div>
        </Card>
      )}

      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.code ?? 'Laporan shift'}
        description={
          selected
            ? `${selected.cashierName} · ${formatDate(selected.openedAt)}`
            : undefined
        }
        footer={
          <Button
            variant="secondary"
            className="w-full"
            onClick={() => window.print()}
          >
            <Printer className="size-4" />
            Cetak Z-Report
          </Button>
        }
      >
        {selected && (
          <div className="rounded-2xl border border-line bg-paper p-3">
            <ShiftReport
              shift={selected}
              settings={state.settings}
              orders={state.orders}
              movements={state.cashMovements}
            />
          </div>
        )}
      </Drawer>

      <ProductDetailModal
        insight={productDetail}
        onClose={() => setProductDetail(null)}
      />
    </div>
  )
}
