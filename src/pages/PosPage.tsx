import {
  ArrowRight,
  Eye,
  LockKeyhole,
  Package,
  Search,
  ShoppingBasket,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Drawer } from '../components/ui/Drawer'
import { Input } from '../components/ui/Input'
import { PageHeader } from '../components/ui/PageHeader'
import { CategoryThumb } from '../components/ui/CategoryThumb'
import { CartPanel } from '../features/pos/CartPanel'
import { PaymentModal } from '../features/pos/PaymentModal'
import { ProductGrid } from '../features/pos/ProductGrid'
import { calcTotals, itemCount } from '../lib/cart'
import { cn } from '../lib/cn'
import { formatIDR } from '../lib/format'
import { can } from '../lib/permissions'
import {
  selectCurrentUser,
  selectOpenShift,
  useApp,
} from '../store/AppStore'
import type { CategoryId } from '../types'

type CategoryFilter = CategoryId | 'all'

export function PosPage() {
  const { state, dispatch } = useApp()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<CategoryFilter>('all')
  const [payOpen, setPayOpen] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)

  const { cart, settings, products, categories } = state
  const openShift = selectOpenShift(state)
  const user = selectCurrentUser(state)
  const ownerPreview =
    !openShift && user?.role === 'owner' && settings.ownerPosPreview
  const canPay = Boolean(openShift)
  const totals = calcTotals(
    cart.lines,
    cart.discountPct,
    settings.taxPct,
    settings.servicePct,
    cart.serviceEnabled,
  )
  const count = itemCount(cart.lines)

  const quantities = useMemo(() => {
    const map: Record<string, number> = {}
    for (const line of cart.lines) map[line.productId] = line.qty
    return map
  }, [cart.lines])

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const product of products) {
      if (!product.active) continue
      counts[product.categoryId] = (counts[product.categoryId] ?? 0) + 1
    }
    return counts
  }, [products])

  const activeCategories = useMemo(
    () => categories.filter((item) => item.active),
    [categories],
  )

  useEffect(() => {
    if (
      category !== 'all' &&
      !activeCategories.some((item) => item.id === category)
    ) {
      setCategory('all')
    }
  }, [activeCategories, category])

  const filtered = useMemo(() => {
    const keyword = search.trim().toLowerCase()
    return products
      .filter((product) => product.active)
      .filter((product) => category === 'all' || product.categoryId === category)
      .filter((product) => {
        if (!keyword) return true
        return (
          product.name.toLowerCase().includes(keyword) ||
          product.sku.toLowerCase().includes(keyword)
        )
      })
  }, [products, category, search])

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)

      if (event.key === '/' && !isTyping) {
        event.preventDefault()
        searchRef.current?.focus()
      }

      if (event.key === 'F2') {
        event.preventDefault()
        if (canPay && cart.lines.length > 0 && !payOpen) setPayOpen(true)
      }
    }

    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [canPay, cart.lines.length, payOpen])

  if (!openShift && !ownerPreview) {
    return (
      <div className="space-y-5">
        <PageHeader
          eyebrow="Point of Sale"
          title="Kasir"
          description="Pembayaran dikunci sampai shift kasir dibuka."
        />

        <Card className="overflow-hidden">
          <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-center">
            <div>
              <span className="grid size-14 place-items-center rounded-2xl bg-amber-50 text-amber-500">
                <LockKeyhole className="size-7" />
              </span>
              <h2 className="mt-4 text-xl font-bold tracking-tight text-ink">
                Shift belum dibuka
              </h2>
              <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-muted">
                Hai {user?.name ?? 'Kasir'}, buka kasir dengan mencatat modal
                awal terlebih dahulu. Setelah shift aktif, pesanan dan
                pembayaran bisa diproses seperti biasa.
              </p>

              <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                <Button onClick={() => navigate('/shift')} size="lg">
                  <Wallet className="size-4" />
                  Buka Kasir
                  <ArrowRight className="size-4" />
                </Button>
                {can(user?.role, 'report:view') && (
                  <Button
                    variant="secondary"
                    size="lg"
                    onClick={() => navigate('/laporan')}
                  >
                    Lihat Laporan
                  </Button>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-line bg-paper/70 p-4">
              <p className="text-[11px] font-bold tracking-[0.14em] text-muted uppercase">
                Sebelum mulai
              </p>
              <ul className="mt-2.5 space-y-2.5 text-[13px] leading-relaxed text-muted">
                {[
                  'Hitung uang modal awal di laci kasir.',
                  'Catat nominal saat membuka shift.',
                  'Mulai terima pesanan dan pembayaran.',
                  'Tutup shift & cetak laporan Z di akhir.',
                ].map((item, index) => (
                  <li key={item} className="flex gap-2.5">
                    <span className="grid size-5 shrink-0 place-items-center rounded-full bg-surface text-[11px] font-semibold text-primary-600 ring-1 ring-primary-100">
                      {index + 1}
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4 pb-24 xl:h-[calc(100svh-7rem)] xl:gap-5 xl:pb-0">
      <PageHeader
        className="shrink-0"
        eyebrow="Point of Sale"
        title="Kasir"
        description={
          openShift
            ? `${openShift.code} · ${openShift.cashierName} · shift berjalan`
            : 'Mode lihat owner · shift belum dibuka'
        }
        actions={
          can(user?.role, 'product:write') ? (
            <Button variant="secondary" onClick={() => navigate('/produk')}>
              <Package className="size-4" />
              Kelola Produk
            </Button>
          ) : undefined
        }
      />

      {ownerPreview && (
        <div className="flex shrink-0 flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-amber-100 text-amber-600">
            <Eye className="size-4" />
          </span>
          <p className="min-w-0 flex-1 text-[12px] leading-relaxed text-amber-800">
            <span className="font-semibold">Mode lihat owner.</span> Tampilan
            kasir bisa dilihat tanpa membuka shift, tetapi pembayaran tetap
            terkunci sampai shift dibuka.
          </p>
          <Button size="sm" onClick={() => navigate('/shift')}>
            <Wallet className="size-4" />
            Buka Kasir
            <ArrowRight className="size-4" />
          </Button>
        </div>
      )}

      <div className="grid min-h-0 flex-1 items-stretch gap-5 xl:grid-cols-[minmax(0,1fr)_370px]">
        <div className="flex min-h-0 min-w-0 flex-col gap-4">
          <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex-1">
              <Input
                ref={searchRef}
                icon={Search}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cari menu atau SKU… (tekan /)"
                aria-label="Cari produk"
                trailing={
                  search ? (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      className="grid size-6 place-items-center rounded-md text-muted hover:bg-paper hover:text-muted"
                      aria-label="Hapus pencarian"
                    >
                      <X className="size-3.5" />
                    </button>
                  ) : undefined
                }
              />
            </div>
            <div className="hidden shrink-0 items-center gap-2 sm:flex">
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-primary-200 bg-primary-50 px-3 py-2 text-[12px] font-bold text-primary-700">
                <Sparkles className="size-3.5" />
                {products.filter((product) => product.active).length} menu aktif
              </span>
            </div>
          </div>

          <div className="no-scrollbar -mx-1 flex shrink-0 gap-2 overflow-x-auto px-1 pb-1">
            <button
              type="button"
              onClick={() => setCategory('all')}
              className={cn(
                'inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-[14px] font-semibold transition',
                category === 'all'
                  ? 'border-primary-500 bg-primary-500 text-white shadow-sm shadow-primary-500/30'
                  : 'border-line bg-surface text-muted hover:border-primary-200 hover:text-primary-700',
              )}
            >
              Semua
              <span
                className={cn(
                  'rounded-full px-1.5 text-[11px] font-bold',
                  category === 'all'
                    ? 'bg-surface/20 text-white'
                    : 'bg-paper text-muted',
                )}
              >
                {products.filter((product) => product.active).length}
              </span>
            </button>

            {activeCategories.map((item) => {
              const active = category === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setCategory(item.id)}
                  className={cn(
                    'inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-[14px] font-semibold transition',
                    active
                      ? 'border-primary-500 bg-primary-500 text-white shadow-sm shadow-primary-500/30'
                      : 'border-line bg-surface text-muted hover:border-primary-200 hover:text-primary-700',
                  )}
                >
                  <CategoryThumb
                    imageId={item.imageId}
                    alt={item.name}
                    className={cn(
                      'size-5 rounded-full text-[14px]',
                      active ? 'bg-surface/20' : 'bg-paper',
                    )}
                  />
                  {item.name}
                  <span
                    className={cn(
                      'rounded-full px-1.5 text-[11px] font-bold',
                      active
                        ? 'bg-surface/20 text-white'
                        : 'bg-paper text-muted',
                    )}
                  >
                    {categoryCounts[item.id] ?? 0}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="min-h-0 xl:overflow-y-auto xl:pr-1">
            <ProductGrid
              products={filtered}
              quantities={quantities}
              onAdd={(product) => dispatch({ type: 'cart/add', product })}
            />
          </div>
        </div>

        <aside className="hidden min-h-0 xl:block">
          <Card className="flex h-full flex-col overflow-hidden">
            <CartPanel
              onPay={() => setPayOpen(true)}
              payDisabled={!canPay}
            />
          </Card>
        </aside>
      </div>

      {cart.lines.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 px-4 py-3 shadow-[0_-8px_30px_-20px_rgba(15,23,42,0.5)] backdrop-blur xl:hidden">
          <div className="mx-auto flex max-w-xl items-center gap-3">
            <div className="relative grid size-11 shrink-0 place-items-center rounded-xl bg-primary-50 text-primary-600">
              <ShoppingBasket className="size-5" />
              <span className="absolute -top-1.5 -right-1.5 grid min-w-5 place-items-center rounded-full bg-primary-500 px-1 text-[11px] font-semibold text-white">
                {count}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[12px] text-muted">{count} item</p>
              <p className="text-base font-semibold text-ink tabular-nums">
                {formatIDR(totals.total)}
              </p>
            </div>
            <Button onClick={() => setCartOpen(true)}>Lihat Pesanan</Button>
          </div>
        </div>
      )}

      <Drawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        title="Pesanan"
        description={`${count} item · ${formatIDR(totals.total)}`}
        bodyClassName="overflow-hidden p-0"
      >
        <CartPanel
          hideHeader
          payDisabled={!canPay}
          onPay={() => {
            setCartOpen(false)
            setPayOpen(true)
          }}
        />
      </Drawer>

      <PaymentModal open={payOpen} onClose={() => setPayOpen(false)} />
    </div>
  )
}
