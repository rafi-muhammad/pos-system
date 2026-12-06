import { PackageSearch } from 'lucide-react'
import type { Product } from '../../types'
import { EmptyState } from '../../components/ui/EmptyState'
import { ProductThumb } from '../../components/ui/ProductThumb'
import { cn } from '../../lib/cn'
import { formatNumber, formatIDR } from '../../lib/format'

const gradients: Record<string, string> = {
  coffee: 'from-amber-50 via-orange-50 to-orange-100',
  'non-coffee': 'from-emerald-50 via-teal-50 to-teal-100',
  main: 'from-orange-50 via-rose-50 to-rose-100',
  noodle: 'from-yellow-50 via-amber-50 to-amber-100',
  snack: 'from-lime-50 via-amber-50 to-yellow-100',
  dessert: 'from-pink-50 via-rose-50 to-rose-100',
  drink: 'from-sky-50 via-cyan-50 to-cyan-100',
  package: 'from-violet-50 via-orange-50 to-orange-100',
}

const fallbackGradient = 'from-slate-50 via-slate-100 to-slate-100'

export function ProductGrid({
  products,
  quantities,
  onAdd,
}: {
  products: Product[]
  quantities: Record<string, number>
  onAdd: (product: Product) => void
}) {
  if (products.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 bg-white/60">
        <EmptyState
          icon={<PackageSearch className="size-6" />}
          title="Menu tidak ditemukan"
          description="Coba kata kunci lain atau pilih kategori yang berbeda."
        />
      </div>
    )
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-4">
      {products.map((product) => {
        const inCart = quantities[product.id] ?? 0
        const isOut = product.stock <= 0 || !product.active
        const isLow = product.stock > 0 && product.stock <= 5

        return (
          <button
            key={product.id}
            type="button"
            onClick={() => onAdd(product)}
            disabled={isOut}
            className={cn(
              'group relative flex flex-col rounded-2xl border border-slate-200/80 bg-white p-2.5 text-left shadow-card transition-all duration-150',
              isOut
                ? 'cursor-not-allowed opacity-55'
                : 'hover:-translate-y-0.5 hover:border-primary-300 hover:shadow-lg hover:shadow-primary-500/10 active:translate-y-0',
            )}
          >
            <div
              className={cn(
                'relative aspect-[4/3] w-full overflow-hidden rounded-xl',
                isOut && 'grayscale',
              )}
            >
              <ProductThumb
                imageId={product.imageId}
                emoji={product.emoji}
                alt={product.name}
                className={cn(
                  'size-full bg-gradient-to-br text-5xl',
                  gradients[product.categoryId] ?? fallbackGradient,
                )}
                emojiClassName="drop-shadow-sm transition-transform duration-200 group-hover:scale-110"
              />

              {inCart > 0 && !isOut && (
                <span className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full bg-primary-500 text-[11px] font-extrabold text-white shadow-md shadow-primary-500/40 animate-pop">
                  {inCart}
                </span>
              )}

              {isOut && (
                <span className="absolute inset-x-0 bottom-0 bg-slate-900/75 py-1 text-center text-[10px] font-bold tracking-widest text-white uppercase">
                  Habis
                </span>
              )}
            </div>

            <p className="mt-2.5 line-clamp-2 min-h-[2.5em] text-[13px] leading-snug font-bold text-slate-800">
              {product.name}
            </p>

            <div className="mt-auto flex items-end justify-between gap-2 pt-1.5">
              <span className="text-sm font-extrabold tracking-tight text-slate-900 tabular-nums">
                {formatIDR(product.price)}
              </span>
              <span
                className={cn(
                  'pb-0.5 text-[10px] font-semibold',
                  isLow ? 'text-amber-600' : 'text-slate-400',
                )}
              >
                {isOut ? 'Stok habis' : `Stok ${formatNumber(product.stock)}`}
              </span>
            </div>
          </button>
        )
      })}
    </div>
  )
}
