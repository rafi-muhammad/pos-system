import type { Order } from '../types'

function dateStamp(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}${month}${day}`
}

/** Generates the next sequential receipt number for a given day. */
export function nextOrderNumber(orders: Order[], date = new Date()): string {
  const prefix = `TRX-${dateStamp(date)}-`
  const sequence =
    orders.filter((order) => order.number.startsWith(prefix)).length + 1
  return `${prefix}${String(sequence).padStart(3, '0')}`
}

export function makeId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export function itemsLabel(order: Order): string {
  const count = order.lines.reduce((sum, line) => sum + line.qty, 0)
  return `${count} item`
}

export const paymentLabels: Record<Order['method'], string> = {
  cash: 'Tunai',
  card: 'Kartu',
  qris: 'QRIS',
}
