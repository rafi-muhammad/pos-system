import {
  Activity,
  ClipboardList,
  Download,
  Printer,
  ReceiptText,
  Search,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from 'lucide-react'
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
        eyebrow="Owner"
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

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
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
        ].map((item) => (
          <Card key={item.label} className="p-4">
            <span className={`grid size-9 place-items-center rounded-xl ${item.color}`}>
              <item.icon className="size-4.5" />
            </span>
            <p className="mt-2.5 text-[11px] font-semibold text-slate-400">
              {item.label}
            </p>
            <p className="truncate text-lg font-extrabold tracking-tight text-slate-900 tabular-nums">
              {item.value}
            </p>
          </Card>
        ))}
      </div>

      <div className="flex w-full gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm sm:w-fit">
        {(
          [
            { id: 'shift', label: 'Shift & Kas', icon: ReceiptText },
            { id: 'audit', label: 'Aktivitas', icon: Activity },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={cn(
              'flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-[12px] font-bold transition sm:flex-none',
              tab === item.id
                ? 'bg-primary-500 text-white shadow-sm'
                : 'text-slate-500 hover:bg-slate-50',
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
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center">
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
            <ul className="divide-y divide-slate-100">
              {filteredAudit.map((entry) => {
                const style = categoryStyles[entry.category]
                return (
                  <li
                    key={entry.id}
                    className="flex items-start gap-3 px-5 py-3.5"
                  >
                    <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-slate-100 text-[11px] font-extrabold text-slate-500">
                      {entry.actorName
                        .split(' ')
                        .slice(0, 2)
                        .map((part) => part[0])
                        .join('')
                        .toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-[13px] font-bold text-slate-800">
                          {entry.action}
                        </p>
                        <Badge variant={style.variant}>{style.label}</Badge>
                        <span className="text-[10px] font-semibold text-slate-400">
                          {entry.role === 'owner' ? 'Owner' : entry.role === 'kasir' ? 'Kasir' : 'Sistem'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[12px] leading-relaxed text-slate-500">
                        {entry.summary}
                      </p>
                      <p className="mt-0.5 text-[10px] text-slate-400">
                        {entry.actorName} · {formatDateTime(entry.at)}
                      </p>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}

          <div className="border-t border-slate-100 px-5 py-3 text-[11px] text-slate-400">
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
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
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
