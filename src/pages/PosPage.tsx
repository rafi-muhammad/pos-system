import {
  ArrowRight,
  LockKeyhole,
  Package,
  Search,
  ShoppingBasket,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../components/ui/Button'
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
import { selectCurrentUser, selectOpenShift, useApp } from '../store/AppStore'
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
      .filter(
        (product) => category === 'all' || product.categoryId === category,
      )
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
        if (cart.lines.length > 0 && !payOpen) setPayOpen(true)
      }
    }

    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [cart.lines.length, payOpen])

  if (!openShift) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Kasir"
          description="Pembayaran terkunci sampai shift dibuka."
        />

        <div className="rounded-panel border border-line bg-surface p-6 sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-xl">
              <LockKeyhole className="size-5 text-amber-600" />
              <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-ink">
                Shift belum dibuka
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Hai {user?.name ?? 'Kasir'}, hitung uang modal awal di laci lalu
                catat nominalnya. Setelah shift aktif, pesanan dan pembayaran
                bisa diproses.
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <Button onClick={() => navigate('/shift')} size="lg">
                Buka shift
                <ArrowRight className="size-4" />
              </Button>
              {can(user?.role, 'report:view') && (
                <Button
                  variant="secondary"
                  size="lg"
                  onClick={() => navigate('/laporan')}
                >
                  Lihat laporan
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4 pb-24 xl:h-[calc(100svh-7.5rem)] xl:gap-4 xl:pb-0">
      <PageHeader
        className="shrink-0"
        title="Kasir"
        description={`${openShift.code}, ${openShift.cashierName}, shift berjalan`}
        actions={
          can(user?.role, 'product:write') ? (
            <Button variant="secondary" onClick={() => navigate('/produk')}>
              <Package className="size-4" />
              Kelola produk
            </Button>
          ) : undefined
        }
      />

      <div className="grid min-h-0 flex-1 items-stretch gap-4 xl:grid-cols-[minmax(0,1fr)_370px]">
        <div className="flex min-h-0 min-w-0 flex-col gap-3">
          <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:items-center">
            <div className="flex-1">
              <Input
                ref={searchRef}
                icon={Search}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cari menu atau SKU"
                aria-label="Cari produk"
                trailing={
                  search ? (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      className="grid size-6 place-items-center rounded-control text-muted transition-colors hover:bg-paper hover:text-ink"
                      aria-label="Hapus pencarian"
                    >
                      <X className="size-3.5" />
                    </button>
                  ) : (
                    <span className="text-xs text-muted">/</span>
                  )
                }
              />
            </div>
            <p className="hidden shrink-0 text-xs text-muted sm:block">
              {products.filter((product) => product.active).length} menu aktif
            </p>
          </div>

          <div className="no-scrollbar -mb-px flex shrink-0 gap-5 overflow-x-auto border-b border-line">
            <button
              type="button"
              onClick={() => setCategory('all')}
              className={cn(
                'flex h-10 shrink-0 items-center gap-1.5 border-b-2 px-0.5 text-sm font-medium transition-colors',
                category === 'all'
                  ? 'border-primary-500 text-ink'
                  : 'border-transparent text-muted hover:text-ink',
              )}
            >
              Semua menu
              <span className="font-display text-sm text-muted tabular-nums">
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
                    'flex h-10 shrink-0 items-center gap-1.5 border-b-2 px-0.5 text-sm font-medium transition-colors',
                    active
                      ? 'border-primary-500 text-ink'
                      : 'border-transparent text-muted hover:text-ink',
                  )}
                >
                  <CategoryThumb
                    imageId={item.imageId}
                    icon={item.icon}
                    alt={item.name}
                    className="size-4 rounded-control text-xs"
                  />
                  {item.name}
                  <span className="font-display text-sm text-muted tabular-nums">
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
          <div className="flex h-full flex-col overflow-hidden rounded-panel border border-line bg-surface">
            <CartPanel onPay={() => setPayOpen(true)} />
          </div>
        </aside>
      </div>

      {cart.lines.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface px-4 py-3 xl:hidden">
          <div className="mx-auto flex max-w-xl items-center gap-3">
            <div className="relative grid size-10 shrink-0 place-items-center rounded-control border border-line bg-paper text-ink">
              <ShoppingBasket className="size-5" />
              <span className="absolute -top-1.5 -right-1.5 grid min-w-5 place-items-center rounded-control bg-ink px-1 text-xs font-semibold text-surface">
                {count}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted">{count} item</p>
              <p className="font-display text-lg leading-tight font-semibold text-ink tabular-nums">
                {formatIDR(totals.total)}
              </p>
            </div>
            <Button onClick={() => setCartOpen(true)}>Lihat pesanan</Button>
          </div>
        </div>
      )}

      <Drawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        title="Pesanan"
        description={`${count} item, ${formatIDR(totals.total)}`}
        bodyClassName="overflow-hidden p-0"
      >
        <CartPanel
          hideHeader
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
