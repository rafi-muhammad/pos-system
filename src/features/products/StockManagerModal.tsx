import { useEffect, useState } from 'react'
import {
  ArrowDownToLine,
  ClipboardCheck,
  History,
  Loader2,
  PackageCheck,
  Save,
} from 'lucide-react'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Field, Input } from '../../components/ui/Input'
import { Modal } from '../../components/ui/Modal'
import { ProductThumb } from '../../components/ui/ProductThumb'
import { useToast } from '../../components/ui/Toast'
import { api, errorMessage } from '../../lib/api'
import { cn } from '../../lib/cn'
import { formatDateTime, formatIDR, formatNumber } from '../../lib/format'
import { useApp } from '../../store/AppStore'
import type { Product, StockMovement, StockMovementType } from '../../types'

type Tab = 'restock' | 'opname' | 'history'

const movementLabels: Record<
  StockMovementType,
  { label: string; variant: 'neutral' | 'primary' | 'success' | 'warning' | 'danger' }
> = {
  initial: { label: 'Stok awal', variant: 'neutral' },
  sale: { label: 'Penjualan', variant: 'primary' },
  refund: { label: 'Refund', variant: 'warning' },
  restock: { label: 'Stok masuk', variant: 'success' },
  adjustment: { label: 'Penyesuaian', variant: 'danger' },
}

export function StockManagerModal({
  open,
  onClose,
  product,
}: {
  open: boolean
  onClose: () => void
  product: Product | null
}) {
  const { state, receiveStock, adjustStock } = useApp()
  const toast = useToast()
  const current = state.products.find((item) => item.id === product?.id) ?? product
  const [tab, setTab] = useState<Tab>('restock')
  const [qty, setQty] = useState('')
  const [unitCost, setUnitCost] = useState('')
  const [supplier, setSupplier] = useState('')
  const [note, setNote] = useState('')
  const [counted, setCounted] = useState('')
  const [opnameNote, setOpnameNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [history, setHistory] = useState<StockMovement[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState('')

  useEffect(() => {
    if (!open || !product) return
    setTab('restock')
    setQty('')
    setUnitCost(String(product.cost))
    setSupplier('')
    setNote('')
    setCounted(String(product.stock))
    setOpnameNote('')
    setBusy(false)
    setHistory([])
    setHistoryError('')

    let active = true
    setHistoryLoading(true)
    void api
      .listStockMovements(product.id)
      .then((result) => {
        if (active) setHistory(result.movements)
      })
      .catch((caught: unknown) => {
        if (active) setHistoryError(errorMessage(caught))
      })
      .finally(() => {
        if (active) setHistoryLoading(false)
      })
    return () => {
      active = false
    }
  }, [open, product])

  if (!current) return null

  const qtyValue = Number(qty)
  const unitCostValue = unitCost.trim() === '' ? undefined : Number(unitCost)
  const countedValue = Number(counted)
  const delta = countedValue - current.stock
  const restockInvalid = !Number.isInteger(qtyValue) || qtyValue <= 0
  const unitCostInvalid =
    unitCostValue !== undefined &&
    (!Number.isInteger(unitCostValue) || unitCostValue < 0)
  const opnameInvalid =
    !Number.isInteger(countedValue) ||
    countedValue < 0 ||
    delta === 0 ||
    opnameNote.trim().length === 0

  const submitRestock = async () => {
    if (restockInvalid || unitCostInvalid) return
    setBusy(true)
    try {
      await receiveStock(current.id, {
        qty: qtyValue,
        unitCost: unitCostValue,
        supplier: supplier.trim() || undefined,
        note: note.trim() || undefined,
      })
      toast({
        title: 'Stok masuk dicatat',
        description: `${current.name} +${formatNumber(qtyValue)} pcs.`,
        variant: 'success',
      })
      onClose()
    } catch (caught) {
      toast({
        title: 'Gagal mencatat stok masuk',
        description: errorMessage(caught),
        variant: 'error',
      })
    } finally {
      setBusy(false)
    }
  }

  const submitOpname = async () => {
    if (opnameInvalid) return
    setBusy(true)
    try {
      await adjustStock(current.id, {
        countedStock: countedValue,
        note: opnameNote.trim(),
      })
      toast({
        title: 'Stok opname disimpan',
        description: `${current.name}: ${formatNumber(current.stock)} → ${formatNumber(countedValue)} pcs.`,
        variant: 'success',
      })
      onClose()
    } catch (caught) {
      toast({
        title: 'Gagal menyimpan stok opname',
        description: errorMessage(caught),
        variant: 'error',
      })
    } finally {
      setBusy(false)
    }
  }

  const footer =
    tab === 'history' ? (
      <Button variant="secondary" className="w-full" onClick={onClose}>
        Tutup
      </Button>
    ) : (
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose} disabled={busy}>
          Batal
        </Button>
        <Button
          onClick={() =>
            void (tab === 'restock' ? submitRestock() : submitOpname())
          }
          disabled={busy || (tab === 'restock' ? restockInvalid || unitCostInvalid : opnameInvalid)}
        >
          {busy ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Save className="size-4" />
          )}
          {tab === 'restock' ? 'Catat Stok Masuk' : 'Simpan Opname'}
        </Button>
      </div>
    )

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Kelola stok"
      description={
        <>
          {current.name} · <span className="font-mono">{current.sku}</span>
        </>
      }
      footer={footer}
    >
      <div className="space-y-5">
        <div className="flex items-center gap-3 rounded-2xl border border-line bg-paper/60 p-3">
          <ProductThumb
            imageId={current.imageId}
            emoji={current.emoji}
            alt={current.name}
            className="size-11 shrink-0 rounded-xl text-lg"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-semibold text-muted">Stok saat ini</p>
            <p className="text-lg font-bold tracking-tight text-ink tabular-nums">
              {formatNumber(current.stock)} pcs
            </p>
          </div>
          <div className="text-right">
            <p className="text-[12px] font-semibold text-muted">Harga modal</p>
            <p className="text-sm font-bold text-ink tabular-nums">
              {formatIDR(current.cost)}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1 rounded-xl border border-line bg-paper p-1">
          {(
            [
              { id: 'restock', label: 'Stok masuk', icon: ArrowDownToLine },
              { id: 'opname', label: 'Opname', icon: ClipboardCheck },
              { id: 'history', label: 'Riwayat', icon: History },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                'flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[13px] font-bold transition',
                tab === item.id
                  ? 'bg-surface text-ink shadow-sm'
                  : 'text-muted hover:text-ink',
              )}
            >
              <item.icon className="size-4" />
              {item.label}
            </button>
          ))}
        </div>

        {tab === 'restock' && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Jumlah masuk" required hint="Dalam pcs / unit.">
                <Input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  value={qty}
                  onChange={(event) => setQty(event.target.value)}
                  placeholder="10"
                />
              </Field>
              <Field
                label="Harga beli per unit"
                hint="Kosongkan bila harga modal tidak berubah."
              >
                <Input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={unitCost}
                  onChange={(event) => setUnitCost(event.target.value)}
                  trailing="Rp"
                />
              </Field>
            </div>
            <Field label="Supplier" hint="Opsional, untuk catatan pembelian.">
              <Input
                value={supplier}
                onChange={(event) => setSupplier(event.target.value)}
                placeholder="Pasar, distributor, atau nama supplier"
                maxLength={120}
              />
            </Field>
            <Field label="Catatan" hint="Opsional, misalnya nomor nota pembelian.">
              <Input
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Contoh: nota #021, pembelian sayur"
                maxLength={300}
              />
            </Field>

            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-[13px] font-semibold text-emerald-700">
              <PackageCheck className="size-4 shrink-0" />
              Stok setelah dicatat: {formatNumber(current.stock)} →{' '}
              {restockInvalid
                ? '—'
                : formatNumber(current.stock + qtyValue)}{' '}
              pcs
            </div>
          </div>
        )}

        {tab === 'opname' && (
          <div className="space-y-4">
            <Field
              label="Stok fisik hasil hitung"
              required
              hint="Masukkan jumlah yang benar-benar ada di rak atau gudang."
            >
              <Input
                type="number"
                inputMode="numeric"
                min={0}
                value={counted}
                onChange={(event) => setCounted(event.target.value)}
                placeholder={String(current.stock)}
              />
            </Field>

            <div
              className={cn(
                'flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-[13px] font-semibold',
                delta === 0
                  ? 'bg-paper text-muted'
                  : delta > 0
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-amber-50 text-amber-700',
              )}
            >
              <ClipboardCheck className="size-4 shrink-0" />
              {delta === 0
                ? 'Stok fisik sama dengan stok sistem.'
                : delta > 0
                  ? `Selisih lebih ${formatNumber(delta)} pcs.`
                  : `Selisih kurang ${formatNumber(Math.abs(delta))} pcs.`}
            </div>

            <Field
              label="Alasan / catatan"
              required
              hint="Wajib diisi agar selisih stok dapat ditelusuri."
            >
              <Input
                value={opnameNote}
                onChange={(event) => setOpnameNote(event.target.value)}
                placeholder="Contoh: barang rusak, tumpah, atau salah hitung"
                maxLength={300}
              />
            </Field>
          </div>
        )}

        {tab === 'history' && (
          <div className="space-y-2">
            {historyLoading ? (
              <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted">
                <Loader2 className="size-4 animate-spin" />
                Memuat riwayat…
              </div>
            ) : historyError ? (
              <p className="rounded-xl bg-red-50 px-3.5 py-3 text-sm text-red-600">
                {historyError}
              </p>
            ) : history.length === 0 ? (
              <p className="rounded-xl border border-line bg-paper/60 px-3.5 py-6 text-center text-sm text-muted">
                Belum ada pergerakan stok untuk produk ini.
              </p>
            ) : (
              <ul className="divide-y divide-line rounded-xl border border-line">
                {history.map((movement) => {
                  const info = movementLabels[movement.type]
                  return (
                    <li
                      key={movement.id}
                      className="flex items-start gap-3 px-4 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant={info.variant}>{info.label}</Badge>
                          <span
                            className={cn(
                              'text-[13px] font-bold tabular-nums',
                              movement.qtyDelta > 0
                                ? 'text-emerald-600'
                                : 'text-red-500',
                            )}
                          >
                            {movement.qtyDelta > 0 ? '+' : ''}
                            {formatNumber(movement.qtyDelta)} pcs
                          </span>
                        </div>
                        {movement.note && (
                          <p className="mt-1 text-[13px] leading-relaxed text-ink/80">
                            {movement.note}
                          </p>
                        )}
                        <p className="mt-0.5 text-[11px] text-muted">
                          {movement.actorName} · {formatDateTime(movement.at)}
                        </p>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )}
      </div>
    </Modal>
  )
}
