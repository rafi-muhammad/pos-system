import { formatDateTime, formatIDR } from '../../lib/format'
import { computeShiftTotals } from '../../lib/shift'
import type { CashMovement, Order, Settings, Shift } from '../../types'

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div
      className={
        strong
          ? 'flex justify-between gap-3 text-[13px] font-extrabold text-slate-900'
          : 'flex justify-between gap-3'
      }
    >
      <span className={strong ? '' : 'text-slate-500'}>{label}</span>
      <span className="text-right font-medium tabular-nums">{value}</span>
    </div>
  )
}

function Divider() {
  return <div className="my-2.5 border-t border-dashed border-slate-300" />
}

export function ShiftReport({
  shift,
  settings,
  orders,
  movements,
}: {
  shift: Shift
  settings: Settings
  orders: Order[]
  movements: CashMovement[]
}) {
  const totals = shift.totals ?? computeShiftTotals(shift.id, orders, movements)

  return (
    <div
      id="shift-print"
      className="mx-auto w-full max-w-[330px] rounded-2xl bg-white px-5 py-6 font-mono text-[11px] leading-relaxed text-slate-800"
    >
      <div className="text-center">
        <p className="text-sm font-extrabold tracking-wide text-slate-900 uppercase">
          {settings.storeName}
        </p>
        <p className="text-[10px] text-slate-500">{settings.address}</p>
        <p className="text-[10px] text-slate-500">Telp {settings.phone}</p>
      </div>

      <Divider />

      <div className="text-center">
        <p className="text-[12px] font-extrabold tracking-widest text-slate-900 uppercase">
          Laporan Tutup Kasir
        </p>
        <p className="text-[10px] text-slate-500">Z-Report · {shift.code}</p>
      </div>

      <Divider />

      <div className="space-y-0.5">
        <Row label="Kasir" value={shift.cashierName} />
        <Row label="Buka" value={formatDateTime(shift.openedAt)} />
        <Row
          label="Tutup"
          value={shift.closedAt ? formatDateTime(shift.closedAt) : 'Masih berjalan'}
        />
        <Row label="Transaksi" value={`${totals.orderCount} pesanan`} />
      </div>

      <Divider />

      <div className="space-y-0.5">
        <Row label="Tunai" value={formatIDR(totals.cashSales)} />
        <Row label="Kartu" value={formatIDR(totals.cardSales)} />
        <Row label="QRIS" value={formatIDR(totals.qrisSales)} />
        <Row label="Total penjualan" value={formatIDR(totals.grossSales)} />
        {totals.refunds > 0 && (
          <Row label="Refund" value={`-${formatIDR(totals.refunds)}`} />
        )}
      </div>

      <Divider />

      <div className="space-y-0.5">
        <Row label="Modal awal" value={formatIDR(shift.openingCash)} />
        <Row label="Kas masuk" value={formatIDR(totals.cashIn)} />
        <Row label="Kas keluar" value={`-${formatIDR(totals.cashOut)}`} />
        <Row
          label="Kas seharusnya"
          value={formatIDR(shift.expectedCash ?? totals.cashSales - totals.cashRefunds + shift.openingCash + totals.cashIn - totals.cashOut)}
        />
        <Row label="Kas dihitung" value={formatIDR(shift.countedCash ?? 0)} />
      </div>

      <Divider />

      <Row
        label="SELISIH"
        value={formatIDR(shift.difference ?? 0)}
        strong
      />

      {shift.note && (
        <p className="mt-2 rounded border border-slate-200 px-2 py-1 text-[10px] text-slate-600">
          Catatan: {shift.note}
        </p>
      )}

      <Divider />

      <div className="mt-6 grid grid-cols-2 gap-4 text-center text-[9px] text-slate-500">
        <div>
          <div className="mx-auto mb-1 h-10 border-b border-slate-300" />
          Kasir
        </div>
        <div>
          <div className="mx-auto mb-1 h-10 border-b border-slate-300" />
          Owner
        </div>
      </div>

      <p className="mt-4 text-center text-[9px] text-slate-400">
        Dicetak {formatDateTime(new Date())} · Warung POS
      </p>
    </div>
  )
}
