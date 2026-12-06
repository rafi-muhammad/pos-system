import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  CircleDollarSign,
  Clock3,
  LockKeyhole,
  Printer,
  ReceiptText,
  Wallet,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card, CardHeader } from '../components/ui/Card'
import { Drawer } from '../components/ui/Drawer'
import { Modal } from '../components/ui/Modal'
import { PageHeader } from '../components/ui/PageHeader'
import { useToast } from '../components/ui/Toast'
import { CashDrawer } from '../features/shift/CashDrawer'
import { CloseShiftModal } from '../features/shift/CloseShiftModal'
import { OpenShiftCard } from '../features/shift/OpenShiftCard'
import { ShiftReport } from '../features/shift/ShiftReport'
import { ShiftTable } from '../features/shift/ShiftTable'
import { formatDate, formatIDR, formatTime } from '../lib/format'
import { errorMessage } from '../lib/api'
import {
  computeShiftTotals,
  expectedCash,
  shiftDuration,
} from '../lib/shift'
import {
  selectCurrentUser,
  selectOpenShift,
  useApp,
} from '../store/AppStore'
import type { Shift } from '../types'

function StatCard({
  label,
  value,
  icon: Icon,
  tone,
  hint,
}: {
  label: string
  value: string
  icon: typeof Wallet
  tone: string
  hint?: string
}) {
  return (
    <Card className="p-4">
      <span className={`grid size-9 place-items-center rounded-xl ${tone}`}>
        <Icon className="size-4.5" />
      </span>
      <p className="mt-2.5 text-[11px] font-semibold text-slate-400">{label}</p>
      <p className="truncate text-lg font-extrabold tracking-tight text-slate-900 tabular-nums">
        {value}
      </p>
      {hint && <p className="mt-0.5 text-[10px] text-slate-400">{hint}</p>}
    </Card>
  )
}

export function ShiftPage() {
  const {
    state,
    openShift: openShiftAction,
    closeShift,
    addCashMovement,
  } = useApp()
  const toast = useToast()
  const navigate = useNavigate()
  const user = selectCurrentUser(state)
  const openShift = selectOpenShift(state)
  const [closeOpen, setCloseOpen] = useState(false)
  const [reportShiftId, setReportShiftId] = useState<string | null>(null)
  const [historyShift, setHistoryShift] = useState<Shift | null>(null)

  const isOwner = user?.role === 'owner'

  const history = useMemo(() => {
    const scoped = isOwner
      ? state.shifts
      : state.shifts.filter((shift) => shift.cashierId === user?.id)
    return [...scoped]
      .filter((shift) => shift.status === 'closed')
      .sort(
        (a, b) =>
          new Date(b.closedAt ?? b.openedAt).getTime() -
          new Date(a.closedAt ?? a.openedAt).getTime(),
      )
      .slice(0, 6)
  }, [state.shifts, isOwner, user?.id])

  const reportShift =
    state.shifts.find((shift) => shift.id === reportShiftId) ?? null

  const totals = openShift
    ? computeShiftTotals(openShift.id, state.orders, state.cashMovements)
    : null
  const expected = openShift && totals ? expectedCash(openShift, totals) : 0
  const movements = openShift
    ? state.cashMovements.filter(
        (movement) => movement.shiftId === openShift.id,
      )
    : []

  const handleOpen = async (amount: number) => {
    try {
      await openShiftAction(amount)
      toast({
        title: 'Kasir dibuka',
        description: `Modal awal ${formatIDR(amount)}. Selamat bekerja!`,
      })
    } catch (caught) {
      toast({
        title: 'Gagal membuka kasir',
        description: errorMessage(caught),
        variant: 'error',
      })
    }
  }

  const handleClosed = async (countedCash: number, note?: string) => {
    if (!openShift) return
    try {
      const closed = await closeShift(countedCash, note)
      setReportShiftId(closed.id)
      toast({
        title: 'Shift ditutup',
        description: 'Laporan Z siap dicetak atau disimpan.',
      })
    } catch (caught) {
      toast({
        title: 'Gagal menutup shift',
        description: errorMessage(caught),
        variant: 'error',
      })
    }
  }

  if (!openShift) {
    return (
      <div className="space-y-5">
        <PageHeader
          eyebrow="Operasional"
          title="Shift & Kas"
          description="Buka kasir sebelum mulai menerima pesanan dan pembayaran."
          actions={
            isOwner ? (
              <Button variant="secondary" onClick={() => navigate('/laporan')}>
                <ReceiptText className="size-4" />
                Laporan Shift
              </Button>
            ) : undefined
          }
        />

        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
          <OpenShiftCard onOpen={handleOpen} />

          <div className="space-y-4">
            <Card className="overflow-hidden">
              <div className="bg-gradient-to-br from-slate-900 to-slate-800 px-5 py-4 text-white">
                <p className="flex items-center gap-1.5 text-[10px] font-bold tracking-[0.14em] text-white/60 uppercase">
                  <LockKeyhole className="size-3.5" />
                  Status kasir
                </p>
                <p className="mt-1.5 text-lg font-extrabold">
                  Belum ada shift aktif
                </p>
                <p className="mt-1 text-[11px] text-white/60">
                  Pembayaran di halaman kasir dikunci sampai shift dibuka.
                </p>
              </div>
              <div className="space-y-2.5 px-5 py-4 text-[12px]">
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">Kasir</span>
                  <span className="font-semibold text-slate-800">
                    {user?.name}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">Tanggal</span>
                  <span className="font-semibold text-slate-800">
                    {formatDate(new Date())}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">Shift berikutnya</span>
                  <span className="font-semibold text-slate-800">
                    {`S-${new Date().getFullYear()}${String(new Date().getMonth() + 1).padStart(2, '0')}${String(new Date().getDate()).padStart(2, '0')}-XX`}
                  </span>
                </div>
              </div>
            </Card>

            {history[0] && (
              <Card className="p-4">
                <p className="text-[10px] font-bold tracking-[0.14em] text-slate-400 uppercase">
                  Shift terakhir
                </p>
                <div className="mt-2 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[13px] font-bold text-slate-800">
                      {history[0].code}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {formatDate(history[0].openedAt)} ·{' '}
                      {shiftDuration(history[0].openedAt, history[0].closedAt)}
                    </p>
                  </div>
                  <Badge
                    variant={
                      (history[0].difference ?? 0) === 0 ? 'success' : 'warning'
                    }
                  >
                    {(history[0].difference ?? 0) === 0
                      ? 'Kas sesuai'
                      : `Selisih ${formatIDR(history[0].difference ?? 0)}`}
                  </Badge>
                </div>
              </Card>
            )}
          </div>
        </div>

        {history.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-bold text-slate-900">
                Riwayat shift
              </h2>
              {isOwner && (
                <button
                  type="button"
                  onClick={() => navigate('/laporan')}
                  className="text-[11px] font-bold text-primary-600 hover:text-primary-700"
                >
                  Lihat semua
                </button>
              )}
            </div>
            <ShiftTable
              shifts={history}
              orders={state.orders}
              movements={state.cashMovements}
              onSelect={setHistoryShift}
            />
          </div>
        )}

        <Drawer
          open={Boolean(historyShift)}
          onClose={() => setHistoryShift(null)}
          title={historyShift?.code ?? 'Laporan shift'}
          description={historyShift?.cashierName}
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
          {historyShift && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
              <ShiftReport
                shift={historyShift}
                settings={state.settings}
                orders={state.orders}
                movements={state.cashMovements}
              />
            </div>
          )}
        </Drawer>

        <Modal
          open={Boolean(reportShift)}
          onClose={() => setReportShiftId(null)}
          title="Laporan Z"
          description="Shift berhasil ditutup. Cetak sebagai bukti serah terima."
          size="lg"
          footer={
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" onClick={() => window.print()}>
                <Printer className="size-4" />
                Cetak Laporan
              </Button>
              <Button onClick={() => setReportShiftId(null)}>Selesai</Button>
            </div>
          }
        >
          {reportShift && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
              <ShiftReport
                shift={reportShift}
                settings={state.settings}
                orders={state.orders}
                movements={state.cashMovements}
              />
            </div>
          )}
        </Modal>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Operasional"
        title="Shift & Kas"
        description="Pantau kas laci, catat pergerakan, dan tutup shift di akhir hari."
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/kasir')}>
              Ke Kasir
            </Button>
            <Button variant="dark" onClick={() => setCloseOpen(true)}>
              <LockKeyhole className="size-4" />
              Tutup Kasir
            </Button>
          </>
        }
      />

      <Card className="overflow-hidden border-0 bg-gradient-to-br from-slate-900 via-slate-900 to-primary-900 text-white">
        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <p className="flex items-center gap-1.5 text-[10px] font-bold tracking-[0.16em] text-white/50 uppercase">
              <span className="size-1.5 animate-pulse rounded-full bg-emerald-400" />
              Shift berjalan
            </p>
            <p className="mt-1.5 text-2xl font-extrabold tracking-tight">
              {openShift.code}
            </p>
            <p className="mt-1 text-[12px] text-white/60">
              {openShift.cashierName} · dibuka{' '}
              {formatTime(openShift.openedAt)} ·{' '}
              {shiftDuration(openShift.openedAt)}
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 px-5 py-4 backdrop-blur">
            <p className="text-[10px] font-bold tracking-wide text-white/50 uppercase">
              Kas seharusnya
            </p>
            <p className="mt-0.5 text-2xl font-extrabold tabular-nums">
              {formatIDR(expected)}
            </p>
            <p className="mt-0.5 text-[10px] text-white/50">
              {movements.length} pergerakan kas
            </p>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard
          label="Modal awal"
          value={formatIDR(openShift.openingCash)}
          icon={Wallet}
          tone="bg-primary-50 text-primary-600"
          hint="Uang di laci saat buka"
        />
        <StatCard
          label="Penjualan tunai"
          value={formatIDR(totals?.cashSales ?? 0)}
          icon={Banknote}
          tone="bg-emerald-50 text-emerald-600"
          hint={`${totals?.orderCount ?? 0} transaksi`}
        />
        <StatCard
          label="Kas masuk"
          value={formatIDR(totals?.cashIn ?? 0)}
          icon={ArrowDownLeft}
          tone="bg-sky-50 text-sky-600"
          hint="Tambahan modal"
        />
        <StatCard
          label="Kas keluar"
          value={formatIDR(totals?.cashOut ?? 0)}
          icon={ArrowUpRight}
          tone="bg-amber-50 text-amber-600"
          hint="Pengeluaran kecil"
        />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <CashDrawer
          movements={movements}
          onAdd={(direction, amount, reason) => {
            void (async () => {
              try {
                await addCashMovement({ direction, amount, reason })
                toast({
                  title:
                    direction === 'in' ? 'Kas masuk dicatat' : 'Kas keluar dicatat',
                  description: `${formatIDR(amount)} · ${reason}`,
                  variant: 'info',
                })
              } catch (caught) {
                toast({
                  title: 'Gagal mencatat kas',
                  description: errorMessage(caught),
                  variant: 'error',
                })
              }
            })()
          }}
        />

        <div className="space-y-4">
          <Card>
            <CardHeader
              title="Ringkasan shift"
              description="Perhitungan kas sebelum tutup"
              action={
                <span className="grid size-10 place-items-center rounded-xl bg-slate-100 text-slate-500">
                  <CircleDollarSign className="size-5" />
                </span>
              }
            />
            <div className="space-y-1.5 px-5 py-4 text-[12px]">
              {[
                ['Penjualan tunai', totals?.cashSales ?? 0],
                ['Penjualan kartu', totals?.cardSales ?? 0],
                ['Penjualan QRIS', totals?.qrisSales ?? 0],
                ['Refund tunai', -(totals?.cashRefunds ?? 0)],
                ['Kas masuk', totals?.cashIn ?? 0],
                ['Kas keluar', -(totals?.cashOut ?? 0)],
              ].map(([label, value]) => (
                <div key={String(label)} className="flex justify-between gap-3">
                  <span className="text-slate-500">{label}</span>
                  <span className="font-semibold text-slate-700 tabular-nums">
                    {formatIDR(Number(value))}
                  </span>
                </div>
              ))}
              <div className="mt-2 flex justify-between gap-3 border-t border-dashed border-slate-300 pt-2">
                <span className="font-bold text-slate-700">
                  Kas seharusnya
                </span>
                <span className="font-extrabold text-slate-900 tabular-nums">
                  {formatIDR(expected)}
                </span>
              </div>
              <div className="flex justify-between gap-3 text-[11px]">
                <span className="text-slate-400">Total omzet shift</span>
                <span className="font-semibold text-slate-600 tabular-nums">
                  {formatIDR(totals?.grossSales ?? 0)}
                </span>
              </div>
            </div>
            <div className="border-t border-slate-100 px-5 py-4">
              <Button
                variant="dark"
                className="w-full"
                onClick={() => setCloseOpen(true)}
              >
                <ReceiptText className="size-4" />
                Tutup & Cetak Z
              </Button>
              <p className="mt-2 flex items-center justify-center gap-1.5 text-[10px] text-slate-400">
                <Clock3 className="size-3" />
                Shift berjalan {shiftDuration(openShift.openedAt)}
              </p>
            </div>
          </Card>

          <div className="flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-[11px] leading-relaxed text-slate-500 shadow-card">
            <LockKeyhole className="mt-0.5 size-4 shrink-0 text-emerald-500" />
            <p>
              Setiap pergerakan kas dan penutupan shift tercatat di laporan
              aktivitas owner.
            </p>
          </div>
        </div>
      </div>

      {history.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-bold text-slate-900">
              Riwayat shift
            </h2>
            {isOwner && (
              <button
                type="button"
                onClick={() => navigate('/laporan')}
                className="text-[11px] font-bold text-primary-600 hover:text-primary-700"
              >
                Lihat semua
              </button>
            )}
          </div>
          <ShiftTable
            shifts={history}
            orders={state.orders}
            movements={state.cashMovements}
            onSelect={setHistoryShift}
          />
        </div>
      )}

      <CloseShiftModal
        open={closeOpen}
        onClose={() => setCloseOpen(false)}
        shift={openShift}
        orders={state.orders}
        movements={state.cashMovements}
        onClosed={(countedCash, note) => void handleClosed(countedCash, note)}
      />

      <Modal
        open={Boolean(reportShift)}
        onClose={() => setReportShiftId(null)}
        title="Laporan Z"
        description="Shift berhasil ditutup. Cetak sebagai bukti serah terima."
        size="lg"
        footer={
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => window.print()}>
              <Printer className="size-4" />
              Cetak Laporan
            </Button>
            <Button onClick={() => setReportShiftId(null)}>Selesai</Button>
          </div>
        }
      >
        {reportShift && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
            <ShiftReport
              shift={reportShift}
              settings={state.settings}
              orders={state.orders}
              movements={state.cashMovements}
            />
          </div>
        )}
      </Modal>

      <Drawer
        open={Boolean(historyShift) && !reportShift}
        onClose={() => setHistoryShift(null)}
        title={historyShift?.code ?? 'Laporan shift'}
        description={historyShift?.cashierName}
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
        {historyShift && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
            <ShiftReport
              shift={historyShift}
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
