import {
  Banknote,
  CheckCircle2,
  CreditCard,
  Delete,
  Printer,
  QrCode,
  ShieldCheck,
  Wallet,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'
import { errorMessage } from '../../lib/api'
import { calcTotals, itemCount } from '../../lib/cart'
import { cn } from '../../lib/cn'
import { formatIDR } from '../../lib/format'
import { makeId, paymentLabels } from '../../lib/orders'
import { selectOpenShift, useApp } from '../../store/AppStore'
import type { Order, PaymentMethod } from '../../types'
import { Receipt } from './Receipt'

const methods: { id: PaymentMethod; label: string; icon: typeof Banknote }[] = [
  { id: 'cash', label: 'Tunai', icon: Banknote },
  { id: 'card', label: 'Kartu', icon: CreditCard },
  { id: 'qris', label: 'QRIS', icon: QrCode },
]

const QR_SIZE = 21

function FakeQris() {
  const cells = useMemo(() => {
    const output: boolean[] = []
    for (let y = 0; y < QR_SIZE; y++) {
      for (let x = 0; x < QR_SIZE; x++) {
        const inFinder =
          (x < 7 && y < 7) ||
          (x >= QR_SIZE - 7 && y < 7) ||
          (x < 7 && y >= QR_SIZE - 7)

        if (inFinder) {
          const localX = x >= QR_SIZE - 7 ? x - (QR_SIZE - 7) : x
          const localY = y >= QR_SIZE - 7 ? y - (QR_SIZE - 7) : y
          const ring =
            localX === 0 || localX === 6 || localY === 0 || localY === 6
          const core =
            localX >= 2 && localX <= 4 && localY >= 2 && localY <= 4
          output.push(ring || core)
        } else {
          output.push((x * 13 + y * 7 + x * y * 3) % 7 < 3)
        }
      }
    }
    return output
  }, [])

  return (
    <div className="mx-auto w-40 rounded-xl bg-white p-2 shadow-sm ring-1 ring-slate-200">
      <div
        className="grid gap-[1px]"
        style={{ gridTemplateColumns: `repeat(${QR_SIZE}, minmax(0, 1fr))` }}
      >
        {cells.map((filled, index) => (
          <span
            key={index}
            className={cn(
              'aspect-square rounded-[1px]',
              filled ? 'bg-slate-900' : 'bg-transparent',
            )}
          />
        ))}
      </div>
    </div>
  )
}

function SummaryLine({
  label,
  value,
  tone,
}: {
  label: string
  value: string
  tone?: 'muted' | 'success' | 'danger'
}) {
  return (
    <div className="flex items-center justify-between gap-2 text-xs">
      <span className="text-slate-500">{label}</span>
      <span
        className={cn(
          'font-semibold tabular-nums',
          tone === 'success'
            ? 'text-emerald-600'
            : tone === 'danger'
              ? 'text-red-600'
              : 'text-slate-700',
        )}
      >
        {value}
      </span>
    </div>
  )
}

const keypad = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', '⌫']

export function PaymentModal({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const { state, dispatch, createOrder } = useApp()
  const toast = useToast()
  const { cart, settings } = state
  const openShift = selectOpenShift(state)

  const [method, setMethod] = useState<PaymentMethod>('cash')
  const [tendered, setTendered] = useState('')
  const [step, setStep] = useState<'pay' | 'done'>('pay')
  const [placed, setPlaced] = useState<Order | null>(null)
  const [busy, setBusy] = useState(false)
  const clientIdRef = useRef(makeId())

  const totals = calcTotals(
    cart.lines,
    cart.discountPct,
    settings.taxPct,
    settings.servicePct,
    cart.serviceEnabled,
  )
  const count = itemCount(cart.lines)
  const cashValue = Number(tendered || 0)

  useEffect(() => {
    if (!open) return
    setMethod('cash')
    setTendered('')
    setStep('pay')
    setPlaced(null)
    setBusy(false)
    clientIdRef.current = makeId()
  }, [open])

  const suggestions = useMemo(() => {
    const base = totals.total
    const values = new Set<number>([base])
    for (const step of [50_000, 100_000, 200_000, 500_000]) {
      const rounded = Math.ceil(Math.max(base, 1) / step) * step
      if (rounded > base) values.add(rounded)
    }
    return [...values].sort((a, b) => a - b).slice(0, 4)
  }, [totals.total])

  const pressKey = (key: string) => {
    if (key === '⌫') {
      setTendered((current) => current.slice(0, -1))
      return
    }
    setTendered((current) => {
      const next = `${current}${key}`.replace(/^0+(?=\d)/, '')
      return next.slice(0, 9)
    })
  }

  useEffect(() => {
    if (!open || step !== 'pay' || method !== 'cash') return

    const handleKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return
      }

      if (/^[0-9]$/.test(event.key)) {
        event.preventDefault()
        setTendered((current) => {
          const next = `${current}${event.key}`.replace(/^0+(?=\d)/, '')
          return next.slice(0, 9)
        })
      } else if (event.key === 'Backspace') {
        event.preventDefault()
        setTendered((current) => current.slice(0, -1))
      }
    }

    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [open, step, method])

  const canConfirm =
    Boolean(openShift) &&
    cart.lines.length > 0 &&
    (method !== 'cash' || cashValue >= totals.total)

  const handleConfirm = async () => {
    if (!openShift) {
      toast({
        title: 'Shift belum dibuka',
        description: 'Buka kasir terlebih dahulu sebelum menerima pembayaran.',
        variant: 'error',
      })
      return
    }
    if (!canConfirm || busy) return

    setBusy(true)
    try {
      const order = await createOrder({
        clientId: clientIdRef.current,
        lines: cart.lines.map((line) => ({
          productId: line.productId,
          qty: line.qty,
          note: line.note,
        })),
        discountPct: cart.discountPct,
        serviceEnabled: cart.serviceEnabled,
        method,
        tendered: method === 'cash' ? cashValue : totals.total,
        approvalToken: cart.discountApprovalToken,
      })

      dispatch({ type: 'cart/clear' })
      setPlaced(order)
      setStep('done')
      toast({
        title: 'Pembayaran berhasil',
        description: `${order.number} · ${formatIDR(order.total)}`,
      })
    } catch (caught) {
      toast({
        title: 'Pembayaran gagal',
        description: errorMessage(caught),
        variant: 'error',
      })
    } finally {
      setBusy(false)
    }
  }

  const handleClose = () => {
    if (step === 'done') {
      setStep('pay')
      setPlaced(null)
      setTendered('')
    }
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      size="lg"
      title={step === 'done' ? 'Transaksi Selesai' : 'Pembayaran'}
      description={
        step === 'done'
          ? 'Struk siap dicetak dan transaksi tercatat.'
          : `${count} item · ${formatIDR(totals.total)}`
      }
      footer={
        step === 'pay' ? (
          <div className="flex gap-2">
            <Button variant="secondary" onClick={handleClose} className="flex-1">
              Batal
            </Button>
            <Button
              onClick={() => void handleConfirm()}
              disabled={!canConfirm || busy}
              className="flex-[2]"
            >
              <Wallet className="size-4" />
              {busy ? 'Memproses…' : `Bayar ${formatIDR(totals.total)}`}
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => window.print()}>
              <Printer className="size-4" />
              Cetak Struk
            </Button>
            <Button onClick={handleClose}>Transaksi Baru</Button>
          </div>
        )
      }
    >
      {step === 'done' && placed ? (
        <div className="space-y-4">
          <div className="text-center">
            <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-500">
              <CheckCircle2 className="size-8" />
            </span>
            <p className="mt-3 text-xl font-extrabold tracking-tight text-slate-900">
              {formatIDR(placed.total)}
            </p>
            <p className="text-xs text-slate-500">
              {paymentLabels[placed.method]}
              {placed.method === 'cash' && placed.change > 0
                ? ` · Kembalian ${formatIDR(placed.change)}`
                : ''}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
            <Receipt order={placed} settings={settings} />
          </div>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_240px]">
          <div>
            <div className="grid grid-cols-3 gap-2">
              {methods.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMethod(item.id)}
                  className={cn(
                    'flex flex-col items-center gap-1.5 rounded-xl border py-3 text-xs font-bold transition',
                    method === item.id
                      ? 'border-primary-400 bg-primary-50 text-primary-700 ring-2 ring-primary-500/20'
                      : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:bg-slate-50',
                  )}
                >
                  <item.icon className="size-5" />
                  {item.label}
                </button>
              ))}
            </div>

            {method === 'cash' && (
              <div className="mt-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
                  <p className="text-[11px] font-bold tracking-wide text-slate-400 uppercase">
                    Uang diterima
                  </p>
                  <p
                    className={cn(
                      'mt-0.5 text-2xl font-extrabold tracking-tight tabular-nums',
                      cashValue > 0 ? 'text-slate-900' : 'text-slate-300',
                    )}
                  >
                    {formatIDR(cashValue)}
                  </p>

                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {suggestions.map((value) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setTendered(String(value))}
                        className={cn(
                          'rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition',
                          cashValue === value
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-primary-50 hover:text-primary-700',
                        )}
                      >
                        {value === totals.total
                          ? 'Uang pas'
                          : formatIDR(value)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-2.5 grid grid-cols-3 gap-2">
                  {keypad.map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => pressKey(key)}
                      className="grid h-11 place-items-center rounded-xl border border-slate-200 bg-white text-base font-bold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 active:scale-[0.97]"
                      aria-label={key === '⌫' ? 'Hapus' : `Angka ${key}`}
                    >
                      {key === '⌫' ? <Delete className="size-4" /> : key}
                    </button>
                  ))}
                </div>

                <div className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-xs">
                  {cashValue >= totals.total && totals.total > 0 ? (
                    <div className="flex justify-between font-bold text-emerald-600">
                      <span>Kembalian</span>
                      <span className="tabular-nums">
                        {formatIDR(cashValue - totals.total)}
                      </span>
                    </div>
                  ) : (
                    <div className="flex justify-between font-semibold text-slate-500">
                      <span>Kurang</span>
                      <span className="tabular-nums">
                        {formatIDR(Math.max(totals.total - cashValue, 0))}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {method === 'card' && (
              <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-6 text-center">
                <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-white text-slate-500 shadow-sm">
                  <CreditCard className="size-6" />
                </span>
                <p className="mt-3 text-sm font-bold text-slate-800">
                  Terminal EDC · Simulasi
                </p>
                <p className="mx-auto mt-1 max-w-[260px] text-xs leading-relaxed text-slate-500">
                  Gesek atau tap kartu pada mesin EDC, lalu tekan tombol bayar
                  setelah transaksi disetujui.
                </p>
                <div className="mt-4 flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs">
                  <span className="text-slate-500">Total tagihan</span>
                  <span className="font-extrabold text-slate-900 tabular-nums">
                    {formatIDR(totals.total)}
                  </span>
                </div>
              </div>
            )}

            {method === 'qris' && (
              <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 text-center">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="text-sm font-extrabold tracking-tight text-slate-900">
                    QRIS
                  </span>
                  <span className="text-[10px] font-semibold text-slate-400">
                    Satu QR untuk semua
                  </span>
                </div>
                <div className="mt-3">
                  <FakeQris />
                </div>
                <p className="mt-3 text-lg font-extrabold tracking-tight text-slate-900 tabular-nums">
                  {formatIDR(totals.total)}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                  Scan dengan aplikasi e-wallet atau m-banking, lalu konfirmasi
                  setelah pembayaran tampil di sistem.
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3 rounded-2xl bg-slate-50 p-4">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                Ringkasan
              </p>
              <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-slate-500 ring-1 ring-slate-200 ring-inset">
                {count} item
              </span>
            </div>

            <div className="max-h-40 space-y-1.5 overflow-y-auto border-y border-dashed border-slate-200 py-2">
              {cart.lines.map((line) => (
                <div
                  key={line.id}
                  className="flex justify-between gap-2 text-[11px]"
                >
                  <span className="truncate text-slate-500">
                    {line.qty}× {line.name}
                  </span>
                  <span className="shrink-0 font-semibold text-slate-700 tabular-nums">
                    {formatIDR(line.price * line.qty)}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-1.5">
              <SummaryLine
                label="Subtotal"
                value={formatIDR(totals.subtotal)}
              />
              {totals.discount > 0 && (
                <SummaryLine
                  label={`Diskon ${cart.discountPct}%`}
                  value={`-${formatIDR(totals.discount)}`}
                  tone="success"
                />
              )}
              {totals.service > 0 && (
                <SummaryLine
                  label={`Service ${settings.servicePct}%`}
                  value={formatIDR(totals.service)}
                />
              )}
              <SummaryLine
                label={`Pajak ${settings.taxPct}%`}
                value={formatIDR(totals.tax)}
              />
              {totals.rounding !== 0 && (
                <SummaryLine
                  label="Pembulatan"
                  value={formatIDR(totals.rounding)}
                />
              )}
            </div>

            <div className="mt-auto border-t border-dashed border-slate-300 pt-2.5">
              <div className="flex items-end justify-between">
                <span className="text-xs font-bold text-slate-500">Total</span>
                <span className="text-xl font-extrabold tracking-tight text-slate-900 tabular-nums">
                  {formatIDR(totals.total)}
                </span>
              </div>
              <p className="mt-1.5 flex items-center gap-1 text-[10px] text-slate-400">
                <ShieldCheck className="size-3" />
                Transaksi tersimpan otomatis
              </p>
            </div>
          </div>
        </div>
      )}
    </Modal>
  )
}
