import {
  ArrowRight,
  Delete,
  Eraser,
  Loader2,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { errorMessage } from '../lib/api'
import { cn } from '../lib/cn'
import { formatLongDate } from '../lib/format'
import { roleLabels } from '../lib/permissions'
import { selectCurrentUser, selectOpenShift, useApp } from '../store/AppStore'

const keypad = [
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  'clear',
  '0',
  'back',
]

export function LoginPage() {
  const { state, login } = useApp()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const current = selectCurrentUser(state)
  if (current) {
    const openShift = selectOpenShift(state)
    return (
      <Navigate
        to={current.role === 'owner' ? '/' : openShift ? '/kasir' : '/shift'}
        replace
      />
    )
  }

  const submit = async () => {
    const cleanUser = username.trim().toLowerCase()

    if (!cleanUser) {
      setError('Masukkan nama pengguna terlebih dahulu.')
      return
    }
    if (pin.length < 4) {
      setError('PIN minimal 4 digit.')
      return
    }

    setBusy(true)
    setError('')
    try {
      const result = await login(cleanUser, pin)
      if (result.user.role === 'owner') {
        navigate('/', { replace: true })
      } else if (!result.openShift) {
        navigate('/shift', { replace: true })
      } else {
        navigate('/kasir', { replace: true })
      }
    } catch (caught) {
      setError(errorMessage(caught))
      setPin('')
    } finally {
      setBusy(false)
    }
  }

  const pressKey = (key: string) => {
    setError('')
    if (key === 'clear') {
      setPin('')
      return
    }
    if (key === 'back') {
      setPin((value) => value.slice(0, -1))
      return
    }
    setPin((value) => (value.length >= 6 ? value : `${value}${key}`))
  }

  const fillDemo = (demoUser: string, demoPin: string) => {
    setUsername(demoUser)
    setPin(demoPin)
    setError('')
  }

  return (
    <div className="min-h-svh bg-paper">
      <div className="mx-auto grid min-h-svh max-w-6xl lg:grid-cols-[1fr_420px]">
        <section className="hidden flex-col justify-between border-r border-line p-10 lg:flex xl:p-14">
          <div className="flex items-center gap-2.5">
            <div className="grid size-9 place-items-center rounded-control bg-ink font-display text-xl font-semibold text-surface">
              WN
            </div>
            <div>
              <p className="font-display text-lg leading-tight font-semibold text-ink">
                {state.settings.storeName}
              </p>
              <p className="text-xs text-muted">Aplikasi kasir</p>
            </div>
          </div>

          <div className="max-w-lg">
            <p className="text-sm text-muted">{formatLongDate()}</p>
            <h1 className="mt-3 font-display text-6xl leading-[0.95] font-semibold tracking-tight text-ink xl:text-7xl">
              {state.settings.storeName}
            </h1>
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-muted">
              Catat pesanan, terima pembayaran, dan tutup shift dari satu meja
              kasir.
            </p>

            <div className="mt-10 grid max-w-md grid-cols-2 gap-6 border-t border-line pt-5">
              <div>
                <p className="text-sm font-medium text-ink">Owner</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  Produk, harga, laporan, dan persetujuan tindakan sensitif.
                </p>
              </div>
              <div>
                <p className="text-sm font-medium text-ink">Kasir</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  Buka shift, proses pesanan, pembayaran, dan refund.
                </p>
              </div>
            </div>
          </div>

          <p className="flex items-center gap-1.5 text-xs text-muted">
            <ShieldCheck className="size-3.5" />
            Hak akses dan perhitungan total ditegakkan di server.
          </p>
        </section>

        <section className="flex items-center justify-center px-5 py-10 sm:px-8">
          <div className="w-full max-w-sm">
            <div className="mb-8 flex items-center gap-2.5 lg:hidden">
              <div className="grid size-9 place-items-center rounded-control bg-ink font-display text-xl font-semibold text-surface">
                WN
              </div>
              <div>
                <p className="font-display text-lg leading-tight font-semibold text-ink">
                  {state.settings.storeName}
                </p>
                <p className="text-xs text-muted">Aplikasi kasir</p>
              </div>
            </div>

            <p className="text-sm text-muted">Masuk ke kasir</p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight text-ink">
              Akun pengguna
            </h2>
            <p className="mt-1 text-sm text-muted">
              Gunakan akun yang diberikan owner.
            </p>

            <div className="mt-6 space-y-4">
              <label className="block space-y-1.5">
                <span className="text-[13px] font-semibold text-ink">
                  Nama pengguna
                </span>
                <div className="relative">
                  <UserRound className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
                  <input
                    value={username}
                    onChange={(event) => {
                      setUsername(event.target.value)
                      setError('')
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') void submit()
                    }}
                    placeholder="owner atau rina"
                    autoComplete="username"
                    autoCapitalize="none"
                    className="h-11 w-full rounded-control border border-line bg-surface pr-3.5 pl-10 text-sm text-ink outline-none transition placeholder:text-muted/70 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15"
                  />
                </div>
              </label>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-semibold text-ink">
                    PIN
                  </span>
                  <span className="text-xs text-muted">4 sampai 6 digit</span>
                </div>
                <div
                  className={cn(
                    'flex h-12 items-center justify-center gap-2.5 rounded-control border bg-surface',
                    error ? 'border-red-400' : 'border-line',
                  )}
                >
                  {Array.from({ length: 6 }).map((_, index) => (
                    <span
                      key={index}
                      className={cn(
                        'size-2.5 rounded-full transition-colors',
                        index < pin.length ? 'bg-primary-500' : 'bg-line',
                      )}
                    />
                  ))}
                </div>
                {error && (
                  <p role="alert" className="text-xs font-medium text-red-700">
                    {error}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2">
                {keypad.map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => pressKey(key)}
                    className="grid h-11 place-items-center rounded-control border border-line bg-surface text-base font-semibold text-ink transition-colors hover:bg-paper active:translate-y-px"
                    aria-label={
                      key === 'back'
                        ? 'Hapus digit'
                        : key === 'clear'
                          ? 'Kosongkan PIN'
                          : `Angka ${key}`
                    }
                  >
                    {key === 'back' ? (
                      <Delete className="size-4" />
                    ) : key === 'clear' ? (
                      <Eraser className="size-4" />
                    ) : (
                      key
                    )}
                  </button>
                ))}
              </div>

              <Button
                size="lg"
                className="w-full"
                onClick={() => void submit()}
                disabled={busy}
              >
                {busy ? <Loader2 className="size-4 animate-spin" /> : null}
                {busy ? 'Memeriksa akun' : 'Masuk'}
                {!busy && <ArrowRight className="size-4" />}
              </Button>
            </div>

            <div className="mt-7 border-t border-line pt-4">
              <p className="text-xs font-medium text-muted">Akun demo</p>
              <div className="mt-2 space-y-1.5">
                <button
                  type="button"
                  onClick={() => fillDemo('owner', '1234')}
                  className="flex w-full items-center justify-between rounded-control border border-line bg-surface px-3 py-2 text-left transition-colors hover:border-ink/25 hover:bg-paper"
                >
                  <span className="text-[13px] font-medium text-ink">
                    Owner
                  </span>
                  <span className="text-xs text-muted">owner, PIN 1234</span>
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('rina', '1111')}
                  className="flex w-full items-center justify-between rounded-control border border-line bg-surface px-3 py-2 text-left transition-colors hover:border-ink/25 hover:bg-paper"
                >
                  <span className="text-[13px] font-medium text-ink">
                    Kasir
                  </span>
                  <span className="text-xs text-muted">rina, PIN 1111</span>
                </button>
              </div>
            </div>

            <p className="mt-5 text-xs leading-relaxed text-muted">
              {roleLabels.owner} dan {roleLabels.kasir} memakai hak akses
              berbeda. Data demo tersimpan di server lokal.
            </p>
          </div>
        </section>
      </div>
    </div>
  )
}
