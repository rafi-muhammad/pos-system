import {
  ArrowDown,
  ArrowUp,
  Check,
  ImagePlus,
  Pencil,
  Plus,
  Tags,
  Trash2,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { CategoryThumb } from '../../components/ui/CategoryThumb'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { Input } from '../../components/ui/Input'
import { Modal } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'
import { errorMessage } from '../../lib/api'
import { cn } from '../../lib/cn'
import { useApp } from '../../store/AppStore'
import type { Category } from '../../types'

interface CategoryDraft {
  name: string
  icon: string
}

const emptyDraft: CategoryDraft = { name: '', icon: '🍽️' }
const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,image/avif'

export function CategoryManagerModal({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const { state, saveCategory, deleteCategory, moveCategory } = useApp()
  const toast = useToast()
  const [draft, setDraft] = useState<CategoryDraft>(emptyDraft)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editing, setEditing] = useState<CategoryDraft>(emptyDraft)
  const [busy, setBusy] = useState(false)
  const [deleting, setDeleting] = useState<Category | null>(null)

  const [createFile, setCreateFile] = useState<File | null>(null)
  const [createPreview, setCreatePreview] = useState<string | null>(null)
  const [editFile, setEditFile] = useState<File | null>(null)
  const [editPreview, setEditPreview] = useState<string | null>(null)
  const [editRemoveImage, setEditRemoveImage] = useState(false)
  const [imageError, setImageError] = useState('')

  const createInputRef = useRef<HTMLInputElement>(null)
  const editInputRef = useRef<HTMLInputElement>(null)
  const createPreviewRef = useRef<string | null>(null)
  const editPreviewRef = useRef<string | null>(null)

  const replacePreview = (kind: 'create' | 'edit', url: string | null) => {
    const ref = kind === 'create' ? createPreviewRef : editPreviewRef
    if (ref.current) URL.revokeObjectURL(ref.current)
    ref.current = url
    if (kind === 'create') setCreatePreview(url)
    else setEditPreview(url)
  }

  const resetCreateImage = () => {
    setCreateFile(null)
    replacePreview('create', null)
    if (createInputRef.current) createInputRef.current.value = ''
  }

  const resetEditImage = () => {
    setEditFile(null)
    setEditRemoveImage(false)
    replacePreview('edit', null)
    if (editInputRef.current) editInputRef.current.value = ''
  }

  useEffect(() => {
    return () => {
      if (createPreviewRef.current)
        URL.revokeObjectURL(createPreviewRef.current)
      if (editPreviewRef.current) URL.revokeObjectURL(editPreviewRef.current)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    setDraft(emptyDraft)
    setEditingId(null)
    setEditing(emptyDraft)
    setBusy(false)
    setDeleting(null)
    setImageError('')
    resetCreateImage()
    resetEditImage()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const counts = useMemo(() => {
    const map: Record<string, number> = {}
    for (const product of state.products) {
      map[product.categoryId] = (map[product.categoryId] ?? 0) + 1
    }
    return map
  }, [state.products])

  const categories = state.categories

  const pickFile = (selected: File | undefined, kind: 'create' | 'edit') => {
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
    const url = URL.createObjectURL(selected)
    if (kind === 'create') {
      setCreateFile(selected)
      replacePreview('create', url)
    } else {
      setEditFile(selected)
      setEditRemoveImage(false)
      replacePreview('edit', url)
    }
  }

  const run = async (task: () => Promise<unknown>, success: string) => {
    setBusy(true)
    try {
      await task()
      toast({ title: success, variant: 'success' })
      return true
    } catch (caught) {
      toast({
        title: 'Gagal memproses kategori',
        description: errorMessage(caught),
        variant: 'error',
      })
      return false
    } finally {
      setBusy(false)
    }
  }

  const handleCreate = async () => {
    const name = draft.name.trim()
    const icon = draft.icon.trim()
    if (!name) {
      toast({ title: 'Nama kategori wajib diisi', variant: 'error' })
      return
    }
    const ok = await run(
      () => saveCategory({ name, icon: icon || '🍽️' }, { file: createFile }),
      'Kategori ditambahkan',
    )
    if (ok) {
      setDraft(emptyDraft)
      resetCreateImage()
    }
  }

  const startEdit = (category: Category) => {
    setEditingId(category.id)
    setEditing({ name: category.name, icon: category.icon })
    resetEditImage()
    setImageError('')
  }

  const handleUpdate = async () => {
    if (!editingId) return
    const name = editing.name.trim()
    if (!name) {
      toast({ title: 'Nama kategori wajib diisi', variant: 'error' })
      return
    }
    const ok = await run(
      () =>
        saveCategory(
          {
            id: editingId,
            name,
            icon: editing.icon.trim() || '🍽️',
          },
          { file: editFile, removeImage: editRemoveImage },
        ),
      'Kategori diperbarui',
    )
    if (ok) {
      setEditingId(null)
      resetEditImage()
    }
  }

  const handleToggle = async (category: Category) => {
    await run(
      () =>
        saveCategory({
          id: category.id,
          name: category.name,
          icon: category.icon,
          active: !category.active,
        }),
      category.active ? 'Kategori dinonaktifkan' : 'Kategori diaktifkan',
    )
  }

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        size="lg"
        title="Kelola Kategori"
        description="Atur nama, ikon/foto, status tampil, dan urutan kategori di kasir."
      >
        <div className="space-y-4">
          <div className="rounded-panel border border-line bg-paper/60 p-3">
            <p className="mb-2 text-xs font-semibold text-muted ">
              Kategori baru
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                value={draft.icon}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    icon: event.target.value,
                  }))
                }
                placeholder="🍽️"
                maxLength={4}
                aria-label="Ikon kategori"
                className="text-center text-lg sm:w-20"
              />
              <Input
                value={draft.name}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
                onKeyDown={(event) => {
                  if (event.key === 'Enter') void handleCreate()
                }}
                placeholder="Nama kategori, contoh: Minuman Panas"
                aria-label="Nama kategori baru"
                className="flex-1"
              />
              <Button
                onClick={() => void handleCreate()}
                loading={busy}
                className="shrink-0"
              >
                <Plus className="size-4" />
                Tambah
              </Button>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-2">
              {createPreview ? (
                <img
                  src={createPreview}
                  alt="Pratinjau foto kategori"
                  className="size-9 rounded-control object-cover ring-1 ring-line"
                />
              ) : (
                <CategoryThumb
                  icon={draft.icon || '🍽️'}
                  className="size-9 rounded-control bg-surface text-lg ring-1 ring-line"
                />
              )}
              <Button
                size="sm"
                variant="secondary"
                onClick={() => createInputRef.current?.click()}
                disabled={busy}
              >
                <ImagePlus className="size-4" />
                {createFile ? 'Ganti foto' : 'Pilih foto'}
              </Button>
              {createFile && (
                <Button size="sm" variant="ghost" onClick={resetCreateImage}>
                  <X className="size-4" />
                  Batalkan
                </Button>
              )}
              <span className="text-xs text-muted">
                Opsional, JPG/PNG/WebP, maks. 5 MB
              </span>
            </div>
            {imageError && (
              <p className="mt-1 text-xs font-semibold text-red-600">
                {imageError}
              </p>
            )}
            <input
              ref={createInputRef}
              type="file"
              accept={ACCEPT}
              className="hidden"
              onChange={(event) => {
                pickFile(event.target.files?.[0], 'create')
                event.target.value = ''
              }}
            />
          </div>

          {categories.length === 0 ? (
            <div className="flex flex-col items-center py-8 text-center">
              <span className="grid size-12 place-items-center rounded-panel bg-primary-50 text-primary-500">
                <Tags className="size-5" />
              </span>
              <p className="mt-3 text-sm font-semibold text-ink/80">
                Belum ada kategori
              </p>
              <p className="mt-1 text-xs text-muted">
                Tambahkan kategori pertama untuk mengelompokkan menu.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-line rounded-panel border border-line bg-surface">
              {categories.map((category, index) => {
                const count = counts[category.id] ?? 0
                const isEditing = editingId === category.id
                return (
                  <li
                    key={category.id}
                    className="flex items-start gap-2 px-3 py-2.5"
                  >
                    <div className="flex flex-col gap-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          void run(
                            () => moveCategory(category.id, 'up'),
                            'Urutan kategori diperbarui',
                          )
                        }
                        disabled={busy || index === 0}
                        className="grid size-5 place-items-center rounded text-muted transition hover:bg-paper hover:text-ink/80 disabled:opacity-30"
                        aria-label={`Naikkan ${category.name}`}
                      >
                        <ArrowUp className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void run(
                            () => moveCategory(category.id, 'down'),
                            'Urutan kategori diperbarui',
                          )
                        }
                        disabled={busy || index === categories.length - 1}
                        className="grid size-5 place-items-center rounded text-muted transition hover:bg-paper hover:text-ink/80 disabled:opacity-30"
                        aria-label={`Turunkan ${category.name}`}
                      >
                        <ArrowDown className="size-3.5" />
                      </button>
                    </div>

                    {isEditing ? (
                      <div className="flex min-w-0 flex-1 flex-col gap-2">
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                          <Input
                            value={editing.icon}
                            onChange={(event) =>
                              setEditing((current) => ({
                                ...current,
                                icon: event.target.value,
                              }))
                            }
                            maxLength={4}
                            aria-label="Ikon kategori"
                            className="text-center text-lg sm:w-16"
                          />
                          <Input
                            value={editing.name}
                            onChange={(event) =>
                              setEditing((current) => ({
                                ...current,
                                name: event.target.value,
                              }))
                            }
                            onKeyDown={(event) => {
                              if (event.key === 'Enter') void handleUpdate()
                            }}
                            aria-label="Nama kategori"
                            className="flex-1"
                            autoFocus
                          />
                          <div className="flex gap-1.5">
                            <Button
                              size="sm"
                              onClick={() => void handleUpdate()}
                              loading={busy}
                            >
                              <Check className="size-4" />
                              Simpan
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => {
                                setEditingId(null)
                                resetEditImage()
                                setImageError('')
                              }}
                            >
                              <X className="size-4" />
                            </Button>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {editPreview ? (
                            <img
                              src={editPreview}
                              alt="Pratinjau foto kategori"
                              className="size-9 rounded-control object-cover ring-1 ring-line"
                            />
                          ) : (
                            <CategoryThumb
                              imageId={
                                editRemoveImage ? undefined : category.imageId
                              }
                              icon={editing.icon || '🍽️'}
                              alt={category.name}
                              className="size-9 rounded-control bg-paper text-lg ring-1 ring-line"
                            />
                          )}
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => editInputRef.current?.click()}
                            disabled={busy}
                          >
                            <ImagePlus className="size-4" />
                            {category.imageId || editFile
                              ? 'Ganti foto'
                              : 'Pilih foto'}
                          </Button>
                          {editFile ? (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                resetEditImage()
                                setImageError('')
                              }}
                            >
                              <X className="size-4" />
                              Batalkan foto baru
                            </Button>
                          ) : category.imageId && !editRemoveImage ? (
                            <Button
                              size="sm"
                              variant="dangerGhost"
                              onClick={() => setEditRemoveImage(true)}
                            >
                              <Trash2 className="size-4" />
                              Hapus foto
                            </Button>
                          ) : editRemoveImage ? (
                            <button
                              type="button"
                              onClick={() => setEditRemoveImage(false)}
                              className="text-xs font-semibold text-muted underline hover:text-ink/80"
                            >
                              Urungkan hapus foto
                            </button>
                          ) : null}
                          {editRemoveImage && (
                            <span className="text-xs font-semibold text-amber-600">
                              Foto dihapus saat disimpan
                            </span>
                          )}
                        </div>
                        {imageError && (
                          <p className="text-xs font-semibold text-red-600">
                            {imageError}
                          </p>
                        )}
                        <input
                          ref={editInputRef}
                          type="file"
                          accept={ACCEPT}
                          className="hidden"
                          onChange={(event) => {
                            pickFile(event.target.files?.[0], 'edit')
                            event.target.value = ''
                          }}
                        />
                      </div>
                    ) : (
                      <>
                        <CategoryThumb
                          imageId={category.imageId}
                          icon={category.icon}
                          alt={category.name}
                          className={cn(
                            'size-10 rounded-control bg-paper text-lg',
                            !category.active && 'opacity-50',
                          )}
                        />
                        <div className="min-w-0 flex-1 pt-1">
                          <div className="flex items-center gap-2">
                            <p
                              className={cn(
                                'truncate text-[13px] font-semibold text-ink',
                                !category.active && 'text-muted line-through',
                              )}
                            >
                              {category.name}
                            </p>
                            {!category.active && (
                              <Badge variant="warning">Nonaktif</Badge>
                            )}
                          </div>
                          <p className="text-xs text-muted">
                            {count} produk
                            {category.imageId ? ', ada foto' : ', tanpa foto'}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1 pt-0.5">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => void handleToggle(category)}
                            disabled={busy}
                            className="h-8 px-2 text-xs"
                          >
                            {category.active ? 'Nonaktifkan' : 'Aktifkan'}
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => startEdit(category)}
                            disabled={busy}
                            aria-label={`Ubah ${category.name}`}
                          >
                            <Pencil className="size-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="dangerGhost"
                            onClick={() => setDeleting(category)}
                            disabled={busy || count > 0}
                            title={
                              count > 0
                                ? 'Tidak bisa dihapus: masih dipakai produk'
                                : 'Hapus kategori'
                            }
                            aria-label={`Hapus ${category.name}`}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      </>
                    )}
                  </li>
                )
              })}
            </ul>
          )}

          <p className="text-xs leading-relaxed text-muted">
            Kategori yang masih dipakai produk tidak dapat dihapus, tetapi bisa
            dinonaktifkan agar tidak muncul di kasir. Minimal satu kategori
            harus tetap aktif. Foto kategori dipakai sebagai visual; emoji
            menjadi cadangan bila belum ada foto.
          </p>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return
          const target = deleting
          void run(() => deleteCategory(target.id), 'Kategori dihapus')
        }}
        title={`Hapus kategori "${deleting?.name ?? ''}"?`}
        description="Kategori akan dihapus permanen. Tindakan ini hanya bisa dilakukan karena kategori belum dipakai produk."
        confirmLabel="Hapus kategori"
      />
    </>
  )
}
