import type { CashMovement, Order, Shift, ShiftTotals } from '../types'

export function shiftCode(date: Date, sequence: number): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `S-${year}${month}${day}-${String(sequence).padStart(2, '0')}`
}

export function nextShiftCode(shifts: Shift[], date = new Date()): string {
  const prefix = shiftCode(date, 0).slice(0, -2)
  const count = shifts.filter((shift) => shift.code.startsWith(prefix)).length
  return shiftCode(date, count + 1)
}

/** Sales totals for a shift, derived from orders linked to it. */
export function computeShiftTotals(
  shiftId: string,
  orders: Order[],
  movements: CashMovement[],
): ShiftTotals {
  const shiftOrders = orders.filter((order) => order.shiftId === shiftId)
  const paid = shiftOrders.filter((order) => order.status === 'paid')
  const refunded = shiftOrders.filter((order) => order.status === 'refunded')

  const sum = (list: Order[]) =>
    list.reduce((total, order) => total + order.total, 0)
  const sumMethod = (method: Order['method']) =>
    sum(paid.filter((order) => order.method === method))

  const cashIn = movements
    .filter(
      (movement) => movement.shiftId === shiftId && movement.type === 'in',
    )
    .reduce((total, movement) => total + movement.amount, 0)
  const cashOut = movements
    .filter(
      (movement) => movement.shiftId === shiftId && movement.type === 'out',
    )
    .reduce((total, movement) => total + movement.amount, 0)

  return {
    orderCount: paid.length,
    grossSales: sum(paid),
    cashSales: sumMethod('cash'),
    cardSales: sumMethod('card'),
    qrisSales: sumMethod('qris'),
    refunds: sum(refunded),
    cashRefunds: sum(refunded.filter((order) => order.method === 'cash')),
    cashIn,
    cashOut,
  }
}

/** Expected cash in the drawer for a shift. */
export function expectedCash(shift: Shift, totals: ShiftTotals): number {
  return (
    shift.openingCash +
    totals.cashSales -
    totals.cashRefunds +
    totals.cashIn -
    totals.cashOut
  )
}

export function shiftDuration(openedAt: string, closedAt?: string): string {
  const start = new Date(openedAt).getTime()
  const end = closedAt ? new Date(closedAt).getTime() : Date.now()
  const minutes = Math.max(0, Math.round((end - start) / 60000))
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours <= 0) return `${rest} mnt`
  return `${hours} j ${rest} mnt`
}
