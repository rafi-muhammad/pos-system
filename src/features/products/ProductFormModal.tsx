import { useEffect, useRef, useState } from 'react'
import { ImagePlus, Loader2, Save, Sparkles, Trash2 } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Field, Input, Select } from '../../components/ui/Input'
import { Modal } from '../../components/ui/Modal'
import { Switch } from '../../components/ui/Switch'
import { useToast } from '../../components/ui/Toast'
import { errorMessage, imageUrl } from '../../lib/api'
import { cn } from '../../lib/cn'
import { formatIDR } from '../../lib/format'
import { useApp } from '../../store/AppStore'
import type { CategoryId, Product } from '../../types'

interface Draft {
  name: string
  sku: string
  categoryId: CategoryId
  emoji: string
  price: string
  cost: string
  stock: string
  active: boolean
}

const emptyDraft: Draft = {
  name: '',
  sku: '',
  categoryId: 'main',
  emoji: '🍽️',
  price: '',
  cost: '',
  stock: '',
  active: true,
}

interface FormErrors {
  name?: string
  price?: string
  stock?: string
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024

export function ProductFormModal({
  open,
  onClose,
  product,
}: {
  open: boolean
  onClose: () => void
  product: Product | null
}) {
  const { state, saveProduct } = useApp()
  const toast = useToast()
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [errors, setErrors] = useState<FormErrors>({})
  const [file, setFile] = useState<File | null>(null)
  const [removeImage, setRemoveImage] = useState(false)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [imageError, setImageError] = useState('')
  const [busy, setBusy] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const previewRef = useRef<string | null>(null)

  const replacePreview = (url: string | null) => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    previewRef.current = url
    setPreviewUrl(url)
  }

  useEffect(() => {
    return () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    }
  }, [])

  useEffect(() => {
    if (!open) return

    setErrors({})
    setImageError('')
    setFile(null)
    setRemoveImage(false)
    setBusy(false)
    replacePreview(null)

    if (product) {
      setDraft({
        name: product.name,
        sku: product.sku,
        categoryId: product.categoryId,
        emoji: product.emoji,
        price: String(product.price),
        cost: String(product.cost),
        stock: String(product.stock),
        active: product.active,
      })
    } else {
      const firstActive = state.categories.find((category) => category.active)
      setDraft({
        ...emptyDraft,
        categoryId: firstActive?.id ?? '',
      })
    }
  }, [open, product, state.categories])

  const update = <Key extends keyof Draft>(key: Key, value: Draft[Key]) => {
    setDraft((current) => ({ ...current, [key]: value }))
  }

  const handleFile = (selected: File | undefined) => {
    if (!selected) return
    setImageError('')
    if (!selected.type.startsWith('image/')) {
      setImageError('File harus berupa gambar.')
      return
    }
    if (selected.size > MAX_IMAGE_BYTES) {
      setImageError('Ukuran gambar maksimal 5 MB.')
      return
    }
    setFile(selected)
    setRemoveImage(false)
    replacePreview(URL.createObjectURL(selected))
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleRemoveImage = () => {
    setFile(null)
    setRemoveImage(Boolean(product?.imageId))
    replacePreview(null)
    setImageError('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const price = Number(draft.price) || 0
  const cost = Number(draft.cost) || 0
  const margin = price > 0 ? Math.round(((price - cost) / price) * 100) : 0
  const hasImage = Boolean(file) || (Boolean(product?.imageId) && !removeImage)
  const preview = previewUrl ?? null

  const handleSave = async () => {
    const nextErrors: FormErrors = {}
    if (!draft.name.trim()) nextErrors.name = 'Nama produk wajib diisi.'
    if (!draft.price || Number(draft.price) <= 0)
      nextErrors.price = 'Harga jual harus lebih dari 0.'
    if (draft.stock !== '' && Number(draft.stock) < 0)
      nextErrors.stock = 'Stok tidak boleh negatif.'

    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setBusy(true)
    try {
      const saved = await saveProduct(
        {
          id: product?.id,
          name: draft.name.trim(),
          sku: draft.sku.trim() || undefined,
          categoryId: draft.categoryId,
          emoji: draft.emoji.trim() || '🍽️',
          price: Math.round(Number(draft.price)),
          cost: Math.round(Number(draft.cost) || 0),
          stock: Math.max(0, Math.floor(Number(draft.stock) || 0)),
          active: draft.active,
        },
        { file, removeImage },
      )
      toast({
        title: product ? 'Produk diperbarui' : 'Produk ditambahkan',
        description: `${saved.name} · ${formatIDR(saved.price)}`,
      })
      onClose()
    } catch (caught) {
      toast({
        title: 'Gagal menyimpan produk',
        description: errorMessage(caught),
        variant: 'error',
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={product ? 'Ubah Produk' : 'Tambah Produk'}
      description={
        product
          ? 'Perbarui detail menu yang tampil di kasir.'
          : 'Menu baru langsung tersedia di halaman kasir.'
      }
      size="lg"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Batal
          </Button>
          <Button onClick={() => void handleSave()} disabled={busy}>
            {busy ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Save className="size-4" />
            )}
            {busy
              ? 'Menyimpan…'
              : product
                ? 'Simpan Perubahan'
                : 'Tambah Produk'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault()
            handleFile(event.dataTransfer.files[0])
          }}
          className="flex items-center gap-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 p-3"
        >
          <div className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-xl bg-gradient-to-br from-orange-50 to-amber-100 text-4xl">
            {preview ? (
              <img
                src={preview}
                alt="Pratinjau produk"
                className="size-full object-cover"
              />
            ) : product?.imageId && !removeImage ? (
              <img
                src={
                  imageUrl(product.imageId, 'thumb') ??
                  `/api/v1/images/${encodeURIComponent(product.imageId)}?variant=thumb`
                }
                alt="Foto produk"
                className="size-full object-cover"
              />
            ) : (
              <span>{draft.emoji || '🍽️'}</span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-slate-800">
              Foto produk{' '}
              <span className="font-medium text-slate-400">(opsional)</span>
            </p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
              Tarik & lepas gambar, atau pilih file. JPG/PNG/WebP maks. 5 MB —
              server mengompres otomatis.
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => fileInputRef.current?.click()}
                disabled={busy}
              >
                <ImagePlus className="size-4" />
                {hasImage ? 'Ganti foto' : 'Pilih foto'}
              </Button>
              {hasImage && (
                <Button
                  type="button"
                  size="sm"
                  variant="dangerGhost"
                  onClick={handleRemoveImage}
                  disabled={busy}
                >
                  <Trash2 className="size-4" />
                  Hapus
                </Button>
              )}
            </div>
            {imageError && (
              <p className="mt-1.5 text-[11px] font-semibold text-red-600">
                {imageError}
              </p>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
            className="hidden"
            onChange={(event) => handleFile(event.target.files?.[0])}
          />
        </div>

        <Field label="Nama produk" required error={errors.name}>
          <Input
            value={draft.name}
            onChange={(event) => update('name', event.target.value)}
            placeholder="Contoh: Nasi Goreng Kampung"
            autoFocus
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Kategori">
            <Select
              value={draft.categoryId}
              onChange={(event) =>
                update('categoryId', event.target.value as CategoryId)
              }
            >
              {state.categories.filter(
                (category) => category.active || category.id === draft.categoryId,
              ).length === 0 && (
                <option value="" disabled>
                  Belum ada kategori aktif
                </option>
              )}
              {state.categories
                .filter(
                  (category) => category.active || category.id === draft.categoryId,
                )
                .map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.icon} {category.name}
                    {category.active ? '' : ' (nonaktif)'}
                  </option>
                ))}
            </Select>
          </Field>

          <Field label="SKU" hint="Kosongkan untuk dibuat otomatis">
            <Input
              value={draft.sku}
              onChange={(event) => update('sku', event.target.value)}
              placeholder="MKN-010"
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-[1fr_110px]">
          <Field label="Harga jual" required error={errors.price}>
            <Input
              type="number"
              min={0}
              step={500}
              value={draft.price}
              onChange={(event) => update('price', event.target.value)}
              placeholder="35000"
              trailing="Rp"
            />
          </Field>

          <Field
            label="Emoji cadangan"
            hint="Dipakai hanya jika produk belum punya foto"
          >
            <Input
              value={draft.emoji}
              onChange={(event) => update('emoji', event.target.value)}
              placeholder="🍽️"
              className="text-center text-lg"
              maxLength={4}
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Harga modal" hint="Dipakai untuk hitung margin">
            <Input
              type="number"
              min={0}
              step={500}
              value={draft.cost}
              onChange={(event) => update('cost', event.target.value)}
              placeholder="15000"
              trailing="Rp"
            />
          </Field>

          <Field label="Stok tersedia" error={errors.stock}>
            <Input
              type="number"
              min={0}
              value={draft.stock}
              onChange={(event) => update('stock', event.target.value)}
              placeholder="20"
              trailing="pcs"
            />
          </Field>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
          <div>
            <p className="text-[13px] font-semibold text-slate-800">
              Tampilkan di kasir
            </p>
            <p className="text-xs text-slate-500">
              Produk nonaktif tidak muncul di halaman kasir.
            </p>
          </div>
          <Switch
            checked={draft.active}
            onChange={(checked) => update('active', checked)}
            label="Tampilkan produk di kasir"
          />
        </div>

        <div
          className={cn(
            'flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-xs',
            price > 0
              ? 'bg-primary-50 text-primary-800'
              : 'bg-slate-50 text-slate-500',
          )}
        >
          <span className="flex items-center gap-1.5 font-semibold">
            <Sparkles className="size-3.5" />
            Margin keuntungan
          </span>
          <span className="font-bold">
            {price > 0
              ? `${margin}% · Laba ${formatIDR(price - cost)}`
              : 'Isi harga jual dulu'}
          </span>
        </div>
      </div>
    </Modal>
  )
}
