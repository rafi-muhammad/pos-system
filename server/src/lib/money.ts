export interface MoneyLine {
  price: number
  qty: number
}

export interface Totals {
  subtotal: number
  discount: number
  tax: number
  service: number
  rounding: number
  total: number
}

/**
 * Must stay byte-for-byte compatible with the frontend preview math.
 * Money is always integer rupiah.
 */
export function calcTotals(
  lines: MoneyLine[],
  discountPct: number,
  taxPct: number,
  servicePct: number,
  serviceEnabled: boolean,
): Totals {
  const subtotal = lines.reduce((sum, line) => sum + line.price * line.qty, 0)
  const safeDiscountPct = Math.min(Math.max(discountPct, 0), 100)
  const discount = Math.round((subtotal * safeDiscountPct) / 100)
  const base = subtotal - discount
  const tax = Math.round((base * taxPct) / 100)
  const service = serviceEnabled ? Math.round((base * servicePct) / 100) : 0
  const raw = base + tax + service
  const rounded = Math.round(raw / 100) * 100
  const rounding = rounded - raw
  return { subtotal, discount, tax, service, rounding, total: rounded }
}

export function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(100, Math.max(0, Math.round(value)))
}

export function businessDate(date = new Date(), timeZone = 'Asia/Jakarta'): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

export function shiftCodeFor(dateKey: string, sequence: number): string {
  return `S-${dateKey.replaceAll('-', '')}-${String(sequence).padStart(2, '0')}`
}

export function orderNumberFor(dateKey: string, sequence: number): string {
  return `TRX-${dateKey.replaceAll('-', '')}-${String(sequence).padStart(3, '0')}`
}

/** Deterministic JSON so approval payload hashes are stable. */
export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value)
  if (Array.isArray(value)) {
    return `[${value.map((entry) => stableStringify(entry)).join(',')}]`
  }
  const record = value as Record<string, unknown>
  const keys = Object.keys(record).sort()
  return `{${keys
    .map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`)
    .join(',')}}`
}
