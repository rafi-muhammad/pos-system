import type { CartLine, LineItem, Totals } from '../types'

/**
 * Money math for the cart. Discount applies to the subtotal, then tax and
 * service are calculated on the discounted base, and the grand total is
 * rounded to the nearest Rp 100 (common practice for cash payments in ID).
 */
export function calcTotals(
  lines: Array<CartLine | LineItem>,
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

export function itemCount(lines: Array<CartLine | LineItem>): number {
  return lines.reduce((sum, line) => sum + line.qty, 0)
}
