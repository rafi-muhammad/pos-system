import {
  ArrowRight,
  Delete,
  Eraser,
  Loader2,
  LockKeyhole,
  ShieldCheck,
  Store,
  UserRound,
} from 'lucide-react'
import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { errorMessage } from '../lib/api'
import { cn } from '../lib/cn'
import { roleLabels } from '../lib/permissions'
import {
  selectCurrentUser,
  selectOpenShift,
  useApp,
} from '../store/AppStore'

const keypad = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clear', '0', 'back']

export function LoginPage() {
  const { state, login } = useApp()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [shake, setShake] = useState(0)
  const [busy, setBusy] = useState(false)

  const current = selectCurrentUser(state)
  if (current) {
    const openShift = selectOpenShift(state)
    return (
      <Navigate
        to={
          current.role === 'owner'
            ? '/'
            : openShift
              ? '/kasir'
              : '/shift'
        }
        replace
      />
    )
  }

  const submit = async () => {
    const cleanUser = username.trim().toLowerCase()

    if (!cleanUser) {
      setError('Masukkan nama pengguna terlebih dahulu.')
      setShake((value) => value + 1)
      return
    }
    if (pin.length < 4) {
      setError('PIN minimal 4 digit.')
      setShake((value) => value + 1)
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
      setShake((value) => value + 1)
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
    <div className="grid min-h-svh bg-paper lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel */}
      <section className="relative hidden overflow-hidden bg-ink p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-14">
        <img
          src="/login-hero.jpg"
          alt="Suasana ruang makan Warung Nusantara"
          className="absolute inset-0 size-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/65 to-ink/35" />
        <div className="absolute inset-0 bg-gradient-to-r from-ink/70 via-ink/20 to-transparent" />
        <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-ink/60 to-transparent" />

        <div className="relative flex items-center gap-3">
          <div className="grid size-12 place-items-center rounded-2xl bg-white/95 p-1.5 shadow-lg shadow-black/20">
            <img src="/logo.png" alt="" className="size-full rounded-lg" />
          </div>
          <div>
            <p className="text-[16px] leading-tight font-[650] tracking-tight drop-shadow-sm">
              {state.settings.storeName}
            </p>
            <p className="text-[12px] text-white/70">POS Kasir · Demo</p>
          </div>
        </div>

        <div className="relative max-w-lg">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[12px] font-bold tracking-wide uppercase backdrop-blur-md">
            <ShieldCheck className="size-3.5 text-primary-300" />
            Akses berbasis peran
          </p>
          <h1 className="mt-6 text-4xl leading-[1.05] font-bold tracking-tight text-white xl:text-[3.25rem]">
            Satu layar untuk
            <br />
            seluruh meja.
          </h1>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/75">
            Dari pesanan pertama sampai tutup buku—kasir melayani, owner
            memegang kendali.
          </p>

          <div className="mt-8 grid gap-2.5 sm:grid-cols-2">
            {[
              {
                icon: Store,
                title: 'Owner',
                body: 'Produk, harga, stok, laporan, dan audit.',
              },
              {
                icon: UserRound,
                title: 'Kasir',
                body: 'Shift, pesanan, pembayaran, dan struk.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="flex items-start gap-3 rounded-2xl border border-white/15 bg-white/[0.08] p-4 backdrop-blur-md"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/10 text-primary-200">
                  <item.icon className="size-4" />
                </span>
                <div>
                  <p className="text-sm font-bold">{item.title}</p>
                  <p className="mt-0.5 text-[12px] leading-relaxed text-white/65">
                    {item.body}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-[12px] text-white/55">
          © {new Date().getFullYear()} {state.settings.storeName} · Data demo
          tersimpan di browser
        </p>
      </section>

      {/* Login form */}
      <section className="flex items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-sm">
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <img
              src="/logo.png"
              alt=""
              className="size-11 shrink-0 rounded-2xl shadow-float"
            />
            <div>
              <p className="text-[16px] leading-tight font-[650] text-ink">
                {state.settings.storeName}
              </p>
              <p className="text-[12px] text-muted">POS Kasir</p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-50 px-3 py-1 text-[12px] font-bold text-primary-700">
            <LockKeyhole className="size-3.5" />
            Masuk ke kasir
          </span>
          <h2 className="mt-3 text-2xl font-bold tracking-tight text-ink">
            Selamat datang kembali
          </h2>
          <p className="mt-1 text-sm text-muted">
            Gunakan akun yang diberikan owner untuk melanjutkan.
          </p>

          <div className="mt-6 space-y-4">
            <label className="block space-y-1.5">
              <span className="text-[14px] font-semibold text-ink/80">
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
                    if (event.key === 'Enter') submit()
                  }}
                  placeholder="rina / owner"
                  autoComplete="username"
                  autoCapitalize="none"
                  className="h-11 w-full rounded-xl border border-line bg-surface pr-3.5 pl-10 text-sm font-medium text-ink shadow-sm outline-none transition placeholder:text-muted focus:border-primary-400 focus:ring-4 focus:ring-primary-500/10"
                />
              </div>
            </label>

            <div
              key={shake}
              className={cn('space-y-1.5', shake > 0 && 'animate-pop')}
            >
              <div className="flex items-center justify-between">
                <span className="text-[14px] font-semibold text-ink/80">
                  PIN
                </span>
                <span className="text-[12px] text-muted">4–6 digit</span>
              </div>
              <div
                className={cn(
                  'flex h-12 items-center justify-center gap-2.5 rounded-xl border bg-surface shadow-sm',
                  error ? 'border-red-300' : 'border-line',
                )}
              >
                {Array.from({ length: 6 }).map((_, index) => (
                  <span
                    key={index}
                    className={cn(
                      'size-2.5 rounded-full transition',
                      index < pin.length
                        ? 'bg-primary-500'
                        : 'bg-line',
                    )}
                  />
                ))}
              </div>
              {error && (
                <p className="text-center text-xs font-semibold text-red-600">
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
                  className={cn(
                    'grid h-11 place-items-center rounded-xl border border-line bg-surface text-base font-bold text-ink/80 shadow-sm transition hover:border-line hover:bg-paper active:scale-[0.97]',
                    (key === 'clear' || key === 'back') && 'text-muted',
                  )}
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

            <Button size="lg" className="w-full" onClick={() => void submit()} disabled={busy}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : null}
              {busy ? 'Memeriksa…' : 'Masuk'}
              {!busy && <ArrowRight className="size-4" />}
            </Button>
          </div>

          <div className="mt-6 rounded-2xl border border-line bg-surface p-3.5 shadow-card">
            <p className="text-[11px] font-bold tracking-[0.14em] text-muted uppercase">
              Akun demo
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => fillDemo('owner', '1234')}
                className="rounded-xl border border-line bg-paper/60 p-2.5 text-left transition hover:border-primary-200 hover:bg-primary-50/50"
              >
                <p className="text-[13px] font-bold text-ink">Owner</p>
                <p className="text-[11px] text-muted">owner · 1234</p>
              </button>
              <button
                type="button"
                onClick={() => fillDemo('rina', '1111')}
                className="rounded-xl border border-line bg-paper/60 p-2.5 text-left transition hover:border-primary-200 hover:bg-primary-50/50"
              >
                <p className="text-[13px] font-bold text-ink">Kasir</p>
                <p className="text-[11px] text-muted">rina · 1111</p>
              </button>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-muted">
              Klik kartu untuk mengisi otomatis. PIN dapat diubah owner di
              halaman Pengaturan.
            </p>
          </div>

          <p className="mt-5 text-center text-[11px] leading-relaxed text-muted">
            Enkripsi & validasi sesungguhnya perlu dilakukan di backend.{' '}
            {roleLabels.owner} dan {roleLabels.kasir} pada demo ini hanya
            membatasi antarmuka.
          </p>
        </div>
      </section>
    </div>
  )
}
