import {
  BarChart3,
  Eye,
  Pencil,
  RotateCcw,
  Save,
  ShieldCheck,
  Store,
  Trash2,
  UserPlus,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card, CardHeader } from '../components/ui/Card'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { EmptyState } from '../components/ui/EmptyState'
import { Field, Input, Select } from '../components/ui/Input'
import { Modal } from '../components/ui/Modal'
import { PageHeader } from '../components/ui/PageHeader'
import { Switch } from '../components/ui/Switch'
import { useToast } from '../components/ui/Toast'
import { Receipt } from '../features/pos/Receipt'
import { errorMessage } from '../lib/api'
import { initials } from '../lib/format'
import { roleLabels } from '../lib/permissions'
import { REPORT_CHARTS, REPORT_CHART_IDS } from '../lib/reportCharts'
import { useApp } from '../store/AppStore'
import type { Role, Settings, User } from '../types'

interface UserDraft {
  name: string
  username: string
  role: Role
  active: boolean
  pin: string
  currentPin: string
}

const emptyUserDraft: UserDraft = {
  name: '',
  username: '',
  role: 'kasir',
  active: true,
  pin: '',
  currentPin: '',
}

const usernamePattern = /^[a-z0-9._-]{3,32}$/

function clampPercent(value: number): number {
  if (Number.isNaN(value)) return 0
  return Math.min(100, Math.max(0, value))
}

function clampRupiah(value: number): number {
  if (Number.isNaN(value)) return 0
  return Math.min(1_000_000_000, Math.max(0, Math.round(value)))
}

export function SettingsPage() {
  const { state, saveSettings, changePin, updateUser, createUser, deleteUser, resetDemo } =
    useApp()
  const toast = useToast()
  const [draft, setDraft] = useState<Settings>(() => ({ ...state.settings }))
  const [resetOpen, setResetOpen] = useState(false)
  const [staffOpen, setStaffOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [userDraft, setUserDraft] = useState<UserDraft>(emptyUserDraft)
  const [userError, setUserError] = useState('')
  const [deletingUser, setDeletingUser] = useState<User | null>(null)
  const [saving, setSaving] = useState(false)
  const [busyUser, setBusyUser] = useState<string | null>(null)

  const currentUserId = state.session?.userId

  useEffect(() => {
    setDraft({ ...state.settings })
  }, [state.settings])

  function update<Key extends keyof Settings>(key: Key, value: Settings[Key]) {
    setDraft((current) => ({ ...current, [key]: value }))
  }

  const enabledCharts = draft.reportCharts ?? REPORT_CHART_IDS
  const dirty = JSON.stringify(draft) !== JSON.stringify(state.settings)

  const resetDraft = () => setDraft({ ...state.settings })

  function toggleChart(id: string) {
    const next = enabledCharts.includes(id)
      ? enabledCharts.filter((chartId) => chartId !== id)
      : [...enabledCharts, id]
    update('reportCharts', next)
  }

  const handleSave = async () => {
    if (!draft.storeName.trim()) {
      toast({
        title: 'Nama toko wajib diisi',
        description: 'Nama toko muncul di struk pembayaran.',
        variant: 'error',
      })
      return
    }

    const next: Settings = {
      ...draft,
      storeName: draft.storeName.trim(),
      tagline: draft.tagline.trim(),
      address: draft.address.trim(),
      phone: draft.phone.trim(),
      cashier: draft.cashier.trim() || 'Kasir',
      taxPct: clampPercent(draft.taxPct),
      servicePct: clampPercent(draft.servicePct),
      cashierDiscountLimitPct: clampPercent(draft.cashierDiscountLimitPct),
      monthlyTarget: clampRupiah(draft.monthlyTarget),
      reportCharts:
        draft.reportCharts &&
        draft.reportCharts.length < REPORT_CHART_IDS.length
          ? REPORT_CHART_IDS.filter((id) => draft.reportCharts?.includes(id))
          : null,
    }

    setSaving(true)
    try {
      await saveSettings(next)
      toast({
        title: 'Pengaturan disimpan',
        description: 'Struk dan perhitungan kasir langsung diperbarui.',
      })
    } catch (caught) {
      toast({
        title: 'Gagal menyimpan pengaturan',
        description: errorMessage(caught),
        variant: 'error',
      })
    } finally {
      setSaving(false)
    }
  }

  const openCreateUser = () => {
    setEditingUser(null)
    setUserDraft(emptyUserDraft)
    setUserError('')
    setStaffOpen(true)
  }

  const openEditUser = (user: User) => {
    setEditingUser(user)
    setUserDraft({
      name: user.name,
      username: user.username,
      role: user.role,
      active: user.active,
      pin: '',
      currentPin: '',
    })
    setUserError('')
    setStaffOpen(true)
  }

  const handleSaveUser = async () => {
    const name = userDraft.name.trim()
    const username = userDraft.username.trim().toLowerCase()
    const pin = userDraft.pin.trim()
    const isSelf = Boolean(editingUser && editingUser.id === currentUserId)

    if (!name) {
      setUserError('Nama pengguna wajib diisi.')
      return
    }
    if (!usernamePattern.test(username)) {
      setUserError(
        'Username 3–32 karakter, hanya huruf kecil, angka, titik, garis bawah, atau tanda hubung.',
      )
      return
    }
    if (!editingUser && !/^\d{4,6}$/.test(pin)) {
      setUserError('PIN wajib diisi dengan 4–6 digit angka.')
      return
    }
    if (editingUser && pin && !/^\d{4,6}$/.test(pin)) {
      setUserError('PIN baru harus 4–6 digit angka.')
      return
    }
    if (editingUser && isSelf && pin && !/^\d{4,6}$/.test(userDraft.currentPin.trim())) {
      setUserError('Masukkan PIN lama untuk mengubah PIN Anda sendiri.')
      return
    }

    setBusyUser(editingUser?.id ?? 'new')
    setUserError('')
    try {
      if (editingUser) {
        await updateUser(editingUser.id, {
          name,
          username,
          role: userDraft.role,
          active: userDraft.active,
        })
        if (pin) {
          const result = await changePin(
            editingUser.id,
            pin,
            isSelf ? userDraft.currentPin.trim() : undefined,
          )
          toast({
            title: 'Pengguna diperbarui',
            description: result.signedOut
              ? 'PIN Anda berubah. Silakan masuk kembali dengan PIN baru.'
              : `${name} dapat login dengan PIN baru.`,
          })
        } else {
          toast({
            title: 'Pengguna diperbarui',
            description: `Data akun ${name} tersimpan.`,
          })
        }
      } else {
        await createUser({ name, username, role: userDraft.role, pin })
        toast({
          title: 'Pengguna ditambahkan',
          description: `${name} (@${username}) dapat login dengan PIN yang dibuat.`,
        })
      }
      setStaffOpen(false)
    } catch (caught) {
      setUserError(errorMessage(caught))
    } finally {
      setBusyUser(null)
    }
  }

  const handleDeleteUser = async () => {
    if (!deletingUser) return
    const target = deletingUser
    setBusyUser(target.id)
    try {
      await deleteUser(target.id)
      toast({
        title: 'Pengguna dihapus',
        description: `Akun ${target.name} dihapus permanen.`,
      })
    } catch (caught) {
      toast({
        title: 'Gagal menghapus pengguna',
        description: errorMessage(caught),
        variant: 'error',
      })
    } finally {
      setBusyUser(null)
      setDeletingUser(null)
    }
  }

  const handleReset = async () => {
    try {
      await resetDemo()
      toast({
        title: 'Data direset',
        description: 'Produk, transaksi, dan pengaturan kembali ke awal.',
        variant: 'info',
      })
    } catch (caught) {
      toast({
        title: 'Gagal mereset data',
        description: errorMessage(caught),
        variant: 'error',
      })
    }
  }

  const previewOrder = state.orders[0]

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Konfigurasi · Owner"
        title="Pengaturan"
        description="Profil warung, pajak, batas diskon kasir, chart laporan, akses kasir, dan akun pengguna. Semua disimpan dari satu tombol di bagian bawah."
      />

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          <Card>
            <CardHeader
              title="Profil toko"
              description="Informasi ini tercetak pada struk pelanggan."
              action={
                <span className="grid size-10 place-items-center rounded-xl bg-primary-50 text-primary-600">
                  <Store className="size-5" />
                </span>
              }
            />

            <div className="space-y-4 px-5 py-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Nama toko" required>
                  <Input
                    value={draft.storeName}
                    onChange={(event) =>
                      update('storeName', event.target.value)
                    }
                    placeholder="Warung Nusantara"
                  />
                </Field>
                <Field label="Tagline">
                  <Input
                    value={draft.tagline}
                    onChange={(event) => update('tagline', event.target.value)}
                    placeholder="Dapur Nusantara & Kopi"
                  />
                </Field>
              </div>

              <Field label="Alamat">
                <Input
                  value={draft.address}
                  onChange={(event) => update('address', event.target.value)}
                  placeholder="Jl. Melati Raya No. 24, Bandung"
                />
              </Field>

              <Field label="Nomor telepon">
                <Input
                  value={draft.phone}
                  onChange={(event) => update('phone', event.target.value)}
                  placeholder="0812-3456-7890"
                />
              </Field>

              <div className="grid gap-4 sm:grid-cols-3">
                <Field
                  label="Pajak (%)"
                  hint="Dihitung setelah diskon, default 11%."
                >
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={draft.taxPct}
                    onChange={(event) =>
                      update('taxPct', Number(event.target.value))
                    }
                    trailing="%"
                  />
                </Field>
                <Field
                  label="Biaya layanan (%)"
                  hint="Dapat dimatikan per pesanan di kasir."
                >
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={draft.servicePct}
                    onChange={(event) =>
                      update('servicePct', Number(event.target.value))
                    }
                    trailing="%"
                  />
                </Field>
                <Field
                  label="Batas diskon kasir (%)"
                  hint="Di atas batas ini perlu PIN owner."
                >
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={draft.cashierDiscountLimitPct}
                    onChange={(event) =>
                      update(
                        'cashierDiscountLimitPct',
                        Number(event.target.value),
                      )
                    }
                    trailing="%"
                  />
                </Field>
              </div>

              <Field
                label="Target omzet bulanan"
                hint="Dipakai untuk kartu target vs realisasi di Laporan. Isi 0 jika belum ada target."
              >
                <Input
                  type="number"
                  min={0}
                  step={100000}
                  value={draft.monthlyTarget}
                  onChange={(event) =>
                    update('monthlyTarget', Number(event.target.value))
                  }
                  className="sm:max-w-64"
                />
              </Field>

              <div className="flex items-start gap-2 rounded-xl bg-primary-50 px-4 py-3 text-[12px] leading-relaxed text-primary-800">
                <ShieldCheck className="mt-0.5 size-4 shrink-0" />
                <p>
                  Perubahan pajak dan biaya layanan berlaku untuk transaksi
                  baru. Transaksi lama tetap memakai tarif saat transaksi
                  dibuat.
                </p>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Chart laporan"
              description="Pilih chart mana yang tampil di halaman Laporan. Pengaturan ini hanya bisa diubah owner."
              action={
                <span className="grid size-10 place-items-center rounded-xl bg-primary-50 text-primary-600">
                  <BarChart3 className="size-5" />
                </span>
              }
            />

            <div className="space-y-4 px-5 py-5">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => update('reportCharts', null)}
                >
                  Aktifkan semua
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => update('reportCharts', [])}
                >
                  Nonaktifkan semua
                </Button>
                <span className="text-[11px] font-semibold text-muted">
                  {enabledCharts.length} dari {REPORT_CHART_IDS.length} chart aktif
                </span>
              </div>

              {(['Laba', 'Analitik'] as const).map((group) => (
                <div key={group}>
                  <p className="mb-2 text-[11px] font-bold tracking-wide text-muted uppercase">
                    Tab {group}
                  </p>
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {REPORT_CHARTS.filter((chart) => chart.group === group).map(
                      (chart) => (
                        <li
                          key={chart.id}
                          className="flex items-start gap-3 rounded-xl border border-line px-3 py-2.5"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-[12px] font-semibold text-ink">
                              {chart.label}
                            </p>
                            <p className="mt-0.5 text-[10px] leading-relaxed text-muted">
                              {chart.description}
                            </p>
                          </div>
                          <Switch
                            checked={enabledCharts.includes(chart.id)}
                            onChange={() => toggleChart(chart.id)}
                            label={`Tampilkan ${chart.label}`}
                          />
                        </li>
                      ),
                    )}
                  </ul>
                </div>
              ))}

              <p className="text-[11px] leading-relaxed text-muted">
                Chart yang dinonaktifkan tidak akan dirender di halaman
                Laporan. Tekan Simpan Semua di bagian bawah untuk menerapkan
                pilihan.
              </p>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Akses tampilan kasir"
              description="Atur apakah owner bisa membuka tampilan kasir tanpa shift. Hanya owner yang bisa mengubah pengaturan ini."
              action={
                <span className="grid size-10 place-items-center rounded-xl bg-primary-50 text-primary-600">
                  <Eye className="size-5" />
                </span>
              }
            />

            <div className="flex items-start gap-4 px-5 py-5">
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-semibold text-ink">
                  Owner bisa lihat kasir tanpa buka shift
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-muted">
                  Saat aktif, owner bisa melihat menu, kategori, dan keranjang
                  tanpa membuka shift. Pembayaran tetap terkunci sampai shift
                  dibuka.
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-muted">
                  Saat nonaktif, owner dan kasir sama-sama melihat layar buka
                  shift lebih dulu.
                </p>
              </div>
              <Switch
                checked={draft.ownerPosPreview}
                onChange={(checked) => update('ownerPosPreview', checked)}
                label="Owner bisa lihat kasir tanpa buka shift"
              />
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Pengguna & PIN"
              description="Tambah, ubah, atau hapus akun kasir. PIN owner juga dipakai untuk menyetujui aksi sensitif kasir."
              action={
                <Button size="sm" onClick={openCreateUser}>
                  <UserPlus className="size-4" />
                  Tambah
                </Button>
              }
            />
            <ul className="divide-y divide-line">
              {state.users.map((entry) => (
                <li
                  key={entry.id}
                  className="flex items-center gap-3 px-5 py-4"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-paper text-[12px] font-semibold text-muted">
                    {initials(entry.name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-[14px] font-bold text-ink">
                        {entry.name}
                      </p>
                      <Badge
                        variant={entry.role === 'owner' ? 'primary' : 'neutral'}
                      >
                        {roleLabels[entry.role]}
                      </Badge>
                      {!entry.active && (
                        <Badge variant="warning">Nonaktif</Badge>
                      )}
                      {entry.id === currentUserId && (
                        <Badge variant="success">Anda</Badge>
                      )}
                    </div>
                    <p className="text-[12px] text-muted">
                      @{entry.username}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => openEditUser(entry)}
                      disabled={busyUser === entry.id}
                      aria-label={`Ubah ${entry.name}`}
                      title="Ubah pengguna"
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="dangerGhost"
                      onClick={() => setDeletingUser(entry)}
                      disabled={busyUser === entry.id || entry.id === currentUserId}
                      aria-label={`Hapus ${entry.name}`}
                      title={
                        entry.id === currentUserId
                          ? 'Tidak bisa menghapus akun sendiri'
                          : 'Hapus pengguna'
                      }
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
            <div className="flex items-start gap-2 border-t border-line bg-paper/60 px-5 py-3 text-[12px] leading-relaxed text-muted">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <p>
                PIN disimpan sebagai hash Argon2id di server. Akun yang sudah
                memiliki riwayat transaksi atau shift tidak bisa dihapus
                permanen - nonaktifkan saja agar riwayat tetap utuh.
              </p>
            </div>
          </Card>

          <Card className="border-red-200/80">
            <CardHeader
              title="Zona berbahaya"
              description="Kembalikan seluruh data ke kondisi awal."
            />
            <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="max-w-md text-xs leading-relaxed text-muted">
                Semua produk, riwayat transaksi, dan pengaturan yang kamu buat
                akan dihapus dan diganti data awal.
              </p>
              <Button
                variant="dangerOutline"
                onClick={() => setResetOpen(true)}
                className="shrink-0"
              >
                <RotateCcw className="size-4" />
                Reset Data
              </Button>
            </div>
          </Card>

          <div className="flex items-start gap-2.5 rounded-2xl border border-line bg-surface px-4 py-3 text-[12px] leading-relaxed text-muted shadow-card">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-500" />
            <p>
              Aplikasi ini berjalan lokal dengan database SQLite di server.
              Produk, transaksi, stok, kas, dan aktivitas tersimpan pada
              perangkat yang menjalankan server.
            </p>
          </div>

          <div className="sticky bottom-3 z-20">
            <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface/95 px-4 py-3.5 shadow-[0_12px_35px_-18px_rgba(15,23,42,0.45)] backdrop-blur sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-semibold text-ink">
                  {dirty
                    ? 'Ada perubahan belum disimpan'
                    : 'Semua perubahan sudah tersimpan'}
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                  Satu tombol ini menyimpan semua pengaturan: profil toko, pajak
                  &amp; layanan, target omzet, chart laporan, dan akses kasir.
                </p>
              </div>
              <div className="flex shrink-0 flex-col-reverse gap-2 sm:flex-row">
                <Button
                  variant="secondary"
                  onClick={resetDraft}
                  disabled={!dirty || saving}
                >
                  Batalkan Perubahan
                </Button>
                <Button
                  onClick={() => void handleSave()}
                  disabled={saving || !dirty}
                >
                  <Save className="size-4" />
                  {saving ? 'Menyimpan…' : 'Simpan Semua'}
                </Button>
              </div>
            </div>
          </div>
        </div>

        <Card className="lg:sticky lg:top-20">
          <CardHeader
            title="Pratinjau struk"
            description="Contoh struk memakai profil toko di samping."
          />
          <div className="px-4 py-4">
            {previewOrder ? (
              <div className="rounded-2xl border border-line bg-paper p-3">
                <Receipt order={previewOrder} settings={draft} />
              </div>
            ) : (
              <EmptyState
                title="Belum ada struk"
                description="Buat transaksi di kasir untuk melihat pratinjau struk."
                className="py-8"
              />
            )}
          </div>
        </Card>
      </div>

      <Modal
        open={staffOpen}
        onClose={() => setStaffOpen(false)}
        size="md"
        title={editingUser ? 'Ubah pengguna' : 'Tambah pengguna'}
        description={
          editingUser
            ? 'Perbarui data akun, status, atau atur ulang PIN.'
            : 'Buat akun kasir atau owner baru dengan PIN awal.'
        }
      >
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Nama lengkap" required>
              <Input
                value={userDraft.name}
                onChange={(event) => {
                  setUserDraft((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                  setUserError('')
                }}
                placeholder="Rina"
                autoFocus
              />
            </Field>
            <Field label="Username" required hint="Dipakai untuk login, tanpa @.">
              <Input
                value={userDraft.username}
                onChange={(event) => {
                  setUserDraft((current) => ({
                    ...current,
                    username: event.target.value.toLowerCase(),
                  }))
                  setUserError('')
                }}
                placeholder="rina"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
              />
            </Field>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="Peran"
              hint={
                editingUser?.id === currentUserId
                  ? 'Peran akun sendiri tidak dapat diturunkan.'
                  : 'Owner dapat mengelola pengaturan dan pengguna.'
              }
            >
              <Select
                value={userDraft.role}
                onChange={(event) =>
                  setUserDraft((current) => ({
                    ...current,
                    role: event.target.value as Role,
                  }))
                }
                disabled={editingUser?.id === currentUserId}
              >
                <option value="kasir">Kasir</option>
                <option value="owner">Owner</option>
              </Select>
            </Field>

            {editingUser && (
              <Field label="Status akun">
                <div className="flex h-11 items-center justify-between rounded-xl border border-line bg-surface px-3.5 shadow-sm">
                  <span className="text-sm font-semibold text-ink/80">
                    {userDraft.active ? 'Aktif' : 'Nonaktif'}
                  </span>
                  <Switch
                    checked={userDraft.active}
                    onChange={(checked) =>
                      setUserDraft((current) => ({
                        ...current,
                        active: checked,
                      }))
                    }
                    disabled={editingUser.id === currentUserId}
                    label="Status akun aktif"
                  />
                </div>
              </Field>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label={editingUser ? 'PIN baru (opsional)' : 'PIN'}
              required={!editingUser}
              hint={
                editingUser
                  ? 'Biarkan kosong bila tidak ingin mengganti PIN.'
                  : '4–6 digit angka untuk login pertama.'
              }
            >
              <Input
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={userDraft.pin}
                onChange={(event) => {
                  setUserDraft((current) => ({
                    ...current,
                    pin: event.target.value.replace(/\D/g, ''),
                  }))
                  setUserError('')
                }}
                placeholder={editingUser ? 'PIN baru' : 'Contoh: 1122'}
                className="font-mono tracking-[0.3em]"
              />
            </Field>
            {editingUser?.id === currentUserId && userDraft.pin && (
              <Field label="PIN lama" required hint="Wajib saat mengganti PIN sendiri.">
                <Input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={userDraft.currentPin}
                  onChange={(event) => {
                    setUserDraft((current) => ({
                      ...current,
                      currentPin: event.target.value.replace(/\D/g, ''),
                    }))
                    setUserError('')
                  }}
                  placeholder="PIN lama"
                  className="font-mono tracking-[0.3em]"
                />
              </Field>
            )}
          </div>

          {userError && (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-[12px] font-semibold text-red-600">
              {userError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button variant="secondary" onClick={() => setStaffOpen(false)}>
              Batal
            </Button>
            <Button
              onClick={() => void handleSaveUser()}
              loading={busyUser === (editingUser?.id ?? 'new')}
            >
              <Save className="size-4" />
              {editingUser ? 'Simpan Perubahan' : 'Tambah Pengguna'}
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingUser)}
        onClose={() => setDeletingUser(null)}
        onConfirm={() => void handleDeleteUser()}
        title={`Hapus akun ${deletingUser?.name ?? ''}?`}
        description="Akun akan dihapus permanen bila belum punya riwayat. Jika sudah pernah bertransaksi atau membuka shift, akun tidak bisa dihapus - nonaktifkan lewat menu ubah."
        confirmLabel="Hapus pengguna"
      />

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={() => void handleReset()}
        title="Reset semua data?"
        description="Produk, transaksi, dan pengaturan akan dikembalikan ke data awal. Tindakan ini tidak dapat dibatalkan."
        confirmLabel="Ya, Reset Data"
      />
    </div>
  )
}
