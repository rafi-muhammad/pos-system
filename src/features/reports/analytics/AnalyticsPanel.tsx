import type { AnalyticsReport } from '../../../types'
import { formatIDR, formatNumber } from '../../../lib/format'
import { BusyHourHeatmap } from './BusyHourHeatmap'
import { CashierPerformance } from './CashierPerformance'
import { DiscountRefundChart } from './DiscountRefundChart'
import { MenuPairsList } from './MenuPairsList'
import { RefundReasonsChart } from './RefundReasonsChart'
import { PaymentMixChart } from './PaymentMixChart'
import { RevenueWaterfall } from './RevenueWaterfall'
import { ShiftVarianceChart } from './ShiftVarianceChart'
import { StockCoverChart } from './StockCoverChart'
import { StockFlowChart } from './StockFlowChart'
import { TransactionBasketChart } from './TransactionBasketChart'
import { WeekdayChart } from './WeekdayChart'

/**
 * Container for the operational analytics charts on the Reports page.
 * Individual charts are composed here so each report feature stays in its
 * own module.
 */
export function AnalyticsPanel({ report }: { report: AnalyticsReport }) {
  const { summary } = report

  const stats = [
    { label: 'Omzet bersih', value: formatIDR(summary.revenue) },
    { label: 'Transaksi', value: formatNumber(summary.orders) },
    { label: 'Rata-rata basket', value: formatIDR(summary.basket) },
  ]

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl border border-line bg-surface px-4 py-3"
          >
            <p className="text-[11px] font-bold tracking-wide text-muted uppercase">
              {stat.label}
            </p>
            <p className="mt-1 text-lg font-bold tracking-tight text-ink tabular-nums">
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="lg:col-span-2">
          <RevenueWaterfall summary={summary} />
        </div>
        <div className="lg:col-span-2">
          <BusyHourHeatmap
            cells={report.hourly.cells}
            maxOrders={report.hourly.maxOrders}
          />
        </div>
        <PaymentMixChart rows={report.paymentDaily} />
        <div className="lg:col-span-2">
          <TransactionBasketChart daily={report.daily} />
        </div>
        <ShiftVarianceChart shifts={report.shifts} />
        <div className="lg:col-span-2">
          <DiscountRefundChart daily={report.daily} />
        </div>
        <RefundReasonsChart reasons={report.refundReasons} />
        <StockCoverChart rows={report.stockCover} />
        <StockFlowChart rows={report.stockFlow} />
        <div className="lg:col-span-2">
          <MenuPairsList pairs={report.pairs} />
        </div>
        <WeekdayChart rows={report.weekdays} />
        <CashierPerformance rows={report.cashiers} />
      </div>
    </div>
  )
}
