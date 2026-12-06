import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { cn } from '../../lib/cn'
import { formatIDR } from '../../lib/format'
import { computeShiftTotals, expectedCash } from '../../lib/shift'
import type { CashMovement, Order, Shift } from '../../types'

export function CloseShiftModal({
  open,
  onClose,
  shift,
  orders,
  movements,
  onClosed,
}: {
  open: boolean
  onClose: () => void
  shift: Shift
  orders: Order[]
  movements: CashMovement[]
  onClosed: (countedCash: number, note?: string) => void
}) {
  const totals = useMemo(
    () => computeShiftTotals(shift.id, orders, movements),
    [shift.id, orders, movements],
  )
  const expected = expectedCash(shift, totals)
  const [counted, setCounted] = useState(String(expected))
  const [note, setNote] = useState('')

  useEffect(() => {
    if (!open) return
    setCounted(String(expected))
    setNote('')
  }, [open, expected])

  const countedValue = Number(counted) || 0
  const difference = countedValue - expected
  const needsNote = difference !== 0

  const submit = () => {
    if (needsNote && !note.trim()) return
    onClosed(countedValue, note.trim() || undefined)
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Tutup kasir"
      description={`${shift.code} · ${shift.cashierName}`}
      size="md"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>
            Batal
          </Button>
          <Button
            variant="dark"
            onClick={submit}
            disabled={needsNote && !note.trim()}
          >
            Tutup Shift & Cetak Z
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="rounded-2xl border border-line bg-paper/70 px-4 py-3">
          <p className="text-[11px] font-bold tracking-[0.14em] text-muted uppercase">
            Rekap shift
          </p>
          <div className="mt-2 space-y-1.5 text-[13px]">
            {[
              ['Modal awal', shift.openingCash],
              ['Penjualan tunai', totals.cashSales],
              ['Refund tunai', -totals.cashRefunds],
              ['Kas masuk', totals.cashIn],
              ['Kas keluar', -totals.cashOut],
            ].map(([label, value]) => (
              <div key={String(label)} className="flex justify-between gap-3">
                <span className="text-muted">{label}</span>
                <span className="font-semibold text-ink/80 tabular-nums">
                  {formatIDR(Number(value))}
                </span>
              </div>
            ))}
            <div className="flex justify-between gap-3 border-t border-dashed border-line pt-1.5">
              <span className="font-bold text-ink/80">Kas seharusnya</span>
              <span className="font-semibold text-ink tabular-nums">
                {formatIDR(expected)}
              </span>
            </div>
          </div>
        </div>

        <label className="block space-y-1.5">
          <span className="text-[14px] font-semibold text-ink/80">
            Uang tunai dihitung
          </span>
          <div className="relative">
            <input
              type="number"
              min={0}
              step={1000}
              value={counted}
              onChange={(event) => setCounted(event.target.value)}
              className="h-12 w-full rounded-xl border border-line bg-surface px-3.5 text-lg font-semibold text-ink tabular-nums outline-none focus:border-primary-400 focus:ring-4 focus:ring-primary-500/10"
              autoFocus
            />
            <span className="absolute top-1/2 right-3.5 -translate-y-1/2 text-xs font-bold text-muted">
              Rp
            </span>
          </div>
        </label>

        <div
          className={cn(
            'flex items-center justify-between gap-3 rounded-xl px-4 py-3',
            difference === 0
              ? 'bg-emerald-50 text-emerald-700'
              : difference > 0
                ? 'bg-sky-50 text-sky-700'
                : 'bg-red-50 text-red-700',
          )}
        >
          <span className="flex items-center gap-1.5 text-xs font-semibold">
            {difference === 0 ? (
              <CheckCircle2 className="size-4" />
            ) : (
              <AlertTriangle className="size-4" />
            )}
            {difference === 0
              ? 'Kas sesuai'
              : difference > 0
                ? 'Kas lebih'
                : 'Kas kurang'}
          </span>
          <span className="text-sm font-semibold tabular-nums">
            {difference === 0 ? formatIDR(0) : `${difference > 0 ? '+' : ''}${formatIDR(difference)}`}
          </span>
        </div>

        {needsNote && (
          <label className="block space-y-1.5">
            <span className="text-[14px] font-semibold text-ink/80">
              Catatan selisih <span className="text-primary-500">*</span>
            </span>
            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              rows={2}
              placeholder="Jelaskan penyebab selisih kas…"
              className="w-full resize-none rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm outline-none focus:border-primary-400 focus:ring-4 focus:ring-primary-500/10"
            />
          </label>
        )}
      </div>
    </Modal>
  )
}
