import {
  ArrowRight,
  Delete,
  Eraser,
  Loader2,
  LockKeyhole,
  ShieldCheck,
  Store,
  UserRound,
  UtensilsCrossed,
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
    <div className="grid min-h-svh bg-slate-50 lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel */}
      <section className="relative hidden overflow-hidden bg-gradient-to-br from-primary-600 via-primary-500 to-orange-400 p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-14">
        <div
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 20%, #fff 0, transparent 38%), radial-gradient(circle at 85% 70%, #7c2d12 0, transparent 45%)',
          }}
        />
        <div className="relative flex items-center gap-3">
          <div className="grid size-11 place-items-center rounded-2xl bg-white/15 backdrop-blur">
            <UtensilsCrossed className="size-6" />
          </div>
          <div>
            <p className="text-[15px] leading-tight font-extrabold tracking-tight">
              {state.settings.storeName}
            </p>
            <p className="text-[11px] text-white/70">POS Kasir · Demo</p>
          </div>
        </div>

        <div className="relative max-w-md">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold tracking-wide uppercase backdrop-blur">
            <ShieldCheck className="size-3.5" />
            Akses berbasis peran
          </p>
          <h1 className="mt-5 text-4xl leading-[1.1] font-extrabold tracking-tight xl:text-5xl">
            Satu aplikasi,
            <br />
            kendali penuh
            <br />
            di tangan owner.
          </h1>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/80">
            Kasir fokus melayani transaksi. Owner memegang data produk, harga,
            laporan, dan persetujuan tindakan sensitif.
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
                className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm"
              >
                <item.icon className="size-5 text-white/90" />
                <p className="mt-2 text-sm font-bold">{item.title}</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-white/70">
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-[11px] text-white/60">
          © {new Date().getFullYear()} {state.settings.storeName} · Data demo
          tersimpan di browser
        </p>
      </section>

      {/* Login form */}
      <section className="flex items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-sm">
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <div className="grid size-11 place-items-center rounded-2xl bg-primary-500 text-white shadow-float">
              <UtensilsCrossed className="size-6" />
            </div>
            <div>
              <p className="text-[15px] leading-tight font-extrabold text-slate-900">
                {state.settings.storeName}
              </p>
              <p className="text-[11px] text-slate-400">POS Kasir</p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-50 px-3 py-1 text-[11px] font-bold text-primary-700">
            <LockKeyhole className="size-3.5" />
            Masuk ke kasir
          </span>
          <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900">
            Selamat datang kembali
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Gunakan akun yang diberikan owner untuk melanjutkan.
          </p>

          <div className="mt-6 space-y-4">
            <label className="block space-y-1.5">
              <span className="text-[13px] font-semibold text-slate-700">
                Nama pengguna
              </span>
              <div className="relative">
                <UserRound className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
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
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white pr-3.5 pl-10 text-sm font-medium text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-primary-400 focus:ring-4 focus:ring-primary-500/10"
                />
              </div>
            </label>

            <div
              key={shake}
              className={cn('space-y-1.5', shake > 0 && 'animate-pop')}
            >
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-slate-700">
                  PIN
                </span>
                <span className="text-[11px] text-slate-400">4–6 digit</span>
              </div>
              <div
                className={cn(
                  'flex h-12 items-center justify-center gap-2.5 rounded-xl border bg-white shadow-sm',
                  error ? 'border-red-300' : 'border-slate-200',
                )}
              >
                {Array.from({ length: 6 }).map((_, index) => (
                  <span
                    key={index}
                    className={cn(
                      'size-2.5 rounded-full transition',
                      index < pin.length
                        ? 'bg-primary-500'
                        : 'bg-slate-200',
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
                    'grid h-11 place-items-center rounded-xl border border-slate-200 bg-white text-base font-bold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 active:scale-[0.97]',
                    (key === 'clear' || key === 'back') && 'text-slate-400',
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

          <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-card">
            <p className="text-[10px] font-bold tracking-[0.14em] text-slate-400 uppercase">
              Akun demo
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => fillDemo('owner', '1234')}
                className="rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 text-left transition hover:border-primary-200 hover:bg-primary-50/50"
              >
                <p className="text-[12px] font-bold text-slate-800">Owner</p>
                <p className="text-[10px] text-slate-500">owner · 1234</p>
              </button>
              <button
                type="button"
                onClick={() => fillDemo('rina', '1111')}
                className="rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 text-left transition hover:border-primary-200 hover:bg-primary-50/50"
              >
                <p className="text-[12px] font-bold text-slate-800">Kasir</p>
                <p className="text-[10px] text-slate-500">rina · 1111</p>
              </button>
            </div>
            <p className="mt-2 text-[10px] leading-relaxed text-slate-400">
              Klik kartu untuk mengisi otomatis. PIN dapat diubah owner di
              halaman Pengaturan.
            </p>
          </div>

          <p className="mt-5 text-center text-[10px] leading-relaxed text-slate-400">
            Enkripsi & validasi sesungguhnya perlu dilakukan di backend.{' '}
            {roleLabels.owner} dan {roleLabels.kasir} pada demo ini hanya
            membatasi antarmuka.
          </p>
        </div>
      </section>
    </div>
  )
}
