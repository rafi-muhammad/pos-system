import type { Order, Settings } from '../../types'
import { formatDateTime, formatIDR } from '../../lib/format'
import { paymentLabels } from '../../lib/orders'

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-muted">{label}</span>
      <span className="text-right font-medium text-ink/80">{value}</span>
    </div>
  )
}

function Divider() {
  return <div className="my-2.5 border-t border-dashed border-line" />
}

export function Receipt({ order, settings }: { order: Order; settings: Settings }) {
  return (
    <div
      id="receipt-print"
      className="mx-auto w-full max-w-[300px] rounded-2xl bg-surface px-5 py-6 font-mono text-[12px] leading-relaxed text-ink"
    >
      <div className="text-center">
        <p className="text-sm font-semibold tracking-wide text-ink uppercase">
          {settings.storeName}
        </p>
        <p className="text-[11px] text-muted">{settings.tagline}</p>
        <p className="mt-1 text-[11px] text-muted">{settings.address}</p>
        <p className="text-[11px] text-muted">Telp {settings.phone}</p>
      </div>

      <Divider />

      <div className="space-y-0.5">
        <Row label="No. Struk" value={order.number} />
        <Row label="Waktu" value={formatDateTime(order.createdAt)} />
        <Row label="Kasir" value={order.cashier} />
        <Row label="Pembayaran" value={paymentLabels[order.method]} />
      </div>

      <Divider />

      <div className="space-y-1.5">
        {order.lines.map((line) => (
          <div key={`${line.productId}-${line.name}`} className="flex justify-between gap-2">
            <div className="min-w-0">
              <p className="font-semibold text-ink">{line.name}</p>
              <p className="text-[11px] text-muted">
                {line.qty} × {formatIDR(line.price)}
                {line.note ? ` · ${line.note}` : ''}
              </p>
            </div>
            <span className="shrink-0 font-medium">
              {formatIDR(line.price * line.qty)}
            </span>
          </div>
        ))}
      </div>

      <Divider />

      <div className="space-y-0.5">
        <Row label="Subtotal" value={formatIDR(order.subtotal)} />
        {order.discount > 0 && (
          <Row
            label={`Diskon (${order.discountPct}%)`}
            value={`-${formatIDR(order.discount)}`}
          />
        )}
        {order.service > 0 && (
          <Row
            label={`Service (${order.servicePct}%)`}
            value={formatIDR(order.service)}
          />
        )}
        <Row label={`Pajak (${order.taxPct}%)`} value={formatIDR(order.tax)} />
        {order.rounding !== 0 && (
          <Row label="Pembulatan" value={formatIDR(order.rounding)} />
        )}
      </div>

      <Divider />

      <div className="flex justify-between text-[14px] font-semibold text-ink">
        <span>TOTAL</span>
        <span>{formatIDR(order.total)}</span>
      </div>

      {order.method === 'cash' && (
        <div className="mt-1 space-y-0.5">
          <Row label="Tunai" value={formatIDR(order.tendered)} />
          <Row label="Kembali" value={formatIDR(order.change)} />
        </div>
      )}

      {order.status === 'refunded' && (
        <div className="mt-3 rounded border border-red-300 px-2 py-1 text-center text-[11px] font-bold tracking-widest text-red-600 uppercase">
          Dibatalkan / Refund
        </div>
      )}

      <Divider />

      <div className="text-center text-[11px] text-muted">
        <p className="font-semibold text-ink/80">
          Terima kasih atas kunjungan Anda!
        </p>
        <p>Simpan struk ini sebagai bukti pembayaran.</p>
        <p className="mt-2 tracking-[0.3em] text-muted">***</p>
        <p className="mt-1 text-[10px] text-muted">
          Powered by Warung POS
        </p>
      </div>
    </div>
  )
}
