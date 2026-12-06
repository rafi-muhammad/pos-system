import type { Order, Settings } from '../../types'
import { formatDateTime, formatIDR } from '../../lib/format'
import { paymentLabels } from '../../lib/orders'

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-slate-500">{label}</span>
      <span className="text-right font-medium text-slate-700">{value}</span>
    </div>
  )
}

function Divider() {
  return <div className="my-2.5 border-t border-dashed border-slate-300" />
}

export function Receipt({ order, settings }: { order: Order; settings: Settings }) {
  return (
    <div
      id="receipt-print"
      className="mx-auto w-full max-w-[300px] rounded-2xl bg-white px-5 py-6 font-mono text-[11px] leading-relaxed text-slate-800"
    >
      <div className="text-center">
        <p className="text-sm font-extrabold tracking-wide text-slate-900 uppercase">
          {settings.storeName}
        </p>
        <p className="text-[10px] text-slate-500">{settings.tagline}</p>
        <p className="mt-1 text-[10px] text-slate-500">{settings.address}</p>
        <p className="text-[10px] text-slate-500">Telp {settings.phone}</p>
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
              <p className="font-semibold text-slate-800">{line.name}</p>
              <p className="text-[10px] text-slate-500">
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

      <div className="flex justify-between text-[13px] font-extrabold text-slate-900">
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
        <div className="mt-3 rounded border border-red-300 px-2 py-1 text-center text-[10px] font-bold tracking-widest text-red-600 uppercase">
          Dibatalkan / Refund
        </div>
      )}

      <Divider />

      <div className="text-center text-[10px] text-slate-500">
        <p className="font-semibold text-slate-700">
          Terima kasih atas kunjungan Anda!
        </p>
        <p>Simpan struk ini sebagai bukti pembayaran.</p>
        <p className="mt-2 tracking-[0.3em] text-slate-400">***</p>
        <p className="mt-1 text-[9px] text-slate-400">
          Powered by Warung POS
        </p>
      </div>
    </div>
  )
}
