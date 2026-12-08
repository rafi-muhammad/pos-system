import { Package } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '../../components/ui/Badge'
import { Modal } from '../../components/ui/Modal'
import { imageUrl } from '../../lib/api'
import { cn } from '../../lib/cn'
import { formatIDR } from '../../lib/format'
import { useApp } from '../../store/AppStore'

export interface ProductProfitInsight {
  productId: string
  name: string
  qty: number
  revenue: number
  cogs: number
  profit: number
  marginPct: number
}

/** Product photo that falls back to a neutral placeholder, never an emoji. */
export function ProductAvatar({
  imageId,
  alt,
  variant = 'thumb',
  className,
}: {
  imageId?: string
  alt?: string
  variant?: 'thumb' | 'full'
  className?: string
}) {
  const [failed, setFailed] = useState<string | null>(null)
  const src = imageUrl(imageId, variant)
  if (!src || failed === imageId) {
    return (
      <span
        className={cn(
          'grid shrink-0 place-items-center bg-paper text-muted',
          className,
        )}
      >
        <Package className="size-1/2" strokeWidth={1.6} />
      </span>
    )
  }
  return (
    <img
      src={src}
      alt={alt ?? ''}
      loading="lazy"
      onError={() => setFailed(imageId ?? null)}
      className={cn('shrink-0 object-cover', className)}
    />
  )
}

export function ProductDetailModal({
  insight,
  onClose,
}: {
  insight: ProductProfitInsight | null
  onClose: () => void
}) {
  const { state } = useApp()
  const product = insight
    ? state.products.find((item) => item.id === insight.productId)
    : undefined
  const category = product
    ? state.categories.find((item) => item.id === product.categoryId)
    : undefined

  if (!insight) return null

  const stats = [
    { label: 'Harga jual', value: product ? formatIDR(product.price) : '-' },
    { label: 'Modal per item', value: product ? formatIDR(product.cost) : '-' },
    { label: 'Stok saat ini', value: product ? `${product.stock} pcs` : '-' },
    { label: 'Terjual di periode', value: `${insight.qty} pcs` },
    { label: 'Omzet periode', value: formatIDR(insight.revenue) },
    { label: 'HPP periode', value: formatIDR(insight.cogs) },
    { label: 'Laba kotor', value: formatIDR(insight.profit) },
    { label: 'Margin', value: `${insight.marginPct}%` },
  ]

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title="Detail produk"
      description="Ringkasan menu dan kontribusinya pada periode laporan."
    >
      <div className="flex flex-col gap-5 sm:flex-row">
        <ProductAvatar
          imageId={product?.imageId}
          alt={product?.name ?? insight.name}
          variant="full"
          className="aspect-[4/3] w-full rounded-2xl ring-1 ring-line sm:w-64"
        />

        <div className="min-w-0 flex-1">
          <h3 className="text-xl font-bold tracking-tight text-ink">
            {product?.name ?? insight.name}
          </h3>
          <p className="mt-1 text-[13px] text-muted">
            {product?.sku ?? 'Tanpa SKU'}
            {category ? ` · ${category.name}` : ''}
          </p>

          <div className="mt-2 flex flex-wrap gap-1.5">
            {product && (
              <Badge variant={product.active ? 'success' : 'warning'}>
                {product.active ? 'Aktif' : 'Nonaktif'}
              </Badge>
            )}
            {product && product.stock === 0 && (
              <Badge variant="danger">Stok habis</Badge>
            )}
          </div>

          <p className="mt-3 text-[13px] leading-relaxed text-muted">
            {product?.description?.trim() ||
              'Belum ada deskripsi tambahan untuk produk ini.'}
          </p>
        </div>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-2.5">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-line bg-paper/50 px-3.5 py-2.5"
          >
            <dt className="text-[11px] font-semibold tracking-wide text-muted uppercase">
              {stat.label}
            </dt>
            <dd className="mt-0.5 text-[14px] font-bold text-ink tabular-nums">
              {stat.value}
            </dd>
          </div>
        ))}
      </dl>
    </Modal>
  )
}
