# Daftar Pekerjaan Pengembangan — Aneka Snack Minang

Catatan ini saya pakai untuk melacak progres pembangunan sistem, dari backend sampai aplikasi web dan mobile. Isinya saya susun per modul dan per fitur. Untuk tiap fitur backend, urutan pengerjaannya kira-kira sama: bikin entity, lalu repository, lalu service (kalau butuh data modul lain, lewat interface `-client`), lalu controller, terakhir tes (unit, slice controller, dan integration test ke Postgres).

Tanda `[x]` berarti sudah selesai, `[ ]` belum, `[~]` baru sebagian.

Ringkasan status per 19 Juli 2026 (backend): seluruh entity/tabel untuk semua modul sudah dibuat dan lolos validasi skema. Modul platform, auth, master, dan stock sudah jadi lengkap. Modul trip, sales, notification, dan reporting baru sampai tahap entity — logika bisnisnya belum ada.

Ringkasan status per 25 Juli 2026 (frontend): **fondasi monorepo web + mobile selesai** (Fase 0–4 + pengerasan bagian B) dengan satu slice referensi per app. Aturan arsitektur, konvensi, dan checklist hapus-mock kini ada di `CLAUDE.md` (root) + `docs/FE-DOMAIN-LAYERING.md`, `docs/FE-MOCK-CHECKLIST.md`, `docs/BUILD-MOBILE.md`, dan `README.md` — sehingga `docs/FRONTEND_ARCHITECTURE_PROMPT.md` sudah terserap dan boleh dihapus. Fitur domain web/mobile menyusul mengikuti pola slice referensi (lihat dua section aplikasi di bawah).

Dokumen ini mengikuti PRD, PDD, DB_SCHEMA, API_CONTRACT, dan OWNER_FLOW yang sudah diperbarui.

## Dokumentasi
- [x] PRD (kebutuhan produk, cakupan MVP, daftar fitur)
- [x] PDD (desain proses, state machine, urutan interaksi)
- [x] DB_SCHEMA (rancangan tabel + kamus data)
- [x] API_CONTRACT (kontrak endpoint)
- [x] OWNER_FLOW (alur kerja owner)
- [x] USE_CASES (spesifikasi use case ketiga role — owner, gudang, sales)

## Fondasi & Infrastruktur
- [x] Pustaka bersama `snack-common` (format response, exception, kode error, paging, pelindung Redis, idempotency)
- [x] Docker Compose (PostgreSQL, PgBouncer, Redis)
- [x] Migrasi database Flyway (V001–V005)
- [x] **Schema per modul + FK lintas schema dilepas** (8 Agu 2026). 55 tabel dipindah dari
  `public` ke 8 schema (`auth`, `platform`, `master`, `stock`, `trip`, `sales`,
  `notification`, `reporting`); **61 FK lintas modul dilepas** — kolomnya tetap sebagai UUID
  polos, integritasnya jadi tanggung jawab service. Alasannya: nama schema saja tidak memutus
  kopling (PostgreSQL mengizinkan FK lintas schema); yang mengunci modul jadi satu deployment
  adalah constraint-nya. Ditegakkan `SchemaBoundaryIT`, bukan sekadar didokumentasikan.
  View `receivables` (V004) sempat dibuat murni milik `sales` (kemudian dibongkar 10 Agu,
  lihat bawah) — `outlet_name` dibuang, diisi
  service lewat `OutletClient`. **Harga yang dibayar, sadar:** DB tak lagi mencegah baris
  yatim lintas modul; pencegahannya pindah ke service.
- [x] Semua entity JPA lintas modul — sudah divalidasi terhadap skema lewat SchemaValidationIT
- [x] Konfigurasi aplikasi (Swagger, CORS, penjadwalan)
- [x] Struktur Maven multi-modul + aturan batas antar modul (ArchUnit)

## Modul platform — penomoran dokumen & idempotency (selesai)
- [x] Generator nomor dokumen (`next(prefix)`, reset per tahun, penguncian baris)
- [x] Idempotency: filter, penyimpanan, anotasi `@Idempotent`, dan job pembersih

## Modul auth — login & hak akses (selesai)
- [x] Login, refresh, logout (mobile pakai token, web pakai sesi cookie di Redis) dan `GET /auth/me`
- [x] Role & permission, cache hak akses yang langsung berlaku saat diubah
- [x] Manajemen user dan role; filter autentikasi membaca hak akses secara real-time
- [x] Login menegakkan pasangan role × platform (owner & gudang di web, sales di mobile);
      `platform` jadi field wajib, kombinasi salah ditolak 403 `AUTH_PLATFORM_NOT_ALLOWED`
- [x] Izin logistik lapangan (`topup:*`, `cargo:*`, `titip:*`) + `stock:view` untuk sales —
      alur resupply di tengah rute sebelumnya menuntut izin yang tak dimiliki pelakunya

## Modul master — data induk (selesai, beberapa endpoint menyusul)
- [x] Kategori (CRUD)
- [x] Produk (CRUD) beserta `ProductClient`

Diselesaikan 8 Agustus 2026 bersama layar Produk web:

- [x] `GET /products/{id}` — detail satu produk, satu-satunya sumber `description`.
- [x] `description` ikut di `ProductResponse` — tanpa ini form "Ubah produk" tak bisa
  mengisi ulang deskripsi lama dan menyimpan form berisiko mengosongkannya diam-diam.
- [x] `PATCH /products/{id}/status` — nonaktifkan/aktifkan tanpa menyentuh field lain.
  Endpoint terpisah, bukan field di `ProductRequest`: mengirim seluruh body untuk aksi satu
  klik membuka peluang menimpa harga/ambang dengan nilai basi di layar. Filter `?isActive=`
  yang sudah lama ada baru benar-benar hidup setelah ini.
- [x] SKU otomatis — kolom `categories.sku_prefix` (unik antar kategori aktif), `sku` jadi
  **opsional** di `POST /products`, penomoran `PREFIX-NNNN` di bawah `pg_advisory_xact_lock`.
  Nomor dibaca dari `max` yang sudah ada (termasuk baris ter-soft-delete dan kode manual
  berpola sama), **bukan** dari tabel counter — counter menyimpang begitu ada satu SKU manual
  mengikuti pola yang sama, dan penyimpangannya baru terasa sebagai 409 misterius berbulan
  kemudian. Nomor ditetapkan saat simpan, tidak dipesan saat form dibuka.
- [x] **Perbaikan:** cek duplikat SKU kini native (`skuTaken`) sehingga menembus soft delete.
  Sebelumnya `existsBySku` tersaring `@SQLRestriction`, jadi SKU produk terhapus lolos guard
  service lalu menabrak constraint DB → **500**, bukan 409 seperti API_CONTRACT §4.4.
- [x] **Perbaikan:** `@Size` di `ProductRequest` (`sku` 50 / `name` 200 / `unit` 20) mengikuti
  DDL — input kepanjangan dulu lolos DTO lalu meledak 500 di lapisan DB.

## Modul stock — stok & produksi (selesai)
- [x] Batch produksi
- [x] Pergerakan stok (manual, transfer, penyesuaian)
- [x] Saldo stok dan peringatan stok menipis
- [x] Stok opname
- [x] `StockMovementService` sebagai satu-satunya pintu perubahan saldo stok (dengan penguncian dan penolakan bila stok kurang)
- [x] `docNo` ikut di `StockMovementResponse` (8 Agu 2026). Kolom baru
  `stock_movements.doc_no`, **didenormalisasi** saat movement dibuat: dokumen sumbernya
  tersebar di beberapa modul (`production_batches`, `stock_opnames`, `invoices`), jadi
  me-resolve-nya saat baca berarti join lintas modul + N+1 pada layar riwayat. Null untuk
  movement manual, yang memang tak punya dokumen — layar menampilkan label jenisnya.
- [x] `GET /stock/balances/summary?productId=` (`stock:view`) — total layak jual
  (`GOOD`+`OBBF`) vs rusak, dijumlahkan di database. Mengembalikan ketaatan pada
  "angka agregat SELALU dari BE" (conventions.md §1); versi penjumlahan di frontend dihapus.
- [x] `StockForecastClient` di `stock-client` — kontrak baca stok untuk forecast
  (saldo layak jual + arus keluar per produk, keduanya batch). Ini kepingan pertama dari
  `StockClient` yang tercatat sebagai prasyarat paling menghambat; bagian `move(...)` untuk
  modul trip/sales masih menyusul.

## Kontrak antar modul (`-client`) — harus disiapkan sebelum trip & sales

Aturannya, antar modul hanya boleh saling bicara lewat interface `-client` (kumpulan interface + DTO), yang implementasinya ada di modul pemiliknya. Sebagian sudah ada, sebagian masih perlu dibuat.

Sudah ada:
- [x] `platform-client`: `DocumentNumberClient`, `ErrorCode`
- [x] `master-client`: `ProductClient`, `OutletClient`, `PriceClient`
- [x] `stock-client`: enum `StockCondition` + `StockForecastClient` (baca saldo layak jual
  & arus keluar per produk, dipakai forecast di reporting)

Perlu dibuat:
- [ ] `StockClient` di `stock-client` untuk mengubah dan membaca stok dari modul trip/sales. Ini yang paling menghambat, jadi harus lebih dulu. Isinya kira-kira `move(...)` beserta perintahnya, ditambah helper untuk memecah packing list menjadi pergerakan stok per (produk, kondisi). Implementasinya di `StockMovementService`.
- [ ] `UserClient` di `auth-client` (sekarang masih kosong) untuk mengambil nama/role user demi kebutuhan tampilan dan laporan.
- [ ] `TripClient` di `trip-client` (masih kosong) untuk mengecek status trip (harus sedang berjalan) dan ringkasannya.
- [ ] `RouteClient` di `master-client` sebagai interface tersendiri untuk data rute beserta outlet-nya (dibuat baru, bukan menempel ke `OutletClient`).

Untuk notifikasi, modul lain cukup memancarkan event (`NotificationEvent` yang generik, ditaruh di `snack-common`) lewat `ApplicationEventPublisher`, lalu modul notification mendengarkannya. Jadi tidak perlu `NotificationClient`, dan antar modul tidak perlu saling mengimpor kelas event.

Untuk laporan, modul reporting membaca agregat lewat query di repository-nya sendiri dan melengkapi nama lewat client yang ada. Jadi tidak perlu membuat client khusus sales.

> **Revisi 8 Agu 2026 — forecast TIDAK memakai view.** Keputusan memisahkan modul ke schema
> masing-masing (dan melarang FK lintas schema) membuat view lintas modul jadi penghambat
> ekstraksi: view mengunci reporting dan stock ke satu database. Forecast karena itu dibangun
> di atas `ProductClient` + `StockForecastClient`, dan hasilnya benar di kedua dunia. Pola
> ini yang dipakai laporan berikutnya; `receivables` (V004) — utang terakhir — **dilunasi
> 10 Agu 2026**: viewnya dibongkar jadi query native di `ReceivableRepository`, berkas
> migrasinya dihapus, dan tidak ada lagi view agregat di sistem ini.

Satu hal lagi yang perlu dipastikan: seluruh rangkaian lintas modul (misalnya buat quotation lalu kurangi stok) harus berjalan dalam satu transaksi supaya bisa dibatalkan bersama bila salah satu gagal.

## Modul trip — trip, cargo, titip, biaya, penutupan (baru sampai entity)

Client yang dipakai: `StockClient`, `ProductClient`, `RouteClient`, `UserClient`, `DocumentNumberClient`.

- [x] Entity semua tabel trip beserta enum-nya
- [ ] Trip: buat (status terencana), daftar, detail beserta ringkasan
- [ ] Muat van (H-1): input packing list per kardus/plastik, lalu transfer stok gudang → van; trip jadi berjalan
- [ ] Kirim cargo: packing list + berat total, keluar dari gudang ke lokasi transit
- [ ] Ambil cargo di loket: barang diterima masuk ke van
- [ ] Permintaan top-up: sales minta tambahan stok, warehouse dapat notifikasi, lalu penuhi lewat kiriman cargo (boleh sebagian atau tolak)
- [ ] Titip barang: parkir stok saat van penuh di tempat mana pun, dan mengambilnya lagi (boleh sebagian, bisa lintas trip)
- [ ] Biaya trip: catat pengeluaran (BBM, makan, dll) dan rekap per kategori
- [ ] Tutup trip: owner memverifikasi setoran (kas seharusnya = tunai − pengeluaran) lalu menutup trip. Opname van dan pengosongannya dilakukan warehouse lewat modul stock sebelum ini.
- [ ] Pantau trip real-time (posisi terakhir, aktivitas, dokumen baru)
- [ ] Sediakan `TripClient` untuk dipakai modul sales dan reporting

## Modul sales — kunjungan, penjualan, pembayaran, FOC, swap, refund (baru sampai entity)

Client yang dipakai: `StockClient`, `ProductClient`, `OutletClient`, `PriceClient`, `TripClient`, `UserClient`, `DocumentNumberClient`.

- [x] Entity semua tabel sales beserta enum-nya
- [ ] Kunjungan (activity): check-in dengan GPS dan foto, selesai, atau batal (dengan pembatalan menyeluruh)
- [ ] Stock In Slip: penjualan langsung (invoice) atau konsinyasi (titip untuk dijual); stok keluar dari van
- [ ] Invoice: dokumen tagihan, daftar yang belum lunas; pembatalan hanya lewat pembatalan kunjungan
- [ ] Balance stock: hitung retur, tentukan yang laku, terbitkan invoice; bisa terjadi di trip berikutnya
- [ ] Pembayaran: berdiri sendiri (tidak terikat kunjungan), bisa melunasi beberapa invoice sekaligus, boleh dicicil
- [ ] Walk-in: penjualan sekali klik ke pembeli langsung, wajib lunas
- [ ] Checkout + FOC (barang gratis): foto wajib, kunjungan ditutup
- [ ] Swap (tukar barang) atas retur penjualan langsung yang sudah dibayar; foto wajib, tidak menyentuh uang
- [ ] Piutang beserta aging; saldo kredit outlet
- [ ] Refund (prioritas rendah, opsional): tunai keluar saat diminta, kredit berlaku saat disetujui owner

## Modul notification — notifikasi dalam aplikasi (baru sampai entity)

Cara kerjanya berbasis event: modul lain memancarkan `NotificationEvent`, modul ini mendengarkan dan menyimpannya. Tidak perlu client khusus.

- [x] Entity `notifications`
- [ ] `NotificationEvent` di `snack-common` beserta helper untuk memancarkannya, dipakai saat outlet menunggu persetujuan, ada refund, stok menipis, permintaan top-up, piutang jatuh tempo, atau error sinkronisasi
- [ ] Listener di modul notification yang menyimpan notifikasi
- [ ] `GET /notifications` (polling), tandai sudah dibaca, retensi 30 hari

## Modul reporting — dashboard, laporan, pengaturan (dashboard & forecast jadi)

Data agregat diambil lewat interface `-client` tiap domain, **bukan view database** —
termasuk nama produk/outlet yang dilengkapi lewat `ProductClient` / `OutletClient` secara
batch. (Baris ini dulu berbunyi "diambil lewat view database" dan didampingi checkbox
"View baru: ringkasan penjualan…"; keduanya dibuang 11 Agu 2026 karena berlawanan dengan
keputusan 9 Agu — tidak ada lagi view agregat di sistem ini.)

- [x] Entity audit log, pengaturan sistem, riwayat impor
- [x] Dashboard owner & warehouse — `GET /dashboard/owner?period=`, `GET /dashboard/warehouse`
  (11 Agu 2026). Melunasi TECH_DEBT D-1. Merakit lima modul lewat modul baru
  `snack-sales-client` + `StockDashboardClient` + `TripClient.countInProgressTrips`/
  `totalCashDeposited` + `OutletClient.getOutlets`. Periode dihitung di **WIB**
  (`DashboardPeriodRange`, ber-test terpisah); pembanding memakai jendela sama panjang.
- [ ] Dashboard sales (`GET /dashboard/sales`) — sengaja ditunda, lihat TECH_DEBT T-11
- [ ] Ekspor PDF dan Excel: inventory, penjualan, aktivitas, aging piutang
- [ ] Pengaturan sistem; audit log
- [x] Forecasting (moving average) — `GET /forecast/products` (8 Agu 2026). Dihitung dari
  `ProductClient` + `StockForecastClient`, **tanpa view lintas modul**, supaya tetap benar
  bila modul dipindah ke schema/service tersendiri.
  ⚠️ **Menunggu modul sales untuk jadi akurat:** tanpa baris invoice, "terjual" diukur dari
  stok yang keluar ke outlet, sehingga konsinyasi yang belum laku ikut terhitung dan retur
  belum mengurangi — angkanya condong lebih besar dari permintaan sebenarnya. Saat modul
  sales jadi, pindahkan sumbernya ke `invoice_items`.
- [~] ~~Impor massal CSV~~ — **DIKELUARKAN dari cakupan** (keputusan 8 Agu 2026). Entity
  `BulkImport` dibiarkan, tetapi tidak ada controller/service dan tidak ada layar di FE.

## Sinkronisasi offline (backend)
- [x] Idempotency (sudah ada di platform); mobile mengirim ulang pakai endpoint biasa dengan kunci idempotency
- [ ] `GET /sync/pull`: paket data untuk cache mobile (produk, outlet + harga, invoice belum lunas, piutang, kredit, konsinyasi terbuka, stok van)
- [ ] Dokumentasikan urutan sinkronisasi antar dokumen

## Fondasi Frontend — monorepo (selesai 25 Juli 2026)

Dibangun dari referensi pola KasirMu, diadaptasi ke Aneka (single-DB → tanpa tenant; grup role owner+warehouse; header `X-Idempotency-Key`; sync **agregat** `/sync/pull`; cookie `asnack_sid`). Prinsip: **mock-first & env-switchable** ("BE ready = cukup isi env"); **UI/UX sengaja netral** (digarap fase berikutnya). Detail aturan: `CLAUDE.md` + `docs/FE-*.md`.

- [x] Monorepo pnpm 11 + Turborepo (`apps/web`, `apps/mobile`, `packages/*`), `nodeLinker: hoisted`; gate `pnpm build/lint/typecheck/test` hijau
- [x] `packages/types` (envelope + entitas BASE ikut DTO backend), `packages/constants` (40 permission + enum mirror CHECK DB + katalog error §16.2), `packages/format` (Rupiah integer + tanggal WIB)
- [x] `packages/contracts` (skema zod boundary: auth, product, receipt, walk-in, outbox, **`syncPullSchema`** agregat) — TDD
- [x] `packages/calc` (matematika uang: alokasi FIFO receipt §8.5, setoran trip-closure §6.1, discrepancy opname §5.4) — TDD + golden fixtures
- [x] `packages/mock` (fixtures BASE, dipakai lapisan mock; dihapus saat BE siap), `packages/theme` (design token netral — slot)
- [x] CI/CD: `.github/workflows/ci.yml` (test/typecheck/lint/test + Trivy + GitGuardian; build image web GHCR + EAS mobile; job ber-secret ter-guard `if:`) & `mobile-apk.yml` (APK Gradle tanpa kuota EAS)
- [x] Build: `apps/web/Dockerfile` (standalone, non-root); service `web` menyatu di `docker-compose.yml` root (satu network dengan backend); `apps/mobile/eas.json` (profil mock/sit/production/aab)

## Aplikasi Web — Next.js App Router / BFF (owner & warehouse)

Fondasi + satu slice referensi sudah jadi; fitur lain menyusul mengikuti pola `features/<area>/<domain>/{api/views.ts, actions.ts, components/}` + route, memakai peta rute→endpoint (API_CONTRACT §4–14, OWNER_FLOW §7). Endpoint 🔶 = belum ada di backend → pakai mock dulu (`app/api/**`).

Fondasi web:
- [x] Setup proyek (App Router, React 19, Tailwind v4, shadcn primitives), `output: standalone` + transpile paket workspace, security headers (`proxy.ts`)
- [x] BFF `server-client` — mock self-host ↔ Spring Boot gated `API_BASE_URL` (strip prefix `/api`, teruskan cookie sesi + `X-Client-Type: web`)
- [x] Auth dual-mode via Server Action (cookie `asnack_sid`, `getSessionUser` ber-cache, guard `requirePermissionPage` berbasis **permission** bukan nama role)
- [x] Shell `(owner)/owner/*` & `(warehouse)/warehouse/*` + slot navigasi per-role (disaring RBAC dari `/auth/me`), theme tokens netral (CSS vars), envelope + contracts wired
- [x] Slice REAL end-to-end: Produk list/CRUD → `/products`
- [x] **Produk lengkap** (8 Agu 2026) — `/owner/products`: pencarian ber-debounce, filter kategori
  & status, paginasi, panel geser Tambah/Ubah, dan dialog hapus yang menyebut konsekuensi SKU
  §4.4. Seluruh state di URL (`?search=&categoryId=&isActive=&page=&new=1&edit={id}`) sehingga
  hasil filter bisa dikirim ke staf dan tombol Back menutup panel. Detail `/owner/products/{id}`
  merakit lima sumber paralel (produk, `/stock/balances`, `/price-codes/items`,
  `/stock/movements`, `/production-batches`) dengan Suspense per-kartu. Primitif UI kini
  shadcn sungguhan (`components.json` + token alias di `globals.css`), bukan tiruan tangan.
  **Seluruh gap backend-nya sudah ditutup 8 Agu 2026** (lihat "Modul master", "Modul stock",
  "Modul reporting"), jadi `capabilities.ts` yang dulu menyembunyikan fitur belum-didukung
  sudah dihapus — layar ini kini identik di mode mock maupun mode backend. Fitur impor CSV
  dikeluarkan dari cakupan atas keputusan owner.
- [x] Slice MOCK: Dashboard owner → `/dashboard/owner` (backend nyatanya menyusul 11 Agu 2026;
  route mock-nya tetap ada dan bentuk trennya kini mengikuti `?period=`, sama dengan backend)
- [x] Gate halaman diturunkan dari `nav-config` (`shared/nav/route-permissions.ts`) — menu dan izin akses berasal dari satu tabel; ber-test, termasuk penjagaan "tiap entri menu punya `page.tsx`"
- [x] Semua rute di menu punya halaman (`shared/ui/under-construction.tsx`) — tidak ada lagi entri menu yang berujung 404; halaman diganti slice sungguhan saat fiturnya digarap

Owner (belum — rutenya sudah ada sebagai halaman "sedang dibangun"):
- [x] **Outlet** (9 Agu 2026) — `/owner/outlets`: daftar (tabel ≥1024px / kartu di
  bawahnya), cari nama ber-debounce, filter provinsi, tab status, panel geser
  tambah/ubah, dialog Setujui + Hapus. **Banner antrean** di atas daftar (bukan halaman
  terpisah) memakai `GET /outlets/pending-approval?size=1` — dijaga `outlet:approve`,
  jadi staf gudang tidak melihat pekerjaan yang bukan miliknya.
  - Halaman detail `/owner/outlets/[id]` SENGAJA belum dibuat: isinya (harga khusus
    outlet, riwayat kunjungan, piutang) milik modul yang belum digarap, jadi sekarang ia
    hanya akan jadi "panel yang sama tapi lebih besar".
  - **Tolak DITUNDA** — `POST /outlets/{id}/reject` belum ada di `OutletController`, dan
    layar sengaja tidak menampilkan tombolnya selama endpointnya belum ada. Bila dibuat:
    status → `INACTIVE`, alasan WAJIB diisi (menolak tanpa alasan tak berguna bagi sales
    yang mendaftarkan).
- [x] **Provinsi jadi master data** (9 Agu 2026) — `master.provinces` (38 baris, kode
  BPS) + `outlets.province_id` FK menggantikan teks bebas; `GET /outlets` menerima
  `?provinceId=` (bukan `?province=`). Alasannya: filter provinsi membandingkan PERSIS,
  sehingga teks bebas dari lapangan membuat filter itu mustahil ditepati.
  Ikut berubah: `OutletRequest/Response`, `packages/types` + `contracts`, skema SQLite
  mobile (`province_id` + `province_name` didenormalisasi), `SyncPullResponse.OutletItem`.
- [ ] Tolak outlet — `POST /outlets/{id}/reject` (`outlet:approve`): status → `INACTIVE`,
  `notes` WAJIB, non-`PENDING_APPROVAL` → 422 `OUTLET_NOT_PENDING`. Satu-satunya endpoint
  master yang masih kurang.
- [x] **Harga Outlet / Price Code** (9 Agu 2026) — `/owner/pricing` + detail
  `/owner/pricing/{id}`. Model harga DIGANTI TOTAL: `outlet_product_prices` (harga per
  pasangan outlet×produk) dibuang, diganti `master.price_codes` + `price_code_items`,
  dan outlet di-assign ke satu code lewat `outlets.price_code_id` (nullable). Alasannya
  di PRD §10.5: harga ditetapkan per golongan pelanggan, bukan per toko.
  - Daftar: cari kode/nama ber-debounce, `itemCount`/`outletCount` dari BE, baris ADALAH
    tautan ke detail (berbeda dari Outlet — di sini detail punya isi sendiri), panel geser
    Ubah, dialog Hapus yang menyebut konsekuensi "outlet kembali ke harga dasar" dan
    menampilkan penolakan 400 sebagai jalan keluar.
  - Detail: SELURUH produk aktif + kolom harga; isian kosong = pakai harga dasar (itemnya
    dihapus saat simpan). Draf ditahan lalu dikirim sekali lewat `PUT /{id}/items`
    (replace penuh); bar Simpan lengket menyebut BERAPA perubahan.
  - Izin: keluarga `price_code:*` SENDIRI, bukan `product:*` — WAREHOUSE_STAFF memegang
    `product:create/read/update`, jadi menumpang keluarga produk berarti gudang bisa
    menaikkan harga jual. V002 mengecualikannya dari grant warehouse & sales.
  - Assignment ada di panel Outlet saja (combobox bersama + `searchPriceCodesAction`);
    layar Pricing hanya MENAMPILKAN berapa outlet memakai sebuah code.
  - Dampak mobile NOL: `SyncPullResponse.PriceItem` tetap `(outletId, productId, price)` —
    server yang meratakan price code sebelum mengirim, sehingga aturan fallback tidak
    berpindah ke perangkat yang tak bisa diperbaiki cepat saat salah.
- [x] **Detail Outlet + sisi BACA modul Sales** (10 Agu 2026) — `/owner/outlets/{id}`.
  Halaman ini sengaja tidak dibuat 9 Agu ("hanya akan jadi panel yang sama tapi lebih
  besar"); alasan itu gugur begitu modul penjualan dibuka sisi bacanya.
  - **`snack-sales`**: tiga folder yang selama ini hanya berisi `package-info.java`
    (`repository/`, `service/`, `controller/`) kini terisi — `GET /invoices`,
    `/invoices/summary`, `/receivables`, `/activities`, semuanya ber-`outletId` wajib
    dan BACA saja. Sisi tulisnya (quotation/invoice/receipt) tetap belum ada.
  - **`snack-auth-client` diisi**: `UserClient` + `UserClientResponse` (+ varian batch)
    — sebelumnya modul lain tak punya satu pun jalur sah mengubah `sales_user_id` jadi
    nama, sehingga riwayat kunjungan hanya bisa memajang UUID. User ter-soft-delete
    TETAP dikembalikan: invoice & kunjungan staf yang sudah keluar tetap ada di riwayat.
  - **`snack-master`**: `GET /outlets/{id}` (baru — sebelumnya daftar satu-satunya jalan
    membaca outlet) dan `?outletId=` pada `GET /routes`.
  - **Izin baru `invoice:read` + `activity:read`** — keluarga tersendiri, bukan
    `dashboard:view_owner` (sales nanti perlu membaca miliknya sendiri di mobile).
    WAREHOUSE_STAFF **dikecualikan eksplisit** di V002; tanpa itu klausa
    `p.action IN (…,'read')` menyapunya masuk — jebakan yang sama sudah dua kali ditambal.
  - **Seed transaksional pertama** (V002 §9.10): trip, kunjungan berfoto, quotation,
    invoice, saldo kredit. Sebarannya menyentuh setiap keadaan kartu — OVERDUE, PENDING,
    lunas, saldo-kredit-tanpa-invoice, dan outlet tanpa transaksi sama sekali. Nomor
    dokumen mulai dari `900001` supaya `platform.document_sequences` TIDAK perlu di-seed
    (DB_SCHEMA §8.4 + `DocumentNumberServiceIT` menjaga barisnya lahir dari service).
  - **Utang view dilunasi**: `receivables` (V004) dibongkar jadi query native di
    `ReceivableRepository.summarize`; berkas migrasinya dihapus. Tidak ada lagi view
    agregat di sistem ini.
> Utang teknis yang sudah terpasang di kode dicatat terpisah di
> **[docs/TECH_DEBT.md](TECH_DEBT.md)**. Cacat 500-alih-alih-400 pada
> `GlobalExceptionHandler` yang ditemukan di sesi ini sudah dilunasi — lihat entri
> di bawah.

- [x] **Sisa utang teknis D-1 & D-5 dilunasi** (10 Agu 2026) — bagian "Cacat yang
  menyentuh pengguna" di TECH_DEBT kini kosong.
  - **`snack-common` 1.2.0**: `GlobalExceptionHandler` memetakan
    `MissingServletRequestParameterException` → **400 ber-`errors.fields`** yang MENYEBUT
    nama paramnya (dulu jatuh ke fallback `Exception` → 500 tanpa petunjuk apa pun).
    Ikut dipetakan `MethodArgumentTypeMismatchException` — "dikirim tapi salah bentuk"
    (mis. `?outletId=bukan-uuid`, atau path variable `{id}` yang bukan UUID) adalah
    gejala dan sebab yang sama, hanya beda exception. Berlaku SELURUH controller:
    `/invoices`, `/invoices/summary`, `/receivables`, `/activities` diverifikasi
    langsung ke app yang berjalan. Param OPSIONAL yang absen sengaja tidak ikut tersapu.
  - **Reaktor naik ke 1.2.0**; test penjaga `OutletSalesControllerTest` yang dulu
    menegaskan 500 dibalik menjadi menuntut 400 + nama field, persis seperti yang
    direncanakan saat penjaga itu dipasang.
  - **Izin menu = izin endpoint**: `/owner/invoices` dan `/owner/receivables` beralih
    dari `dashboard:view_owner` ke **`invoice:read`**, sesuai `@PreAuthorize` di
    `OutletSalesController`. Dikunci `route-permissions.test.ts`. Catatan jujur: dengan
    peran seed sekarang gejala yang ditulis di TECH_DEBT (lolos menu lalu 403 di dalam)
    TIDAK bisa terjadi — OWNER punya kedua izin, dan shell `(owner)` tetap menuntut
    `dashboard:view_owner` sehingga SALES_STAFF diarahkan ke `/403` sebelum sampai ke
    halaman mana pun. Nilainya ada pada saat kedua layar itu digarap: dua gerbang yang
    tidak lagi saling bertentangan.

- [x] **Rute + urutan kunjungan** (10 Agu 2026) — `/owner/routes` & `/owner/routes/{id}`.
  Menutup tautan menggantung: kartu "Masuk rute" di detail outlet sudah berbunyi "urutan
  ke-1 dari 5" dan menautkan ke menu yang masih placeholder.
  - **Daftar** (nama · jumlah outlet · dipakai trip) dengan baris sebagai tautan ke
    detail, panel geser hanya untuk identitas, dan dialog hapus yang menyebut konsekuensi
    sebenarnya — outletnya TIDAK ikut terhapus, yang hilang jadwal kunjungannya.
  - **Detail = penyusun urutan ber-DRAF** (pola `price-editor.tsx`): naik/turun/keluarkan
    + combobox tambah outlet yang mencari di server, satu tombol Simpan mengirim
    `POST /{id}/outlets` sekali, bar aksi lengket menyebut BERAPA perubahan, dan
    menavigasi keluar dengan draf tersisa memperingatkan. `sequenceOrder` dihitung ULANG
    1..n dari urutan tampilan — urutan bolong membuat kartu di §4.5 berbunyi
    "ke-4 dari 3".
  - **Tiga cacat backend dilunasi** (dulu D-2/D-3/D-4 di TECH_DEBT): guard hapus untuk
    rute yang dipakai trip berjalan, partial unique index `uq_routes_name_active` (V005)
    + 409 di service, dan `@NotEmpty` dibuang dari `AssignRouteOutletsRequest` sehingga
    rute bisa dikosongkan. Ditambah `GET /routes/{id}` yang selama ini tidak ada, dan
    `?search` pada `GET /routes` — tanpa itu kotak cari di layar akan bekerja di mode
    mock lalu mati DIAM-DIAM di backend nyata, karena Spring mengabaikan query param
    yang tak terdaftar tanpa error (jebakan yang sama pernah kena `GET /outlets`).
  - **`snack-trip-client` diisi**: `TripClient.existsActiveByRouteId` +
    `countActiveByRouteIds` (batch) — sebelumnya modul master tak punya satu pun jalur
    sah menanyakan apakah sebuah rute masih dipakai. Implementasinya `TripQueryService`,
    bean pertama di modul `snack-trip`. Yang dihitung hanya trip AKTIF, himpunan yang
    persis sama dengan yang ditolak guard hapus — kalau berbeda, baris bertulis "belum
    dipakai" bisa gagal dihapus. `RouteServiceTest` menjaga agar jumlahnya ditanyakan
    SEKALI per halaman, bukan per baris.
  - **Seed**: V006 menambah "Rute Sumbar" yang sengaja kosong & bebas trip, sejajar
    dengan fixture mock — supaya jalur hapus dan keadaan-kosong bisa dicoba di KEDUA
    mode tanpa menyiapkan data manual.
- [ ] Impor CSV harga (FR-PRICE-02) — DITUNDA; endpoint bulk lama dibuang bersama modelnya.
- [ ] Penjadwalan / riwayat harga — di luar cakupan; `price_code_items` tanpa dimensi waktu.
- [x] **Kategori** (8 Agu 2026) — `/owner/categories`: daftar, paginasi, panel geser
  tambah/ubah, dialog hapus. Menutup lubang nyata: sebelumnya tidak ada layar kategori
  sama sekali, sehingga instalasi baru hanya punya kategori dari seed dan owner tak bisa
  menambah yang berikutnya — padahal setiap produk wajib berkategori dan kategori itulah
  yang memasok awalan kode SKU otomatis. `GET /categories` kini menerima `?search`
  (nama ATAU awalan SKU) + `GET /categories/{id}` — ditambahkan bersama dropdown
  cari-di-server yang dipakai layar Produk.
- [x] Rute (+assign outlet berurutan) — `/routes*` (10 Agu 2026)
- [ ] Trip (+create, live-monitor, close) — `/trips*` (🔶)
- [ ] Refund approve/reject — `/refunds*` (🔶)
- [ ] Piutang — `/receivables*` (🔶)
- [ ] Laporan + ekspor (sales/trip-closure/receivable/foc/performance/stock) — `/reports/*/export` (🔶)
- [ ] Forecast produk — `/forecast/products` (🔶) — brief siap:
      **[docs/FORECAST_SCREEN_PROMPT.md](FORECAST_SCREEN_PROMPT.md)**. Backend + mock +
      kontrak semuanya sudah ada; praktis tinggal layarnya.
- [x] **Pengguna** (11 Agu 2026) — `/owner/users`: daftar (cari nama/email + filter peran),
  panel geser tambah/ubah, dialog reset password, dialog ganti password sendiri, dialog
  hapus. Menutup lubang nyata: instalasi baru hanya punya 3 user seed, dan tanpa layar ini
  owner tak bisa membuat akun gudang/sales sama sekali — padahal seluruh gating aplikasi
  bergantung pada `role` milik user.
  - **Utang identitas akun ikut dilunasi** (baris TECH_DEBT-nya dihapus): `email` kini ada
    di `PUT /users/{id}` (409 yang mengecualikan diri sendiri, tetap menembus soft-delete),
    dan password punya dua endpoint sendiri — `POST /users/{id}/reset-password`
    (`user:manage`, tanpa password lama, menolak diri sendiri) + `POST /auth/change-password`
    (siapa pun yang login, WAJIB password lama). Keduanya mencabut sesi lewat indeks Redis
    baru `web:user-sessions:{userId}`; ganti-sendiri menyisakan sesi yang sedang dipakai
    DAN menerbitkan token baru untuknya, supaya ia tidak mati diam-diam 1 jam kemudian.
  - **Password TIDAK menumpang form Ubah** meski endpointnya sudah ada: konsekuensinya
    berbeda jenis (sesi user diputus), jadi ia butuh konfirmasinya sendiri.
  - **Aksi yang pasti ditolak server tidak ditawarkan** (pola `owner/outlets`): baris "Anda"
    tanpa Hapus, sakelar Aktif-nya mati, dan Reset password diganti "Ganti password saya".
  - Matriks izin per peran sengaja DI LUAR cakupan → TECH_DEBT T-8 (`/owner/roles`).
- [ ] Matriks izin per peran — `/roles/{id}/permissions` (TECH_DEBT T-8)
- [ ] Bulk import (template/upload/confirm) — `/bulk-imports/*` (🔶)
- [ ] Audit log — `/audit-logs` (🔶)
- [ ] Pengaturan sistem (+logo) — `/system-settings` (🔶)
- [ ] Notifikasi (bell polling, mark-read) — `/notifications*` (🔶)

Warehouse (belum — rutenya sudah ada sebagai halaman "sedang dibangun"):
- [ ] Dashboard gudang — `/dashboard/warehouse` (**backend siap** sejak 11 Agu 2026; layarnya
  masih placeholder, route mock-nya belum ada — buat keduanya bersamaan)
- [ ] Batch produksi — `/production-batches`
- [ ] Pergerakan stok — `/stock/movements`
- [ ] Saldo stok + low-stock — `/stock/balances*`
- [ ] Opname (termasuk opname van) — `/stock/opnames`
- [ ] Muat van (packing list) — `/trips/{id}/van-loadings` (🔶)
- [ ] Cargo (pemenuhan top-up) — `/cargo/shipments` (🔶)
- [ ] Top-up inbox (tolak) — `/topup-requests` (🔶)

## Aplikasi Mobile — Expo React Native offline-first (sales)

Fondasi + slice referensi sudah jadi; alur lapangan menyusul mengikuti pola `features/<domain>/{screens, hooks, domain, store, api/*.http.ts}` + route tipis (re-export). Mutasi masuk **outbox** lalu di-push per-endpoint sesuai urutan sync (API_CONTRACT §15.3); peta layar §6.3.

Fondasi mobile:
- [x] Setup Expo Router + NativeWind + providers (Zustand per-domain + React Query + safe-area/gesture), theme netral, `resetAllStores()` saat logout
- [x] `apiClient` — Bearer + refresh **single-flight** + `X-Idempotency-Key`; token di `expo-secure-store`; konektivitas `netinfo`; `services/camera` (isolasi expo-camera)
- [x] Offline: Drizzle + expo-sqlite — schema/dao/migrasi untuk produk, outlet, harga, **trip aktif** (working-set §15.1: tripId + outlet-di-route, dibutuhkan semua mutasi offline), invoice, piutang, kredit, **outbox**, sync-meta; driver diisolasi (`db/client.ts`+`reactive.ts`, swappable op-sqlite)
- [x] Sync engine — PULL **agregat** `/sync/pull` (short-circuit + seed dari `packages/mock` saat mock), PUSH outbox per-endpoint urutan §15.3; auto-sync via netinfo; `reconcile` saat start
- [x] Auth switch `mock|http` (§7b), route guard `<Redirect>` berbasis auth store
- [x] Slice referensi: Login sales (real ke `:8080` / mock) + daftar produk (cache SQLite reaktif `useLiveQuery`) + layar Sinkron (status outbox + logout)

Alur lapangan (belum):
- [ ] Layar Sinkron awal `/sync/pull` (progress + retry) — engine sudah ada, tinggal UI penuh
- [~] Trip aktif — konteks trip aktif dari `/sync/pull` **sudah di-cache** (tabel `trips`, dipakai mutasi offline); layar daftar/detail + `GET /trips`, `/trips/{id}` penuh menyusul
- [ ] Check-in activity (GPS + foto) → complete/cancel — `/activities*`
- [ ] Stock In Slip (konsinyasi/direct) — `/quotations`
- [ ] Balance stock — `/balance-stock`
- [ ] Walk-in (wajib lunas) — `/walk-in-sales`
- [ ] Pembayaran (multi-invoice FIFO, boleh cicil) — `/invoices`, `/receipts`
- [ ] Checkout + FOC (foto wajib) — `/checkout`
- [ ] Refund / Swap (foto wajib) — `/refunds`, `/swaps`
- [ ] Biaya trip — `/expenses`
- [ ] Top-up / Titip / Ambil cargo — `/topup-requests`, `/stock/titips` (+pickups), `/cargo/shipments/{id}/pickup`
- [ ] Dashboard sales — `/dashboard/sales`
- [ ] Cetak struk thermal 58/80 mm lewat Bluetooth (lihat Spike)

## Spike (riset kecil sebelum konstruksi)
- [x] Cetak struk ESC/POS di React Native — R-11 **LULUS** 15 Juli 2026 (`spike/printer-encoder`, ketiga profil kertas terverifikasi). Lapis B (transport BLE, butuh HP fisik) & Lapis C (cetak nyata, butuh printer) belum dibuktikan
- [x] Antrean offline SQLite + Drizzle — R-12 **LULUS** 15 Juli 2026 (`spike/offline-sync`, 8 verifikasi, 0 duplikat). Belum dibuktikan: driver op-sqlite di Android, netinfo nyata, `idempotency_keys` backend sungguhan, antrean ≥50 transaksi
- [ ] Keputusan strategi ketahanan cetakan thermal (masih terbuka di PRD)

## Pengujian & serah terima
- [ ] Black-box testing seluruh fitur wajib MVP
- [ ] Uji end-to-end alur lengkap (produksi → trip → jual → bayar → tutup trip)
- [ ] UAT bersama owner
- [ ] Manual pengguna dan pelatihan

## Catatan
- Refund prioritasnya rendah dan opsional untuk MVP; retur penjualan langsung umumnya diselesaikan lewat swap.
- Prasyarat teknis paling awal adalah `StockClient`, disusul `UserClient`, `TripClient`, dan `RouteClient`.
- Urutan pengerjaan backend yang disarankan: siapkan kontrak client dulu, lalu trip, sales, notification, reporting, terakhir sinkronisasi. Frontend menyusul atau paralel.
- Kalau saat pembangunan ada perubahan skema, edit V001 lalu reset database dan migrasi ulang, sambil menjaga SchemaValidationIT tetap hijau.
- Frontend ⇄ backend: fitur FE bertanda 🔶 (trip, sales, refund, receivable, reporting, forecast, notification, `/sync/pull`) baru bisa dari mock → real setelah modul backend terkait jadi. Fitur FE yang endpoint-nya sudah ✅ (auth, master, stock) bisa langsung ke real cukup dengan mengisi env (`API_BASE_URL` web / `EXPO_PUBLIC_API_BASE_URL` mobile) — lihat `docs/FE-MOCK-CHECKLIST.md`.
- Arsitektur & konvensi frontend terserap dari `FRONTEND_ARCHITECTURE_PROMPT.md` ke `CLAUDE.md` (root) + `docs/FE-DOMAIN-LAYERING.md`, `docs/FE-MOCK-CHECKLIST.md`, `docs/BUILD-MOBILE.md`, dan `README.md`; prompt itu boleh dihapus. Pola pengerjaan diambil dari referensi KasirMu (repo terpisah, di luar monorepo ini), diadaptasi.
