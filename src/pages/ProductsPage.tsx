import {
  Boxes,
  CircleDollarSign,
  PackageX,
  Pencil,
  Plus,
  Search,
  Tags,
  Trash2,
  TrendingDown,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { EmptyState } from '../components/ui/EmptyState'
import { Input, Select } from '../components/ui/Input'
import { PageHeader } from '../components/ui/PageHeader'
import { ProductThumb } from '../components/ui/ProductThumb'
import { CategoryThumb } from '../components/ui/CategoryThumb'
import { useToast } from '../components/ui/Toast'
import { ProductFormModal } from '../features/products/ProductFormModal'
import { CategoryManagerModal } from '../features/products/CategoryManagerModal'
import { StockManagerModal } from '../features/products/StockManagerModal'
import { errorMessage } from '../lib/api'
import { formatIDR, formatNumber } from '../lib/format'
import { can } from '../lib/permissions'
import { selectCurrentUser, useApp } from '../store/AppStore'
import type { CategoryId, Product } from '../types'

type CategoryFilter = CategoryId | 'all'
type StockFilter = 'all' | 'low' | 'out' | 'safe'

export function ProductsPage() {
  const { state, deleteProduct } = useApp()
  const toast = useToast()
  const user = selectCurrentUser(state)
  const canWrite = can(user?.role, 'product:write')
  const canManageCategories = can(user?.role, 'category:write')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<CategoryFilter>('all')
  const [stockFilter, setStockFilter] = useState<StockFilter>('all')
  const [formOpen, setFormOpen] = useState(false)
  const [categoryOpen, setCategoryOpen] = useState(false)
  const [editing, setEditing] = useState<Product | null>(null)
  const [deleting, setDeleting] = useState<Product | null>(null)
  const [stockProduct, setStockProduct] = useState<Product | null>(null)

  const products = state.products
  const categories = state.categories

  const stats = useMemo(() => {
    const low = products.filter(
      (product) => product.stock > 0 && product.stock <= 5,
    ).length
    const out = products.filter((product) => product.stock === 0).length
    const value = products.reduce(
      (sum, product) => sum + product.cost * product.stock,
      0,
    )
    return { total: products.length, low, out, value }
  }, [products])

  const filtered = useMemo(() => {
    const keyword = search.trim().toLowerCase()
    return products
      .filter((product) => category === 'all' || product.categoryId === category)
      .filter((product) => {
        if (stockFilter === 'low')
          return product.stock > 0 && product.stock <= 5
        if (stockFilter === 'out') return product.stock === 0
        if (stockFilter === 'safe') return product.stock > 5
        return true
      })
      .filter((product) => {
        if (!keyword) return true
        return (
          product.name.toLowerCase().includes(keyword) ||
          product.sku.toLowerCase().includes(keyword)
        )
      })
  }, [products, category, stockFilter, search])

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const openEdit = (product: Product) => {
    setEditing(product)
    setFormOpen(true)
  }

  const confirmDelete = async () => {
    if (!deleting) return
    const target = deleting
    try {
      await deleteProduct(target.id)
      toast({
        title: 'Produk dihapus',
        description: `${target.name} tidak lagi tampil di kasir.`,
        variant: 'info',
      })
    } catch (caught) {
      toast({
        title: 'Gagal menghapus produk',
        description: errorMessage(caught),
        variant: 'error',
      })
    } finally {
      setDeleting(null)
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={canWrite ? 'Katalog' : 'Katalog · mode baca'}
        title="Produk"
        description={
          canWrite
            ? 'Kelola menu, harga, stok, dan foto yang tersedia di kasir.'
            : 'Lihat daftar menu dan stok. Perubahan data produk hanya dapat dilakukan owner.'
        }
        actions={
          canWrite ? (
            <>
              {canManageCategories && (
                <Button
                  variant="secondary"
                  onClick={() => setCategoryOpen(true)}
                >
                  <Tags className="size-4" />
                  Kelola Kategori
                </Button>
              )}
              <Button onClick={openCreate}>
                <Plus className="size-4" />
                Tambah Produk
              </Button>
            </>
          ) : (
            <Badge variant="warning">
              Hanya baca
            </Badge>
          )
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          {
            label: 'Total produk',
            value: formatNumber(stats.total),
            icon: Boxes,
            color: 'bg-primary-50 text-primary-600',
          },
          {
            label: 'Stok menipis',
            value: formatNumber(stats.low),
            icon: TrendingDown,
            color: 'bg-amber-50 text-amber-600',
          },
          {
            label: 'Stok habis',
            value: formatNumber(stats.out),
            icon: PackageX,
            color: 'bg-red-50 text-red-500',
          },
          {
            label: 'Nilai inventori',
            value: formatIDR(stats.value),
            icon: CircleDollarSign,
            color: 'bg-emerald-50 text-emerald-600',
          },
        ].map((item) => (
          <Card
            key={item.label}
            className="flex flex-col gap-2.5 p-3.5 sm:flex-row sm:items-center sm:gap-3 sm:p-4"
          >
            <span
              className={`grid size-9 shrink-0 place-items-center rounded-xl sm:size-10 ${item.color}`}
            >
              <item.icon className="size-4 sm:size-5" />
            </span>
            <div className="min-w-0 w-full">
              <p className="text-[11px] font-semibold text-muted sm:text-[12px]">
                {item.label}
              </p>
              <p className="truncate text-[16px] font-semibold tracking-tight text-ink tabular-nums sm:text-lg">
                {item.value}
              </p>
            </div>
          </Card>
        ))}
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center">
          <div className="flex-1">
            <Input
              icon={Search}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari nama produk atau SKU…"
              aria-label="Cari produk"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <Select
              compact
              value={category}
              onChange={(event) =>
                setCategory(event.target.value as CategoryFilter)
              }
              className="sm:w-44"
              aria-label="Filter kategori"
            >
              <option value="all">Semua kategori</option>
              {categories.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                  {item.active ? '' : ' (nonaktif)'}
                </option>
              ))}
            </Select>
            <Select
              compact
              value={stockFilter}
              onChange={(event) =>
                setStockFilter(event.target.value as StockFilter)
              }
              className="sm:w-40"
              aria-label="Filter stok"
            >
              <option value="all">Semua stok</option>
              <option value="safe">Stok aman</option>
              <option value="low">Stok menipis</option>
              <option value="out">Stok habis</option>
            </Select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left">
            <thead className="bg-paper/80 text-[11px] font-bold tracking-wider text-muted uppercase">
              <tr>
                <th className="px-5 py-3">Produk</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Harga</th>
                <th className="px-4 py-3">Stok</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((product) => {
                const categoryInfo = categories.find(
                  (item) => item.id === product.categoryId,
                )
                return (
                  <tr
                    key={product.id}
                    className="transition hover:bg-paper/70"
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <ProductThumb
                          imageId={product.imageId}
                          emoji={product.emoji}
                          alt={product.name}
                          className="size-10 shrink-0 rounded-xl text-lg"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-[14px] font-bold text-ink">
                            {product.name}
                          </p>
                          <p className="text-[12px] text-muted">
                            {product.sku}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 rounded-full bg-paper px-2.5 py-1 text-[12px] font-semibold text-muted">
                        <CategoryThumb
                          imageId={categoryInfo?.imageId}
                          icon={categoryInfo?.icon ?? '🍽️'}
                          alt={categoryInfo?.name}
                          className="size-4 rounded text-[12px]"
                        />
                        {categoryInfo?.name ?? 'Tanpa kategori'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-[14px] font-bold text-ink tabular-nums">
                        {formatIDR(product.price)}
                      </p>
                      <p className="text-[12px] text-muted tabular-nums">
                        Modal {formatIDR(product.cost)}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      {product.stock === 0 ? (
                        <Badge variant="danger">
                          Habis
                        </Badge>
                      ) : product.stock <= 5 ? (
                        <Badge variant="warning">
                          {product.stock} tersisa
                        </Badge>
                      ) : (
                        <span className="text-[14px] font-semibold text-muted tabular-nums">
                          {formatNumber(product.stock)} pcs
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={product.active ? 'success' : 'neutral'}
                      >
                        {product.active ? 'Aktif' : 'Nonaktif'}
                      </Badge>
                    </td>
                    <td className="px-5 py-3">
                      {canWrite ? (
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setStockProduct(product)}
                            className="grid size-8 place-items-center rounded-lg text-muted transition hover:bg-emerald-50 hover:text-emerald-600"
                            aria-label={`Kelola stok ${product.name}`}
                            title="Stok masuk / opname"
                          >
                            <Boxes className="size-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(product)}
                            className="grid size-8 place-items-center rounded-lg text-muted transition hover:bg-primary-50 hover:text-primary-600"
                            aria-label={`Ubah ${product.name}`}
                          >
                            <Pencil className="size-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleting(product)}
                            className="grid size-8 place-items-center rounded-lg text-muted transition hover:bg-red-50 hover:text-red-500"
                            aria-label={`Hapus ${product.name}`}
                          >
                            <Trash2 className="size-4" />
                          </button>
                        </div>
                      ) : (
                        <p className="text-right text-[12px] font-semibold text-muted">
                          Owner only
                        </p>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>

          {filtered.length === 0 && (
            <EmptyState
              icon={<Search className="size-6" />}
              title="Produk tidak ditemukan"
              description="Ubah kata kunci atau filter untuk melihat produk lain."
              action={
                canWrite ? (
                  <Button variant="secondary" onClick={openCreate}>
                    <Plus className="size-4" />
                    Tambah Produk
                  </Button>
                ) : undefined
              }
            />
          )}
        </div>

        <div className="flex flex-col gap-1 border-t border-line px-5 py-3 text-[12px] text-muted sm:flex-row sm:items-center sm:justify-between">
          <span>
            Menampilkan {filtered.length} dari {products.length} produk
          </span>
          <span>
            {canWrite
              ? 'Harga dan stok dapat diubah kapan saja'
              : 'Mode baca — hubungi owner untuk perubahan data'}
          </span>
        </div>
      </Card>

      <CategoryManagerModal
        open={categoryOpen}
        onClose={() => setCategoryOpen(false)}
      />

      <ProductFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        product={editing}
      />

      <StockManagerModal
        open={Boolean(stockProduct)}
        onClose={() => setStockProduct(null)}
        product={stockProduct}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        title="Hapus produk ini?"
        description={
          <>
            <strong className="text-ink/80">{deleting?.name}</strong> akan
            dihapus dari katalog dan keranjang aktif. Riwayat transaksi tetap
            tersimpan.
          </>
        }
        confirmLabel="Hapus Produk"
      />
    </div>
  )
}
