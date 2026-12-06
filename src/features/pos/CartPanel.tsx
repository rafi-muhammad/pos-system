import {
  Check,
  LockKeyhole,
  Minus,
  Plus,
  ShoppingBasket,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { ProductThumb } from '../../components/ui/ProductThumb'
import { Switch } from '../../components/ui/Switch'
import { useOwnerApproval } from '../auth/OwnerApprovalProvider'
import { calcTotals, itemCount } from '../../lib/cart'
import { cn } from '../../lib/cn'
import { formatIDR } from '../../lib/format'
import { selectCurrentUser, useApp } from '../../store/AppStore'

const discountPresets = [0, 5, 10, 20]

function SummaryRow({
  label,
  value,
  negative,
  strong,
}: {
  label: string
  value: string
  negative?: boolean
  strong?: boolean
}) {
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3 text-[13px]',
        strong ? 'font-semibold text-ink' : 'text-muted',
      )}
    >
      <span>{label}</span>
      <span
        className={cn(
          'font-display text-base tabular-nums',
          negative ? 'text-emerald-700' : strong ? 'text-ink' : 'text-ink/80',
        )}
      >
        {value}
      </span>
    </div>
  )
}

export function CartPanel({
  onPay,
  hideHeader = false,
}: {
  onPay: () => void
  hideHeader?: boolean
}) {
  const { state, dispatch } = useApp()
  const approval = useOwnerApproval()
  const role = selectCurrentUser(state)?.role
  const { cart, settings } = state
  const limit = settings.cashierDiscountLimitPct
  const [editingNote, setEditingNote] = useState<string | null>(null)
  const [noteDraft, setNoteDraft] = useState('')
  const [customDiscount, setCustomDiscount] = useState(
    cart.discountPct ? String(cart.discountPct) : '',
  )

  useEffect(() => {
    setCustomDiscount(cart.discountPct ? String(cart.discountPct) : '')
  }, [cart.discountPct])

  const applyDiscount = async (raw: number) => {
    const pct = Math.min(Math.max(Math.round(raw) || 0, 0), 100)

    if (role === 'kasir' && pct > limit) {
      const token = await approval({
        title: 'Otorisasi diskon',
        description: `Diskon ${pct}% melebihi batas kasir ${limit}%. Minta owner memasukkan PIN untuk menyetujui diskon ini.`,
        summary: `Diskon ${pct}% melebihi batas kasir ${limit}%`,
        purpose: 'discount_override',
        payload: { discountPct: pct },
        actionLabel: 'Setujui diskon',
      })
      if (!token) {
        setCustomDiscount(cart.discountPct ? String(cart.discountPct) : '')
        return
      }
      dispatch({ type: 'cart/discount', pct, approvalToken: token })
      return
    }

    dispatch({ type: 'cart/discount', pct })
  }

  const totals = calcTotals(
    cart.lines,
    cart.discountPct,
    settings.taxPct,
    settings.servicePct,
    cart.serviceEnabled,
  )
  const count = itemCount(cart.lines)

  const startNote = (productId: string, current?: string) => {
    setEditingNote(productId)
    setNoteDraft(current ?? '')
  }

  const commitNote = (productId: string) => {
    dispatch({ type: 'cart/note', productId, note: noteDraft })
    setEditingNote(null)
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      {!hideHeader && (
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold text-ink">Pesanan</h2>
            <p className="text-xs text-muted">
              {count > 0 ? `${count} item` : 'Belum ada item'}
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => dispatch({ type: 'cart/clear' })}
            disabled={cart.lines.length === 0}
          >
            <Trash2 className="size-3.5" />
            Kosongkan
          </Button>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
        {cart.lines.length === 0 ? (
          <EmptyState
            icon={<ShoppingBasket className="size-5" />}
            title="Keranjang masih kosong"
            description="Pilih menu di sebelah kiri untuk mulai membuat pesanan."
            className="h-full py-16"
          />
        ) : (
          <ul className="divide-y divide-line">
            {cart.lines.map((line) => (
              <li key={line.id} className="flex gap-2.5 py-3 first:pt-0">
                <ProductThumb
                  imageId={line.imageId}
                  emoji={line.emoji}
                  alt={line.name}
                  className="size-9 shrink-0 rounded-control text-lg"
                />

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[13px] leading-snug font-medium text-ink">
                      {line.name}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        dispatch({
                          type: 'cart/remove',
                          productId: line.productId,
                        })
                      }
                      className="-mt-1 -mr-1 grid size-7 place-items-center rounded-control text-muted transition-colors hover:bg-red-50 hover:text-red-700"
                      aria-label={`Hapus ${line.name}`}
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                  <p className="mt-0.5 font-display text-sm text-muted tabular-nums">
                    {formatIDR(line.price)}
                  </p>

                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          dispatch({
                            type: 'cart/decrement',
                            productId: line.productId,
                          })
                        }
                        className="grid size-7 place-items-center rounded-control border border-line bg-surface text-muted transition-colors hover:border-ink/30 hover:text-ink"
                        aria-label="Kurangi jumlah"
                      >
                        <Minus className="size-3.5" />
                      </button>
                      <span className="w-6 text-center text-[13px] font-semibold text-ink tabular-nums">
                        {line.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          dispatch({
                            type: 'cart/increment',
                            productId: line.productId,
                          })
                        }
                        className="grid size-7 place-items-center rounded-control border border-line bg-surface text-muted transition-colors hover:border-ink/30 hover:text-ink"
                        aria-label="Tambah jumlah"
                      >
                        <Plus className="size-3.5" />
                      </button>
                    </div>
                    <span className="font-display text-base font-semibold text-ink tabular-nums">
                      {formatIDR(line.price * line.qty)}
                    </span>
                  </div>

                  {editingNote === line.productId ? (
                    <div className="mt-2 flex items-center gap-1">
                      <input
                        autoFocus
                        value={noteDraft}
                        onChange={(event) => setNoteDraft(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') {
                            commitNote(line.productId)
                          }
                          if (event.key === 'Escape') setEditingNote(null)
                        }}
                        placeholder="Contoh: tanpa sambal"
                        maxLength={60}
                        className="h-8 min-w-0 flex-1 rounded-control border border-primary-300 bg-surface px-2 text-xs outline-none focus:ring-2 focus:ring-primary-500/20"
                      />
                      <button
                        type="button"
                        onClick={() => commitNote(line.productId)}
                        className="grid size-8 shrink-0 place-items-center rounded-control bg-primary-500 text-white"
                        aria-label="Simpan catatan"
                      >
                        <Check className="size-3.5" />
                      </button>
                    </div>
                  ) : line.note ? (
                    <button
                      type="button"
                      onClick={() => startNote(line.productId, line.note)}
                      className="mt-1.5 inline-flex max-w-full items-center gap-1 rounded-control bg-amber-50 px-1.5 py-0.5 text-xs text-amber-800"
                    >
                      <StickyNote className="size-3 shrink-0" />
                      <span className="truncate">{line.note}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => startNote(line.productId)}
                      className="mt-1 inline-flex items-center gap-1 text-xs text-muted transition-colors hover:text-primary-700"
                    >
                      <StickyNote className="size-3" />
                      Tambah catatan
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="shrink-0 border-t border-line bg-paper/50 px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-medium text-muted">Diskon</span>
          <div className="flex items-center gap-1">
            {discountPresets.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => void applyDiscount(preset)}
                className={cn(
                  'flex h-7 items-center gap-1 rounded-control px-2 text-xs font-medium transition-colors',
                  cart.discountPct === preset
                    ? 'bg-ink text-surface'
                    : 'border border-line bg-surface text-muted hover:border-ink/30 hover:text-ink',
                )}
              >
                {preset}%
                {role === 'kasir' && preset > limit && (
                  <LockKeyhole
                    className={cn(
                      'size-2.5',
                      cart.discountPct === preset
                        ? 'text-surface/80'
                        : 'text-amber-600',
                    )}
                  />
                )}
              </button>
            ))}
            <div className="relative">
              <input
                type="number"
                min={0}
                max={100}
                value={customDiscount}
                placeholder="0"
                onChange={(event) => setCustomDiscount(event.target.value)}
                onBlur={() => void applyDiscount(Number(customDiscount || 0))}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.currentTarget.blur()
                  }
                }}
                aria-label="Diskon persen"
                className="h-7 w-14 rounded-control border border-line bg-surface pr-4 pl-2 text-right text-xs font-medium text-ink outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15"
              />
              <span className="pointer-events-none absolute top-1/2 right-1.5 -translate-y-1/2 text-xs text-muted">
                %
              </span>
            </div>
          </div>
        </div>

        {role === 'kasir' && (
          <p className="mt-1.5 flex items-center gap-1 text-xs text-muted">
            <LockKeyhole className="size-3" />
            Diskon di atas {limit}% membutuhkan PIN owner.
          </p>
        )}

        <div className="mt-2.5 flex items-center justify-between gap-3">
          <span className="text-xs font-medium text-muted">
            Service {settings.servicePct}%
          </span>
          <Switch
            checked={cart.serviceEnabled}
            onChange={(enabled) => dispatch({ type: 'cart/service', enabled })}
            label="Biaya service"
          />
        </div>

        <div className="mt-3 space-y-1.5 border-t border-dashed border-line pt-3">
          <SummaryRow label="Subtotal" value={formatIDR(totals.subtotal)} />
          {totals.discount > 0 && (
            <SummaryRow
              label={`Diskon ${cart.discountPct}%`}
              value={`-${formatIDR(totals.discount)}`}
              negative
            />
          )}
          {totals.service > 0 && (
            <SummaryRow
              label={`Service ${settings.servicePct}%`}
              value={formatIDR(totals.service)}
            />
          )}
          <SummaryRow
            label={`Pajak ${settings.taxPct}%`}
            value={formatIDR(totals.tax)}
          />
          {totals.rounding !== 0 && (
            <SummaryRow label="Pembulatan" value={formatIDR(totals.rounding)} />
          )}
        </div>

        <div className="mt-3 flex items-end justify-between gap-3 border-t border-line pt-3">
          <div>
            <p className="text-xs text-muted">Total</p>
            <p className="font-display text-3xl leading-none font-semibold text-ink tabular-nums">
              {formatIDR(totals.total)}
            </p>
          </div>
          <Button
            size="lg"
            onClick={onPay}
            disabled={cart.lines.length === 0}
            className="min-w-[120px]"
          >
            Bayar
            <span className="hidden rounded-control bg-surface/15 px-1.5 py-0.5 text-xs font-medium sm:inline">
              F2
            </span>
          </Button>
        </div>
      </div>
    </div>
  )
}
