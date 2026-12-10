import type { Settings } from '../types'

export interface ReportChartOption {
  id: string
  label: string
  group: 'Laba' | 'Analitik'
  description: string
}

/**
 * Charts that the owner can turn on or off from Pengaturan. The ids are
 * persisted in settings.report_charts as a JSON array.
 */
export const REPORT_CHARTS: ReportChartOption[] = [
  {
    id: 'trend',
    label: 'Tren omzet & laba',
    group: 'Laba',
    description: 'Garis omzet, laba kotor, dan rata-rata bergerak 7 hari.',
  },
  {
    id: 'target',
    label: 'Target vs realisasi omzet',
    group: 'Laba',
    description: 'Progres target omzet bulanan dari Pengaturan.',
  },
  {
    id: 'pareto',
    label: 'Pareto menu 80/20',
    group: 'Laba',
    description: 'Menu inti yang menghasilkan 80% omzet.',
  },
  {
    id: 'scatter',
    label: 'Volume vs margin produk',
    group: 'Laba',
    description: 'Sebaran qty terjual dan margin tiap menu.',
  },
  {
    id: 'waterfall',
    label: 'Waterfall omzet ke laba',
    group: 'Analitik',
    description: 'Omzet kotor, diskon, HPP, sampai laba kotor.',
  },
  {
    id: 'heatmap',
    label: 'Heatmap jam sibuk',
    group: 'Analitik',
    description: 'Jumlah transaksi per jam dan hari.',
  },
  {
    id: 'payment',
    label: 'Komposisi metode bayar',
    group: 'Analitik',
    description: 'Porsi tunai, kartu, dan QRIS per hari.',
  },
  {
    id: 'basket',
    label: 'Transaksi & rata-rata basket',
    group: 'Analitik',
    description: 'Jumlah transaksi dan nilai basket harian.',
  },
  {
    id: 'shift',
    label: 'Selisih kas per shift',
    group: 'Analitik',
    description: 'Lebih atau kurang kas pada shift tutup.',
  },
  {
    id: 'discount',
    label: 'Diskon & refund harian',
    group: 'Analitik',
    description: 'Nilai diskon dan refund per hari.',
  },
  {
    id: 'refund',
    label: 'Alasan refund',
    group: 'Analitik',
    description: 'Distribusi nominal refund per alasan.',
  },
  {
    id: 'stockCover',
    label: 'Days of cover stok',
    group: 'Analitik',
    description: 'Perkiraan hari sampai stok habis.',
  },
  {
    id: 'stockFlow',
    label: 'Arus stok mingguan',
    group: 'Analitik',
    description: 'Qty stok masuk dan keluar per minggu.',
  },
  {
    id: 'pairs',
    label: 'Pasangan menu',
    group: 'Analitik',
    description: 'Menu yang sering dibeli dalam satu transaksi.',
  },
  {
    id: 'weekday',
    label: 'Rata-rata per hari',
    group: 'Analitik',
    description: 'Omzet rata-rata Senin sampai Minggu.',
  },
  {
    id: 'cashier',
    label: 'Performa kasir',
    group: 'Analitik',
    description: 'Omzet, transaksi, dan kontribusi per kasir.',
  },
]

export const REPORT_CHART_IDS = REPORT_CHARTS.map((chart) => chart.id)

/** Null means the owner never customized the list, so everything is on. */
export function isReportChartEnabled(
  settings: Pick<Settings, 'reportCharts'>,
  id: string,
): boolean {
  if (!settings.reportCharts) return true
  return settings.reportCharts.includes(id)
}
