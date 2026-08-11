# FE — Checklist Hapus Mock (saat backend siap)

Prinsip: **"BE ready = cukup isi env."** Isi env dulu → app langsung pakai backend tanpa ubah kode layar.
Penghapusan file mock di bawah bersifat OPSIONAL (kebersihan), dilakukan setelah backend stabil.

## Aktifkan backend (tanpa hapus apa pun)
| App | Env | Nilai |
|---|---|---|
| Web | `apps/web/.env` → `API_BASE_URL` | `http://localhost:8080/api` |
| Mobile | `apps/mobile/.env` → `EXPO_PUBLIC_API_BASE_URL` | `http://10.0.2.2:8080` (emulator) |

Setelah env terisi: web BFF forward ke Spring Boot; mobile sync engine pull `/sync/pull` + push outbox.

## Klaster MOCK yang boleh DIHAPUS (setelah BE stabil)
### Web
- `apps/web/src/app/api/**` — SEMUA route handler mock (satu-satunya endpoint self-host).
  Termasuk yang ditambahkan untuk layar Produk: `categories/`, `outlets/`,
  `stock/balances/` (+`summary/`), `stock/movements/`,
  `production-batches/`, `forecast/products/`, `products/[id]/`, dan
  `products/[id]/status/`, dan `categories/[id]/`. Semuanya kini punya padanan NYATA di backend — mock ini murni
  agar app bisa jalan tanpa Docker, bukan lagi penambal fitur yang belum ada.
  Ditambahkan untuk layar Outlet: `provinces/` (+`[id]/`), `outlets/[id]/`,
  `outlets/[id]/approve/`, `outlets/pending-approval/`, penolong `outlets/_validate.ts`,
  dan `_lib/session.ts`. Yang terakhir menggantikan `Authentication` Spring: ia membaca
  peran pemilik cookie supaya mode mock bisa meniru "outlet buatan non-owner lahir
  PENDING_APPROVAL" dan menjaga `pending-approval` dengan `outlet:approve`. **Bukan
  otorisasi frontend** — begitu env terisi, Spring yang menjaga dan berkas ini mati.
  Ditambahkan untuk layar Harga Outlet (§4.6): `price-codes/` (GET+POST),
  `price-codes/[id]/` (GET+PUT+DELETE), `price-codes/[id]/items/` (PUT, replace penuh),
  `price-codes/items/` (GET by productId), dan penolong `price-codes/_validate.ts`.
  Menggantikan `outlet-product-prices/` yang DIHAPUS bersama model harga lamanya.
  Ditambahkan untuk halaman detail outlet (§4.5, 10 Agu): `invoices/` +
  `invoices/summary/`, `receivables/`, `activities/`, `routes/`, dan `GET` pada
  `outlets/[id]/`. Semuanya kini punya padanan NYATA di backend (sisi baca modul
  `snack-sales` + `GET /outlets/{id}` + `?outletId=` pada `/routes`) — mock ini murni
  agar app bisa jalan tanpa Docker, bukan penambal fitur yang belum ada.
  Dilengkapi untuk layar Rute (§4.7, 10 Agu): `POST` pada `routes/`, `routes/[id]/`
  (GET+PUT+DELETE), `routes/[id]/outlets/` (POST, replace-penuh), dan penolong
  `routes/_validate.ts`. Meniru perilaku backend termasuk **penolakan 400 saat rute
  masih dipakai trip berjalan** dan **409 saat nama rute bentrok** — dua jalur yang
  justru paling perlu bisa dicoba sebelum rilis. `?search` pada `GET /routes` punya
  padanan nyata di backend (ditambahkan bersama layarnya): parameter yang hanya hidup di
  mock akan diabaikan Spring **diam-diam**, sehingga kotak cari tampak bekerja di sini
  lalu mati tanpa pesan begitu env diisi.
  Ditambahkan untuk layar Pengguna (§4.1–4.2, 11 Agu): `users/` (GET+POST),
  `users/[id]/` (PUT+DELETE), `users/[id]/reset-password/`, `auth/change-password/`,
  `roles/`, `permissions/`, dan penolong `users/_validate.ts`. Yang ditiru bukan cuma
  bentuk responsnya melainkan **penolakannya**: 409 email yang MENEMBUS soft-delete
  (termasuk milik akun yang sudah dihapus), 400 saat menghapus/menonaktifkan/mereset
  akun sendiri, dan 401 saat password lama salah. `roles`/`permissions` sengaja
  mengembalikan **List polos**, bukan `PageResponse` — persis `RoleController`, supaya
  layar tidak merakit paginasi yang tak ada di backend.
- `apps/web/src/server/mock-store.ts` — state mock persisten + password seed hardcode.
  Berisi juga `deletedSkus` + `nextSku()` yang meniru perilaku backend: SKU unik global
  termasuk baris ter-soft-delete (§4.4), dan penomoran otomatis dari `sku_prefix` kategori.
  Untuk price code ia MENGHITUNG `itemCount`/`outletCount` dari state alih-alih membaca
  angka fixture — meniru query agregat backend, supaya bug perhitungan tidak baru
  terlihat setelah pindah ke BE. Hal yang sama berlaku untuk `salesSummaryOf()` dan
  `receivableOf()`: keduanya menghitung ulang dari daftar invoice + saldo kredit, meniru
  `InvoiceRepository.sumSince` dan `ReceivableRepository.summarize` (termasuk ambang
  OVERDUE 30 hari dan net yang tak pernah negatif).
  Sejak 11 Agu ia juga memegang **sesi web mock** (`sessions: sid acak → userId`),
  `passwords` per user, dan `deletedEmails`. Sebelumnya cookie `asnack_sid` BERISI userId,
  sehingga "sesi" tak punya wujud dan konsekuensi terpenting dari ganti/reset password —
  sesi lama mati — mustahil dibuktikan sebelum rilis. Ikut berubah karenanya:
  `api/auth/login`, `api/auth/logout`, `api/auth/me`, dan `_lib/session.ts`.
- (Import `@anekasnack/mock` HANYA muncul di dua file di atas.)

### Mobile
- `apps/mobile/src/features/auth/api/auth.mock.ts` — impl auth mock (+ password seed).
- `apps/mobile/src/bootstrap/seed.ts` — seed SQLite dari `@anekasnack/mock`.
- `mockTransport` di `apps/mobile/src/adapters/http-transport.ts` + percabangan `env.useMock`
  pada `pushOutboxDeps` di `core/container.ts` → sisakan `transport: httpTransport`.
  (Dulu berupa blok `if (env.useMock)` di dalam loop push; kini adapter, jadi menghapusnya
  cukup mengganti satu baris — tanpa bedah di tengah logic.)
- Baris `if (env.useMock) return;` pada `pullDelta()` di `apps/mobile/src/sync/engine.ts`.
- `packages/mock` — dependency-nya boleh dilepas dari kedua app setelah semua di atas dihapus.
  Ikut terhapus: `packages/mock/src/sync.test.ts` beserta devDependency `@anekasnack/contracts`
  yang hanya ada untuk test itu. **Selama `packages/mock` masih dipakai, jangan hapus test-nya** —
  ia satu-satunya yang menahan fixture agar tidak menyimpang dari `syncPullSchema`. Tanpa itu,
  mode mock tidak memvalidasi apa pun dan penyimpangannya baru terasa persis di hari peralihan.

## LAYER PERMANEN (JANGAN hapus)
- Web: `server-client.ts`, `shared/api/response.ts`+`errors.ts`, `features/*/api/views.ts`, `actions.ts`,
  `features/auth/{actions,api/session,api/guard,api/constants}`, `proxy.ts`.
- Mobile: `services/http/client.ts`, `sync/engine.ts` (mesinnya), `sync/pull.ts`, `db/**` (schema/dao/client/mappers),
  `core/**` (ports, usecases, container), `adapters/{system,sync-cache,sync-pull-transport}.ts` + `httpTransport`,
  `features/auth/{session,store,api/index,api/auth.http}`, `providers`, `bootstrap/database.ts`.
- Semua `packages/*` kecuali `mock`.

## Verifikasi setelah beralih
- Web: login owner real → `/owner/products` menampilkan data dari `/products` backend.
  **Layarnya identik di kedua mode** — tidak ada lagi fitur yang disembunyikan, karena
  seluruh endpoint-nya sudah ada (8 Agu 2026). Yang layak dicoba khusus di mode backend:
  1. Tambah produk **tanpa mengisi SKU** → kode `KRP-0001` dibuat saat simpan.
  2. Hapus produk itu, lalu buat produk baru dengan SKU yang sama → **409**, bukan 500.
     Inilah jebakan §4.4 yang disebut dialog konfirmasi, dan dulu ia salah kode.
  3. Nonaktifkan lewat menu ⋮ → tab "Nonaktif" benar-benar menyaring (filter `?isActive=`
     baru hidup setelah `PATCH /status` ada).
  4. Buka detail → "Total layak jual" datang dari `/stock/balances/summary`, bukan
     dijumlahkan layar; banner saran produksi dari `/forecast/products`.

  Catatan: `API_BASE_URL` **wajib menyertakan `/api`** (`http://localhost:8080/api`) —
  `server-client` men-strip prefix `/api` dari path sebelum meneruskan.

  Catatan kedua: backend **wajib dijalankan dengan `TZ=UTC`** (`-Duser.timezone=UTC` bila
  menjalankan jar langsung). Tanpa itu ia menolak boot — disengaja, lihat conventions §3.8.
  Kalau dilewati, setiap jam di layar akan meleset sebesar offset zona server tanpa satu
  pun pesan error.
- Web: `/owner/dashboard` harus merender kartu KPI, **bukan** keadaan gagal-muat
  (`DashboardError`). Sampai 11 Agu 2026 layar inilah yang paling terlihat rusak begitu
  `API_BASE_URL` diisi — endpointnya belum ada dan membalas 404 (TECH_DEBT D-1, sudah
  dilunasi). Yang layak dicoba khusus di mode backend:
  1. Klik ketiga tab periode → grafik **berganti bentuk**, bukan hanya berganti angka:
     `today` 7 batang harian, `month` sepanjang bulan berjalan, `year` satu titik per
     bulan. Bentuk yang sama sudah ditiru route mock, jadi perbedaan di sini berarti ada
     yang menyimpang.
  2. `?period=ngawur` → tetap 200 dan berperilaku seperti `month`, bukan layar gagal.
  3. "Kas Belum Disetor" **wajar bernilai Rp 0** selama sisi tulis penjualan belum ada
     (TECH_DEBT T-2) — itu bukan tanda endpoint-nya rusak.
  4. Login sebagai staf gudang → menu Dashboard owner tidak muncul, dan mengetik URL-nya
     langsung berujung `/403`.
- Mobile: login sales real → daftar produk dari `/sync/pull`; mutasi masuk outbox → ter-push per §15.3.
