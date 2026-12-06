import { Activity, Download, Printer, ReceiptText, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Drawer } from '../components/ui/Drawer'
import { EmptyState } from '../components/ui/EmptyState'
import { Input, Select } from '../components/ui/Input'
import { PageHeader } from '../components/ui/PageHeader'
import { ShiftReport } from '../features/shift/ShiftReport'
import { ShiftTable } from '../features/shift/ShiftTable'
import { cn } from '../lib/cn'
import { formatDate, formatDateTime, formatIDR } from '../lib/format'
import { computeShiftTotals } from '../lib/shift'
import { useApp } from '../store/AppStore'
import type { AuditCategory, Shift } from '../types'

type Tab = 'shift' | 'audit'

const categoryStyles: Record<
  AuditCategory,
  {
    label: string
    variant: 'neutral' | 'primary' | 'success' | 'warning' | 'danger'
  }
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

  return (
    <div className="space-y-5">
      <PageHeader
        title="Laporan"
        description="Rekap shift kasir dan jejak aktivitas sensitif di seluruh aplikasi."
        actions={
          tab === 'audit' ? (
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

      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-panel border border-line bg-line xl:grid-cols-4">
        {[
          { label: 'Shift selesai', value: String(shiftStats.count) },
          { label: 'Total penjualan', value: formatIDR(shiftStats.sales) },
          { label: 'Kas tercatat', value: formatIDR(shiftStats.cash) },
          { label: 'Total selisih', value: formatIDR(shiftStats.variance) },
        ].map((item) => (
          <div key={item.label} className="bg-surface px-4 py-3">
            <p className="text-xs text-muted">{item.label}</p>
            <p className="mt-0.5 truncate font-display text-2xl font-semibold text-ink tabular-nums">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      <div className="flex w-full gap-6 border-b border-line">
        {(
          [
            { id: 'shift', label: 'Shift & kas', icon: ReceiptText },
            { id: 'audit', label: 'Aktivitas', icon: Activity },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={cn(
              'flex items-center gap-1.5 border-b-2 px-0.5 py-2 text-sm font-medium transition-colors',
              tab === item.id
                ? 'border-primary-500 text-ink'
                : 'border-transparent text-muted hover:text-ink',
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
      ) : (
        <Card className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center">
            <div className="flex-1">
              <Input
                icon={Search}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cari aksi, aktor, atau ringkasan..."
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
                    <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-control bg-paper text-xs font-semibold text-muted">
                      {entry.actorName
                        .split(' ')
                        .slice(0, 2)
                        .map((part) => part[0])
                        .join('')
                        .toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-[13px] font-semibold text-ink">
                          {entry.action}
                        </p>
                        <Badge variant={style.variant}>{style.label}</Badge>
                        <span className="text-xs font-semibold text-muted">
                          {entry.role === 'owner'
                            ? 'Owner'
                            : entry.role === 'kasir'
                              ? 'Kasir'
                              : 'Sistem'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted">
                        {entry.summary}
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        {entry.actorName}, {formatDateTime(entry.at)}
                      </p>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}

          <div className="border-t border-line px-5 py-3 text-xs text-muted">
            Menampilkan {filteredAudit.length} dari {state.audit.length}{' '}
            aktivitas, maksimal 500 entri terbaru
          </div>
        </Card>
      )}

      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.code ?? 'Laporan shift'}
        description={
          selected
            ? `${selected.cashierName}, ${formatDate(selected.openedAt)}`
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
          <div className="rounded-panel border border-line bg-paper p-3">
            <ShiftReport
              shift={selected}
              settings={state.settings}
              orders={state.orders}
              movements={state.cashMovements}
            />
          </div>
        )}
      </Drawer>
    </div>
  )
}
