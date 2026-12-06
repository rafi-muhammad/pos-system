import { ArrowDownLeft, ArrowUpRight, Banknote } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/EmptyState'
import { Field, Input } from '../../components/ui/Input'
import { cn } from '../../lib/cn'
import { formatDateTime, formatIDR } from '../../lib/format'
import type { CashMovement, CashMovementType } from '../../types'

export function CashDrawer({
  movements,
  onAdd,
}: {
  movements: CashMovement[]
  onAdd: (direction: CashMovementType, amount: number, reason: string) => void
}) {
  const [direction, setDirection] = useState<CashMovementType>('in')
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')

  const submit = () => {
    const value = Number(amount) || 0
    if (value <= 0) {
      setError('Nominal harus lebih dari 0.')
      return
    }
    if (!reason.trim()) {
      setError('Tulis alasan kas masuk/keluar.')
      return
    }
    onAdd(direction, value, reason.trim())
    setAmount('')
    setReason('')
    setError('')
  }

  return (
    <Card>
      <CardHeader
        title="Kas masuk / keluar"
        description="Catat tambahan modal, setoran, atau pengeluaran kecil."
        action={
          <span className="grid size-10 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
            <Banknote className="size-5" />
          </span>
        }
      />

      <div className="space-y-3 px-5 py-4">
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              { id: 'in', label: 'Kas masuk', icon: ArrowDownLeft },
              { id: 'out', label: 'Kas keluar', icon: ArrowUpRight },
            ] as const
          ).map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => setDirection(option.id)}
              className={cn(
                'flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold transition',
                direction === option.id
                  ? option.id === 'in'
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                    : 'border-amber-300 bg-amber-50 text-amber-700'
                  : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50',
              )}
            >
              <option.icon className="size-4" />
              {option.label}
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nominal">
            <Input
              type="number"
              min={0}
              step={5_000}
              value={amount}
              onChange={(event) => {
                setAmount(event.target.value)
                setError('')
              }}
              placeholder="100000"
              trailing="Rp"
            />
          </Field>
          <Field label="Alasan">
            <Input
              value={reason}
              onChange={(event) => {
                setReason(event.target.value)
                setError('')
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') submit()
              }}
              placeholder="Tambah receh / beli es"
            />
          </Field>
        </div>

        {error && (
          <p className="text-xs font-semibold text-red-600">{error}</p>
        )}

        <Button variant="secondary" className="w-full" onClick={submit}>
          Catat {direction === 'in' ? 'Kas Masuk' : 'Kas Keluar'}
        </Button>
      </div>

      <div className="border-t border-slate-100">
        <p className="px-5 pt-4 pb-1 text-[10px] font-bold tracking-[0.14em] text-slate-400 uppercase">
          Riwayat shift ini
        </p>
        {movements.length === 0 ? (
          <EmptyState
            title="Belum ada pergerakan kas"
            description="Kas masuk dan keluar akan muncul di sini."
            className="py-8"
          />
        ) : (
          <ul className="divide-y divide-slate-100 px-5 pb-2">
            {movements.map((movement) => (
              <li key={movement.id} className="flex items-center gap-3 py-2.5">
                <span
                  className={cn(
                    'grid size-8 shrink-0 place-items-center rounded-lg',
                    movement.type === 'in'
                      ? 'bg-emerald-50 text-emerald-600'
                      : 'bg-amber-50 text-amber-600',
                  )}
                >
                  {movement.type === 'in' ? (
                    <ArrowDownLeft className="size-4" />
                  ) : (
                    <ArrowUpRight className="size-4" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] font-semibold text-slate-700">
                    {movement.reason}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    {formatDateTime(movement.at)} · {movement.actorName}
                  </p>
                </div>
                <span
                  className={cn(
                    'shrink-0 text-[12px] font-extrabold tabular-nums',
                    movement.type === 'in'
                      ? 'text-emerald-600'
                      : 'text-amber-600',
                  )}
                >
                  {movement.type === 'in' ? '+' : '−'}
                  {formatIDR(movement.amount)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  )
}
