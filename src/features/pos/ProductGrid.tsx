import { PackageSearch } from 'lucide-react'
import type { Product } from '../../types'
import { EmptyState } from '../../components/ui/EmptyState'
import { ProductThumb } from '../../components/ui/ProductThumb'
import { cn } from '../../lib/cn'
import { formatNumber, formatIDR } from '../../lib/format'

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
      <div className="rounded-panel border border-dashed border-line bg-surface">
        <EmptyState
          icon={<PackageSearch className="size-5" />}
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
              'group relative flex flex-col rounded-panel border border-line bg-surface p-2 text-left transition-colors',
              isOut ? 'cursor-not-allowed opacity-55' : 'hover:border-ink/35',
            )}
          >
            <div
              className={cn(
                'relative aspect-[4/3] w-full overflow-hidden rounded-control',
                isOut && 'grayscale',
              )}
            >
              <ProductThumb
                imageId={product.imageId}
                emoji={product.emoji}
                alt={product.name}
                className="size-full text-4xl"
              />

              {inCart > 0 && !isOut && (
                <span className="absolute top-1.5 right-1.5 grid min-w-6 place-items-center rounded-control bg-ink px-1.5 py-0.5 text-xs font-semibold text-surface">
                  {inCart}
                </span>
              )}

              {isOut && (
                <span className="absolute inset-x-0 bottom-0 bg-surface/90 py-1 text-center text-xs font-semibold text-ink">
                  Habis
                </span>
              )}
            </div>

            <p className="mt-2 line-clamp-2 min-h-[2.5em] text-[13px] leading-snug font-medium text-ink">
              {product.name}
            </p>

            <div className="mt-auto flex items-end justify-between gap-2 pt-1">
              <span className="font-display text-lg leading-none font-semibold text-ink tabular-nums">
                {formatIDR(product.price)}
              </span>
              <span
                className={cn(
                  'pb-0.5 text-xs',
                  isLow ? 'text-amber-700' : 'text-muted',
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
