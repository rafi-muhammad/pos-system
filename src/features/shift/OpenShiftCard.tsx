import { ArrowDownLeft, ArrowUpRight, LockKeyhole, Wallet } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { Field, Input } from '../../components/ui/Input'
import { cn } from '../../lib/cn'
import { formatIDR } from '../../lib/format'

const quickAmounts = [0, 200_000, 500_000, 1_000_000]

export function OpenShiftCard({ onOpen }: { onOpen: (amount: number) => void }) {
  const [amount, setAmount] = useState('500000')
  const [error, setError] = useState('')
  const value = Number(amount) || 0

  const submit = () => {
    if (value < 0) {
      setError('Modal awal tidak boleh negatif.')
      return
    }
    onOpen(value)
  }

  return (
    <Card>
      <CardHeader
        title="Buka kasir"
        description="Masukkan uang modal awal yang ada di laci kasir."
        action={
          <span className="grid size-10 place-items-center rounded-xl bg-primary-50 text-primary-600">
            <Wallet className="size-5" />
          </span>
        }
      />
      <div className="space-y-4 px-5 py-5">
        <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 px-3.5 py-3 text-[11px] leading-relaxed text-amber-800">
          <LockKeyhole className="mt-0.5 size-4 shrink-0" />
          <p>
            Kasir tidak dapat memproses pembayaran sebelum shift dibuka. Modal
            awal dipakai untuk menghitung selisih kas saat tutup shift.
          </p>
        </div>

        <Field label="Modal awal" error={error}>
          <Input
            type="number"
            min={0}
            step={50_000}
            value={amount}
            onChange={(event) => {
              setAmount(event.target.value)
              setError('')
            }}
            trailing="Rp"
            autoFocus
          />
        </Field>

        <div className="flex flex-wrap gap-1.5">
          {quickAmounts.map((quick) => (
            <button
              key={quick}
              type="button"
              onClick={() => setAmount(String(quick))}
              className={cn(
                'rounded-lg px-3 py-1.5 text-[11px] font-bold transition',
                value === quick
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-primary-50 hover:text-primary-700',
              )}
            >
              {quick === 0 ? 'Tanpa modal' : formatIDR(quick)}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs">
          <span className="text-slate-500">Modal awal dicatat</span>
          <span className="font-extrabold text-slate-900 tabular-nums">
            {formatIDR(value)}
          </span>
        </div>

        <Button size="lg" className="w-full" onClick={submit}>
          <ArrowUpRight className="size-4" />
          Buka Kasir Sekarang
        </Button>

        <p className="flex items-center justify-center gap-1.5 text-[10px] text-slate-400">
          <ArrowDownLeft className="size-3" />
          Pastikan uang sudah dihitung sebelum membuka shift.
        </p>
      </div>
    </Card>
  )
}
