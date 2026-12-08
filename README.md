# Warung Nusantara POS

Aplikasi kasir (point of sale) untuk warung/resto dengan **backend lokal-first**: React di browser, Fastify + SQLite di mesin yang sama. Tidak memerlukan cloud, akun eksternal, atau layanan pihak ketiga.

Data operasional (produk, transaksi, stok, shift, kas, audit) tersimpan di SQLite. Foto produk disimpan sebagai file WebP di folder data server. Frontend dan API berjalan dari mesin yang sama; build produksi disajikan langsung oleh server.

## Akun demo

| Peran | Username | PIN    | Bisa apa saja |
| ----- | -------- | ------ | ------------- |
| Owner | `owner`   | `1234` | Semua fitur: produk (termasuk foto), harga, pengaturan, laporan, audit, serta persetujuan aksi sensitif kasir. |
| Kasir | `rina`    | `1111` | Buka/tutup shift, kas masuk/keluar, transaksi & pembayaran, refund (perlu PIN owner), lihat produk read-only. |

PIN di-hash dengan **Argon2id** (plus `PIN_PEPPER`) saat pertama kali server dijalankan. Owner dapat menambah akun baru dan mengatur ulang PIN di **Pengaturan → Pengguna & PIN**, atau mengubah PIN sendiri dengan memasukkan PIN lama.

## Fitur

- **Autentikasi & RBAC di server** — sesi opaque ber-hash di cookie `pos_session` (HttpOnly, SameSite=Lax). Hak akses diperiksa ulang di setiap endpoint, bukan hanya di UI. Login terkunci 5 menit setelah 5 PIN salah.
- **Login berbasis peran** — route owner (`/laporan`, `/pengaturan`) dijaga; menu disaring sesuai izin yang dikirim server.
- **Dashboard** — omzet, transaksi, rata-rata basket, item terjual, grafik 7 hari, metode pembayaran, menu terlaris, stok menipis. Kasir hanya melihat transaksi miliknya; owner melihat semuanya.
- **Kasir** — grid menu dengan foto/emoji & stok, keranjang + catatan, diskon, service, pajak, pembulatan, pembayaran Tunai/Kartu/QRIS, struk 80mm.
  - **Gerbang shift**: pembayaran ditolak server sampai shift dibuka.
  - Diskon di atas batas kasir (default 10%) memerlukan **token persetujuan owner** (PIN owner), sekali pakai, kedaluwarsa 120 detik, dan terikat pada nominal diskon.
  - Total, stok, dan nomor transaksi dihitung server; klien tidak bisa memanipulasi harga.
  - Idempotensi transaksi lewat `clientId`, aman untuk retry.
  - Shortcut: `/` fokus pencarian, `F2` buka pembayaran.
- **Shift & Kas** — modal awal, kas masuk/keluar dengan alasan, kas seharusnya vs dihitung, catatan wajib jika selisih, laporan **Z-Report** siap cetak, riwayat shift (kasir hanya melihat shift miliknya). Hanya satu shift terbuka pada satu waktu (dijamin partial unique index).
  - Saat shift ditutup, server menyimpan **snapshot** total agar laporan lama tidak berubah.
- **Produk** — CRUD owner, filter kategori/stok, margin otomatis, **upload foto** (drag & drop / pilih file, maks. 5 MB). Server memvalidasi tipe file, memutar sesuai EXIF, lalu menyimpan dua varian WebP: full (maks. 1200px) dan thumbnail 320px. Bila produk punya foto, foto dipakai sebagai visual menu di seluruh halaman (kasir, keranjang, daftar produk, dashboard, detail transaksi); emoji hanya cadangan. Katalog contoh sudah dilengkapi foto menu asli berlisensi Creative Commons (lihat `server/assets/product-photos/CREDITS.md`). Kasir mendapat mode baca.
- **Stok (owner)** — tombol **Kelola stok** pada tiap produk membuka tiga tab: **stok masuk** (jumlah, harga beli per unit, supplier, catatan; harga modal diperbarui dengan rata-rata tertimbang), **opname** (stok fisik vs sistem, alasan wajib bila ada selisih), dan **riwayat** pergerakan stok (stok awal, penjualan, refund, stok masuk, penyesuaian). Setiap perubahan menulis `stock_movements` dan audit log.
- **Kategori** — owner-only dengan izin terpisah `category:write`. Tambah/ubah nama, emoji, dan **foto kategori** (opsional), aktif/nonaktif, atur urutan dengan tombol naik/turun. Foto kategori tampil di chip kasir, filter produk, dan modal kelola; emoji menjadi cadangan bila belum ada foto. Kategori yang masih dipakai produk tidak bisa dihapus (`409`), tetapi bisa dinonaktifkan agar hilang dari filter kasir; kategori kosong boleh dihapus permanen. Minimal satu kategori harus tetap aktif.
- **Transaksi** — filter tanggal/metode, pencarian, detail + struk, ekspor CSV (owner), refund. Refund kasir memerlukan PIN owner; stok otomatis dipulihkan.
- **Laporan (owner)** — tiga tab: **Shift & Kas**, **Laba**, dan **Aktivitas** (audit trail login, produk, transaksi, shift, pengaturan, keamanan/approval) dengan pencarian, filter kategori, dan ekspor CSV.
  - **Laba** menghitung omzet menu, HPP, laba kotor, dan margin per produk maupun per kategori pada rentang tanggal, dilengkapi grafik tren omzet vs laba kotor harian, komposisi omzet per kategori, dan kontribusi laba tiap menu. Omzet memakai harga baris setelah diskon proporsional dan tidak memasukkan pajak/service; HPP memakai snapshot `order_lines.unit_cost` saat transaksi terjadi, sehingga perubahan harga modal tidak mengubah laporan lama. Transaksi yang direfund tidak dihitung sebagai omzet; HPP tetap dihitung bila barang tidak dikembalikan ke stok.
- **Pengaturan (owner)** — profil toko, pajak, service, batas diskon kasir, serta **kelola pengguna**: tambah akun kasir/owner dengan PIN awal, ubah nama/username/peran/status, atur ulang PIN, nonaktifkan, atau hapus akun. Akun yang sudah punya riwayat transaksi/shift tidak bisa dihapus permanen (`409 USER_IN_USE`) dan harus dinonaktifkan. Pratinjau struk dan reset data demo juga ada di sini.

## Teknologi

Frontend:

- [Vite](https://vite.dev) + [React 19](https://react.dev) + TypeScript
- [Tailwind CSS v4](https://tailwindcss.com)
- [React Router v7](https://reactrouter.com)
- [Lucide](https://lucide.dev)
- State global dengan Context + `useReducer`; data diambil dari API. Tanpa library chart.

Backend (`server/`):

- [Fastify 5](https://fastify.dev) + TypeScript
- [`better-sqlite3`](https://github.com/WiseLibs/better-sqlite3) dengan migrasi SQL mentah (`PRAGMA user_version`)
- [`@node-rs/argon2`](https://github.com/napi-rs/node-rs) untuk hash PIN
- [`sharp`](https://sharp.pixelplumbing.com) untuk pipeline gambar, [`file-type`](https://github.com/sindresorhus/file-type) untuk validasi isi file
- `zod` untuk validasi request, `@fastify/cookie`, `@fastify/multipart`, `@fastify/rate-limit`

## Menjalankan

Prasyarat: Node.js 22+ dan npm.

```bash
npm install
npm --prefix server install
```

Mode pengembangan (API + frontend sekaligus):

```bash
npm run dev:all
```

Atau jalankan terpisah di dua terminal:

```bash
npm run dev:api   # API di http://127.0.0.1:3001
npm run dev       # frontend di http://localhost:5173
```

Vite mem-proxy `/api` ke `http://127.0.0.1:3001`, jadi cookie sesi tetap same-origin.

Build produksi (frontend disajikan oleh server):

```bash
npm run build       # typecheck + build frontend ke dist/
npm run build:api   # compile server ke server/dist/
npm start           # jalankan API + serve dist/ di http://127.0.0.1:3001
```

Script lain:

```bash
npm run typecheck   # cek TypeScript frontend
npm run lint        # oxlint
npm --prefix server run db:seed   # seed demo (idempoten)
npm --prefix server run db:seed:charts # tambah 3 transaksi contoh per hari selama 7 hari terakhir, tanpa reset
```

## Konfigurasi server

Semua lewat environment variable (opsional):

| Variabel | Default | Keterangan |
| -------- | ------- | ---------- |
| `PORT` | `3001` | Port API/HTTP. |
| `HOST` | `127.0.0.1` | Bind address. Gunakan `0.0.0.0` hanya di jaringan tepercaya (cookie belum `Secure`). |
| `DATA_DIR` | `<repo>/data` | Lokasi SQLite dan upload. |
| `WEB_DIST` | `<repo>/dist` | Folder build frontend untuk static serving. |
| `PIN_PEPPER` | nilai dev | **Wajib diganti** di instalasi nyata; mengubahnya membuat PIN lama tidak valid. |
| `COOKIE_SECURE` | `false` | Set `true` bila diakses lewat HTTPS. |
| `SESSION_HOURS` | `12` | Umur maksimum sesi (ada idle timeout 2 jam). |
| `ALLOW_RESET` | `true` | Izinkan owner mereset data demo dari Pengaturan. |
| `APP_TIME_ZONE` | `Asia/Jakarta` | Zona untuk `businessDate` (tanggal bisnis). |
| `ALLOWED_ORIGINS` | `localhost:5173`, `127.0.0.1:5173`, `localhost:3001`, `127.0.0.1:3001` | Origin yang boleh mengirim request mutasi (CSRF guard). |

## Penyimpanan data

```
data/
├─ pos.sqlite            # database SQLite (WAL)
├─ pos.sqlite-wal
├─ pos.sqlite-shm
└─ uploads/
   ├─ products/YYYY/MM/  # <image-id>-full.webp + <image-id>-thumb.webp
   └─ categories/YYYY/MM/ # foto kategori, format sama
```

- Database memakai `PRAGMA journal_mode=WAL`, `foreign_keys=ON`, `busy_timeout=5000`, tabel `STRICT`.
- Uang disimpan sebagai integer Rupiah. Waktu disimpan ISO UTC, `businessDate` mengikuti `APP_TIME_ZONE`.
- Gambar disajikan lewat endpoint terautentikasi `GET /api/v1/images/:id?variant=thumb|full` dengan ETag immutable. Nama file di disk tidak dapat ditebak dari URL publik.
- Menghapus/mengganti foto produk atau kategori akan menghapus file lama dari disk.
- **Backup**: hentikan server dengan rapi, lalu salin seluruh folder `data/`.

## Struktur

```
server/
├─ src/
│  ├─ app.ts          Fastify app: plugin, auth hook, error handler, static SPA
│  ├─ index.ts        bootstrap, seed, graceful shutdown
│  ├─ config.ts       env & path
│  ├─ db/             koneksi + migrasi, seed demo
│  ├─ lib/            session, approval, PIN, audit, permissions, serializer, storage (sharp)
│  └─ routes/         auth, bootstrap, products, images, shifts, orders, settings, reports, admin
src/
├─ components/        layout, ui (Button, Modal, ProductThumb, dll.)
├─ features/          auth (approval), pos, products, orders, shift
├─ lib/               api client, format, cart, orders, permissions, shift
├─ pages/             Login, Dashboard, Kasir, Shift, Produk, Transaksi, Laporan, Pengaturan
├─ store/AppStore     state dari API, aksi async, keranjang lokal
└─ types.ts           model Product, Order, Settings, User, Shift, AuditEntry, dll.
```

## API ringkas

Semua endpoint di bawah `/api/v1` (kecuali health check):

- `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `POST /auth/change-pin`
- `POST /approvals` — PIN owner → token sekali pakai
- `GET /bootstrap` — data awal sesuai peran
- `GET /products`, `POST /products`, `PATCH /products/:id`, `DELETE /products/:id`
- `POST /products/:id/stock` — stok masuk / opname (owner, `product:write`)
- `GET /products/:id/stock-movements` — riwayat pergerakan stok
- `POST /products/:id/image`, `DELETE /products/:id/image`, `GET /images/:id`
- `GET /categories`, `POST /categories`, `PATCH /categories/:id`, `DELETE /categories/:id`, `POST /categories/:id/move`
- `POST /categories/:id/image`, `DELETE /categories/:id/image`
- `GET /shifts`, `GET /shifts/current`, `POST /shifts`, `POST /shifts/:id/close`, `POST /shifts/:id/cash-movements`
- `GET /orders`, `GET /orders/:id`, `POST /orders`, `POST /orders/:id/refunds`
- `PUT /settings`, `GET /users`, `POST /users`, `PATCH /users/:id`, `DELETE /users/:id`
- `GET /reports/audit`, `GET /reports/audit.csv`, `GET /reports/orders.csv`, `GET /reports/dashboard`
- `GET /reports/profit`, `GET /reports/profit.csv` — laporan laba kotor per produk/kategori (`from`, `to` format `YYYY-MM-DD`)
- `POST /admin/reset` (owner, `ALLOW_RESET=1`)
- `GET /healthz`, `GET /readyz`

## Keamanan & batasan

- Otorisasi, perhitungan total, stok, nomor transaksi, audit, dan PIN **ditegakkan di server**. UI hanya mempermudah.
- Hak kelola kategori (`category:write`) dipisah dari hak ubah produk (`product:write`), meski saat ini keduanya hanya dimiliki owner.
- Token persetujuan owner bersifat single-use, berlaku 120 detik, terikat pada tujuan + hash payload. Aksi dengan detail berbeda akan ditolak.
- Refund oleh kasir selalu memerlukan persetujuan owner; owner dapat merefund langsung.
- Snapshot shift tertutup bersifat immutable; refund setelah shift tutup dicatat pada shift tempat refund diproses.
- Untuk pemakaian nyata: ganti `PIN_PEPPER`, aktifkan `COOKIE_SECURE` di belakang HTTPS, batasi `HOST`/`ALLOWED_ORIGINS`, dan lakukan backup folder `data/`.
- Pembayaran kartu/QRIS masih berupa simulasi pencatatan; tidak ada integrasi payment gateway.

## Catatan data

- Mata uang **IDR** (`Rp 42.000`), locale `id-ID`. Total dibulatkan ke Rp 100 terdekat.
- Pajak default **11%**, biaya layanan **5%**, batas diskon kasir **10%**.
- Saat pertama dijalankan, server membuat data demo: 33 produk (dengan foto menu asli + emoji cadangan), 7 shift tertutup × 3 transaksi, tanpa shift terbuka.
- Foto menu contoh diunduh dari [Openverse](https://openverse.org) dan [Wikimedia Commons](https://commons.wikimedia.org); detail kreator, judul, dan lisensi ada di `server/assets/product-photos/CREDITS.md`. Untuk mengambil ulang foto, jalankan `node scripts/fetch-product-photos.mjs` dari folder `server/` (beberapa foto dipatok ke berkas Commons tertentu agar hasilnya konsisten).
- Foto contoh otomatis diimpor ke penyimpanan gambar saat seed pertama atau reset data, tetapi tidak menimpa foto yang sudah diunggah owner.
- Migrasi v4 menambahkan snapshot `unit_cost` pada baris transaksi. Baris lama diisi dengan harga modal produk saat migrasi dijalankan karena harga historis tidak tersedia; laporan laba untuk transaksi setelah migrasi memakai snapshot yang akurat.
- **Reset Data Demo** di Pengaturan (atau `POST /api/v1/admin/reset`) mengembalikan produk/transaksi/shift/pengaturan ke data contoh. Akun pengguna dan sesi login dipertahankan, dan aksi reset dicatat di audit.
- Data lama versi browser-only (`localStorage` `warung-nusantara-pos-v2`, IndexedDB `pos-images`) **tidak dimigrasikan otomatis**; aplikasi sekarang selalu memakai data server.
