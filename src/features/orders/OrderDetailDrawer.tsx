import { LockKeyhole, Printer, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { Drawer } from '../../components/ui/Drawer'
import { ProductThumb } from '../../components/ui/ProductThumb'
import { useToast } from '../../components/ui/Toast'
import { errorMessage } from '../../lib/api'
import { formatDateTime, formatIDR } from '../../lib/format'
import { paymentLabels } from '../../lib/orders'
import { selectCurrentUser, useApp } from '../../store/AppStore'
import type { Order } from '../../types'
import { useOwnerApproval } from '../auth/OwnerApprovalProvider'
import { Receipt } from '../pos/Receipt'

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5 text-[14px]">
      <span className="text-muted">{label}</span>
      <span className="font-semibold text-ink">{value}</span>
    </div>
  )
}

export function OrderDetailDrawer({
  order,
  onClose,
}: {
  order: Order | null
  onClose: () => void
}) {
  const { state, refundOrder } = useApp()
  const toast = useToast()
  const approval = useOwnerApproval()
  const user = selectCurrentUser(state)
  const needsApproval = user?.role !== 'owner'
  const [refundOpen, setRefundOpen] = useState(false)

  const refund = async () => {
    if (!order) return
    try {
      let token: string | undefined
      if (needsApproval) {
        const approved = await approval({
          title: 'Otorisasi Refund',
          description: `Refund ${order.number} sebesar ${formatIDR(order.total)} membutuhkan persetujuan owner. Minta owner memasukkan PIN.`,
          summary: `Refund ${order.number} · ${formatIDR(order.total)}`,
          purpose: 'order_refund',
          payload: { orderId: order.id, amount: order.total },
          actionLabel: 'Setujui Refund',
        })
        if (!approved) {
          setRefundOpen(false)
          return
        }
        token = approved
      }

      await refundOrder(order.id, `Refund ${order.number}`, token)
      toast({
        title: 'Transaksi direfund',
        description: `${order.number} · ${formatIDR(order.total)} dikembalikan.`,
        variant: 'info',
      })
      setRefundOpen(false)
    } catch (caught) {
      toast({
        title: 'Refund gagal',
        description: errorMessage(caught),
        variant: 'error',
      })
    }
  }

  return (
    <>
      <Drawer
        open={Boolean(order)}
        onClose={onClose}
        title={order?.number ?? 'Detail transaksi'}
        description={order ? formatDateTime(order.createdAt) : undefined}
        footer={
          order ? (
            <div className="flex gap-2">
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => window.print()}
              >
                <Printer className="size-4" />
                Cetak Ulang
              </Button>
              <Button
                variant="danger"
                className="flex-1"
                disabled={order.status === 'refunded'}
                onClick={() => setRefundOpen(true)}
              >
                {needsApproval ? (
                  <LockKeyhole className="size-4" />
                ) : (
                  <RotateCcw className="size-4" />
                )}
                Refund
              </Button>
            </div>
          ) : undefined
        }
      >
        {order && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant={order.status === 'paid' ? 'success' : 'danger'}
              >
                {order.status === 'paid' ? 'Lunas' : 'Refund'}
              </Badge>
              <Badge variant="primary">{paymentLabels[order.method]}</Badge>
              <Badge variant="neutral">
                {order.lines.reduce((sum, line) => sum + line.qty, 0)} item
              </Badge>
            </div>

            <div className="divide-y divide-line rounded-2xl border border-line px-4 py-2">
              <DetailRow label="Kasir" value={order.cashier} />
              <DetailRow
                label="Metode"
                value={paymentLabels[order.method]}
              />
              <DetailRow label="Subtotal" value={formatIDR(order.subtotal)} />
              {order.discount > 0 && (
                <DetailRow
                  label={`Diskon ${order.discountPct}%`}
                  value={`-${formatIDR(order.discount)}`}
                />
              )}
              {order.service > 0 && (
                <DetailRow
                  label={`Service ${order.servicePct}%`}
                  value={formatIDR(order.service)}
                />
              )}
              <DetailRow
                label={`Pajak ${order.taxPct}%`}
                value={formatIDR(order.tax)}
              />
              {order.rounding !== 0 && (
                <DetailRow
                  label="Pembulatan"
                  value={formatIDR(order.rounding)}
                />
              )}
              <div className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-sm font-bold text-ink">Total</span>
                <span className="text-lg font-semibold text-primary-600 tabular-nums">
                  {formatIDR(order.total)}
                </span>
              </div>
              {order.method === 'cash' && (
                <>
                  <DetailRow
                    label="Tunai"
                    value={formatIDR(order.tendered)}
                  />
                  <DetailRow
                    label="Kembalian"
                    value={formatIDR(order.change)}
                  />
                </>
              )}
            </div>

            <div>
              <p className="mb-2 text-[12px] font-bold tracking-wider text-muted uppercase">
                Item pesanan
              </p>
              <ul className="space-y-2">
                {order.lines.map((line, index) => (
                  <li
                    key={`${line.productId}-${index}`}
                    className="flex items-start gap-3 rounded-xl border border-line/80 bg-surface p-2.5"
                  >
                    <ProductThumb
                      imageId={line.imageId}
                      emoji={line.emoji}
                      alt={line.name}
                      className="size-9 shrink-0 rounded-lg text-base"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] font-bold text-ink">
                        {line.name}
                      </p>
                      <p className="text-[12px] text-muted">
                        {line.qty} × {formatIDR(line.price)}
                        {line.note ? ` · ${line.note}` : ''}
                      </p>
                    </div>
                    <span className="shrink-0 text-[14px] font-bold text-ink tabular-nums">
                      {formatIDR(line.price * line.qty)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="mb-2 text-[12px] font-bold tracking-wider text-muted uppercase">
                Pratinjau struk
              </p>
              <div className="rounded-2xl border border-line bg-paper p-3">
                <Receipt order={order} settings={state.settings} />
              </div>
            </div>
          </div>
        )}
      </Drawer>

      {order && (
        <ConfirmDialog
          open={refundOpen}
          onClose={() => setRefundOpen(false)}
          onConfirm={() => void refund()}
          title="Refund transaksi ini?"
          description={
            <>
              Dana sebesar{' '}
              <strong className="text-ink/80">
                {formatIDR(order.total)}
              </strong>{' '}
              akan dikembalikan dan stok produk dipulihkan. Tindakan ini tidak
              dapat dibatalkan.
              {needsApproval &&
                ' Refund kasir memerlukan PIN owner sebelum diproses.'}
            </>
          }
          confirmLabel={needsApproval ? 'Lanjut Minta PIN' : 'Proses Refund'}
        />
      )}
    </>
  )
}
