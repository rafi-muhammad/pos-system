import { Clock3, LockKeyhole, Printer, ReceiptText } from 'lucide-react'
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
import { computeShiftTotals, expectedCash, shiftDuration } from '../lib/shift'
import { selectCurrentUser, selectOpenShift, useApp } from '../store/AppStore'
import type { Shift } from '../types'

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
          title="Shift & kas"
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
            <Card>
              <div className="border-b border-line px-4 py-3">
                <p className="flex items-center gap-1.5 text-xs font-medium text-muted">
                  <LockKeyhole className="size-3.5" />
                  Status kasir
                </p>
                <p className="mt-1.5 text-base font-semibold text-ink">
                  Belum ada shift aktif
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  Pembayaran di halaman kasir dikunci sampai shift dibuka.
                </p>
              </div>
              <div className="space-y-2.5 px-4 py-3 text-xs">
                <div className="flex justify-between gap-3">
                  <span className="text-muted">Kasir</span>
                  <span className="font-medium text-ink">{user?.name}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-muted">Tanggal</span>
                  <span className="font-medium text-ink">
                    {formatDate(new Date())}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-muted">Shift berikutnya</span>
                  <span className="font-medium text-ink">
                    {`S-${new Date().getFullYear()}${String(new Date().getMonth() + 1).padStart(2, '0')}${String(new Date().getDate()).padStart(2, '0')}-XX`}
                  </span>
                </div>
              </div>
            </Card>

            {history[0] && (
              <Card className="p-4">
                <p className="text-xs font-semibold text-muted ">
                  Shift terakhir
                </p>
                <div className="mt-2 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[13px] font-semibold text-ink">
                      {history[0].code}
                    </p>
                    <p className="text-xs text-muted">
                      {formatDate(history[0].openedAt)} ,{' '}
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
              <h2 className="text-[15px] font-semibold text-ink">
                Riwayat shift
              </h2>
              {isOwner && (
                <button
                  type="button"
                  onClick={() => navigate('/laporan')}
                  className="text-xs font-semibold text-primary-600 hover:text-primary-700"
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
            <div className="rounded-panel border border-line bg-paper p-3">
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
            <div className="rounded-panel border border-line bg-paper p-3">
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
        title="Shift & kas"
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

      <Card>
        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
              <span className="size-1.5 rounded-full bg-emerald-600" />
              Shift berjalan
            </p>
            <p className="mt-1.5 font-display text-3xl font-semibold tracking-tight text-ink">
              {openShift.code}
            </p>
            <p className="mt-1 text-sm text-muted">
              {openShift.cashierName}, dibuka {formatTime(openShift.openedAt)},{' '}
              {shiftDuration(openShift.openedAt)}
            </p>
          </div>
          <div className="border-t border-line pt-4 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-6">
            <p className="text-xs text-muted">Kas seharusnya</p>
            <p className="mt-0.5 font-display text-3xl font-semibold text-ink tabular-nums">
              {formatIDR(expected)}
            </p>
            <p className="mt-0.5 text-xs text-muted">
              {movements.length} pergerakan kas
            </p>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-panel border border-line bg-line xl:grid-cols-4">
        {[
          {
            label: 'Modal awal',
            value: formatIDR(openShift.openingCash),
            hint: 'Uang di laci saat buka',
          },
          {
            label: 'Penjualan tunai',
            value: formatIDR(totals?.cashSales ?? 0),
            hint: `${totals?.orderCount ?? 0} transaksi`,
          },
          {
            label: 'Kas masuk',
            value: formatIDR(totals?.cashIn ?? 0),
            hint: 'Tambahan modal',
          },
          {
            label: 'Kas keluar',
            value: formatIDR(totals?.cashOut ?? 0),
            hint: 'Pengeluaran kecil',
          },
        ].map((item) => (
          <div key={item.label} className="bg-surface px-4 py-3">
            <p className="text-xs text-muted">{item.label}</p>
            <p className="mt-0.5 truncate font-display text-2xl font-semibold text-ink tabular-nums">
              {item.value}
            </p>
            <p className="text-xs text-muted">{item.hint}</p>
          </div>
        ))}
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
                    direction === 'in'
                      ? 'Kas masuk dicatat'
                      : 'Kas keluar dicatat',
                  description: `${formatIDR(amount)}, ${reason}`,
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
            />
            <div className="space-y-1.5 px-5 py-4 text-xs">
              {[
                ['Penjualan tunai', totals?.cashSales ?? 0],
                ['Penjualan kartu', totals?.cardSales ?? 0],
                ['Penjualan QRIS', totals?.qrisSales ?? 0],
                ['Refund tunai', -(totals?.cashRefunds ?? 0)],
                ['Kas masuk', totals?.cashIn ?? 0],
                ['Kas keluar', -(totals?.cashOut ?? 0)],
              ].map(([label, value]) => (
                <div key={String(label)} className="flex justify-between gap-3">
                  <span className="text-muted">{label}</span>
                  <span className="font-semibold text-ink/80 tabular-nums">
                    {formatIDR(Number(value))}
                  </span>
                </div>
              ))}
              <div className="mt-2 flex justify-between gap-3 border-t border-dashed border-line pt-2">
                <span className="font-semibold text-ink/80">
                  Kas seharusnya
                </span>
                <span className="font-semibold text-ink tabular-nums">
                  {formatIDR(expected)}
                </span>
              </div>
              <div className="flex justify-between gap-3 text-xs">
                <span className="text-muted">Total omzet shift</span>
                <span className="font-semibold text-muted tabular-nums">
                  {formatIDR(totals?.grossSales ?? 0)}
                </span>
              </div>
            </div>
            <div className="border-t border-line px-5 py-4">
              <Button
                variant="dark"
                className="w-full"
                onClick={() => setCloseOpen(true)}
              >
                <ReceiptText className="size-4" />
                Tutup & Cetak Z
              </Button>
              <p className="mt-2 flex items-center justify-center gap-1.5 text-xs text-muted">
                <Clock3 className="size-3" />
                Shift berjalan {shiftDuration(openShift.openedAt)}
              </p>
            </div>
          </Card>

          <div className="flex items-start gap-2.5 rounded-panel border border-line bg-surface px-4 py-3 text-xs leading-relaxed text-muted ">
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
            <h2 className="text-[15px] font-semibold text-ink">
              Riwayat shift
            </h2>
            {isOwner && (
              <button
                type="button"
                onClick={() => navigate('/laporan')}
                className="text-xs font-semibold text-primary-600 hover:text-primary-700"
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
          <div className="rounded-panel border border-line bg-paper p-3">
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
          <div className="rounded-panel border border-line bg-paper p-3">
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
