# FE — Checklist Hapus Mock (saat backend siap)

Prinsip: **"BE ready = cukup isi env."** Isi env dulu → app langsung pakai backend tanpa ubah kode layar.
Penghapusan file mock di bawah bersifat OPSIONAL (kebersihan), dilakukan setelah backend stabil.

> ## ⛔ Daftar ini BEKU sejak 13 Agustus 2026
>
> **Jangan menambahkan apa pun ke checklist ini.** Fitur baru — web maupun mobile — dibangun
> langsung di atas backend nyata: tidak ada route mock baru di `apps/web/src/app/api/**`,
> tidak ada fixture baru di `packages/mock`, tidak ada blok `if (env.useMock)` atau
> `*.mock.ts` baru di mobile. Alasannya deadline; aturan lengkapnya di `CLAUDE.md` bagian
> "Fitur baru: langsung ke backend nyata, tanpa mock, tanpa test".
>
> Yang ada di bawah tetap berlaku apa adanya: mock lama masih hidup, `server-client` tetap
> env-switchable, dan penghapusannya tetap opsional. Daftar ini hanya **menyusut**, tidak
> bertambah.
>
> Konsekuensi yang harus diketahui saat menjalankan app: layar yang dibangun setelah
> tanggal ini **tidak punya mode mock**. Dengan `API_BASE_URL` kosong ia 404 dan merender
> keadaan gagal-muat — mis. `/warehouse/dashboard` (13 Agu 2026), layar pertama yang lahir
> di bawah aturan ini. Untuk mencobanya: isi env dan nyalakan backend.
>
> **Pembaruan 21 Agu 2026 — apa yang berubah sejak daftar ini dibekukan.**
> (a) **`GET /sync/pull` sudah ADA di backend** sejak 15 Agu 2026 (`snack-platform`), jadi
> mode mock mobile bukan lagi satu-satunya cara menjalankan sinkronisasi: begitu
> `EXPO_PUBLIC_API_BASE_URL` terisi, blok `if (env.useMock)` pada `pullDelta` adalah
> satu-satunya yang menghalangi. (b) **`features/trip` dipecah** jadi sepuluh fitur, jadi
> blok mock jalur baca dokumen lapangan ikut berpindah berkas — daftar mobile di bawah
> sudah disesuaikan. (c) **Layar mobile yang lahir 19–21 Agu 2026** (Beranda, Muatan van,
> Rencana kunjungan, Profil, Setelan, tab Sinkron penuh) **tidak punya mode mock** sama
> sekali, sama seperti layar web sejak 13 Agu: dengan env kosong ia tidak menampilkan data
> palsu, ia tidak menampilkan apa-apa.
>
> **`/owner/receivables` (+ `[outletId]`, 14 Agu 2026) adalah kasus yang paling mudah
> disalahpahami di daftar ini.** Route mock `api/receivables/` yang ada di bawah melayani
> `GET /receivables?outletId=` (kartu piutang di halaman detail outlet) — ia TIDAK melayani
> `GET /receivables/aging` yang dipakai layar piutang, dan tidak akan ditambahkan. Jadi
> dengan env kosong: kartu di `/owner/outlets/[id]` tetap hidup, sementara `/owner/receivables`
> merender gagal-muat. Itu bukan mock yang rusak — itu satu path yang ber-mock bersebelahan
> dengan satu path yang memang tidak.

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
  Ditambahkan untuk layar Outlet: `provinces/` (+`[id]/`), `outlets/[id]/`, penolong
  `outlets/_validate.ts`, dan `_lib/session.ts`. **`outlets/[id]/approve/` dan
  `outlets/pending-approval/` DIHAPUS 2 Sep 2026** bersama seluruh alur persetujuan outlet
  (UC-O-06 & UC-O-07 dicabut) — daftar ini memang hanya menyusut. `isOwner` di
  `_lib/session.ts` ikut hilang: satu-satunya pemakainya adalah `POST /outlets` yang dulu
  menentukan status dari PERAN pembuatnya, dan outlet kini selalu lahir `ACTIVE`. **Bukan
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
  Ditambahkan untuk modul Trip (§6, §12, 12 Agu): `trips/` (GET+POST), `trips/[id]/`,
  `trips/[id]/van-loadings/`, `trips/[id]/close/`, `cargo/shipments/` (GET+POST),
  `topup-requests/`, `topup-requests/[id]/reject/`, `expenses/`, `stock/titips/`, dan
  `stock/locations/`. Yang ditiru bukan hanya bentuk responsnya melainkan **efek
  sampingnya**: muat van memindahkan saldo gudang→van sebagai movement AGREGAT per
  (produk, kondisi) DAN menaikkan trip ke `IN_PROGRESS` sendiri; cargo ber-`topupRequestId`
  menggerakkan status permintaan sendiri ke `FULFILLED`/`PARTIALLY_FULFILLED`; `close`
  menolak bila saldo van belum nol dan membalas 422 `TRIP_NOT_ACTIVE` pada percobaan
  kedua.
  Ditambahkan bersama modul Trip di MOBILE (13 Agu 2026), enam route milik SALES:
  `trips/current/`, `POST` pada `expenses/`, `POST` pada `topup-requests/`,
  `cargo/shipments/[id]/pickup/`, `POST` pada `stock/titips/`, dan `stock/titip-pickups/`.
  Keenamnya **tidak dipakai layar web mana pun** — pemakainya outbox mobile, dan itu
  memang cara membuktikannya: arahkan `EXPO_PUBLIC_API_BASE_URL` mobile ke server Next ini
  (lihat "Mode ROUTE MOCK WEB" di bagian Verifikasi berkas ini). Tanpa langkah itu keenamnya
  adalah kode yang tak pernah dibuktikan benar — persis yang dihindari komentar aslinya
  ketika keempat di antaranya sengaja ditunda sampai Bagian 3.
  **`X-Idempotency-Key` TIDAK disimulasikan** oleh route mock mana pun (tak satu pun
  memilikinya hari ini), jadi anti-duplikat hanya bisa dibuktikan melawan Spring Boot nyata.
  Gate izin `categories/` ikut disesuaikan ke keluarga `category:*` (V003 §9.11); GET-nya
  dulu tak dijaga sama sekali.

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
  Sejak 12 Agu ia juga **menurunkan forecast** (`listProductForecasts(period)`) dari
  produk aktif + saldo + `mockProductOutflows`, memakai rumus `ForecastServiceImpl`
  (rata-rata dibulatkan ke ATAS, `SPOILED` tidak dihitung layak jual, cover dibatasi 999).
  Dulu `mockProductForecasts` menyimpan hasil yang sudah dihitung, dan baris tersimpan
  tidak bisa menjawab `?period=` — pemilih periode di `/owner/forecast` akan tampak mati
  di mode mock lalu hidup sendiri begitu env diisi. Fixture-nya kini beroffset RELATIF
  (`daysAgo`), bukan tanggal absolut, supaya ia tidak menua keluar dari jendela 30 hari
  dan menjatuhkan seluruh layar ke keadaan "belum ada penjualan" tanpa ada yang menyentuh
  kode.
  Sejak 12 Agu (modul trip) ia memegang **enam kunci state baru** — `stockLocations`,
  `vanLoadings`, `cargoShipments`, `topupRequests`, `stockTitips`, `expenses` — plus
  `docSequences` (padanan `platform.document_sequences`, grain per prefix+TAHUN persis
  `DocumentNumberServiceImpl`). `trips` naik dari BACA-SAJA menjadi bisa ditulis. Seluruh
  agregatnya DITURUNKAN, tak satu pun disimpan: `tripSummaryOf()` menjumlahkan biaya dari
  state, dan **empat angka penjualannya hardcode 0 dengan sengaja** — backend nyata pun
  membalas nol selama sisi tulis modul penjualan belum ada (T-2), jadi mengarang angka di
  sini akan membuat keterangan "pencatatan penjualan belum tersedia" di layar terbaca
  bohong. `moveAll()` memeriksa stok untuk SELURUH perintah sebelum menyentuh satu pun
  saldo, meniru jaminan "satu transaksi" backend.
- (Import `@anekasnack/mock` HANYA muncul di dua file di atas.)

### Mobile
- `apps/mobile/src/features/auth/api/auth.mock.ts` — impl auth mock (+ password seed).
- `apps/mobile/src/bootstrap/seed.ts` — seed SQLite dari `@anekasnack/mock`.
- `mockTransport` di `apps/mobile/src/adapters/http-transport.ts` + percabangan `env.useMock`
  pada `pushOutboxDeps` di `core/container.ts` → sisakan `transport: httpTransport`.
  (Dulu berupa blok `if (env.useMock)` di dalam loop push; kini adapter, jadi menghapusnya
  cukup mengganti satu baris — tanpa bedah di tengah logic.)
- Baris `if (env.useMock) return;` pada `pullDelta()` di `apps/mobile/src/sync/engine.ts`.
- Baris `if (env.useMock) return;` pada `refreshFieldData()` di
  `apps/mobile/src/sync/field.ts` **dan** pada jalur baca dokumen lapangan yang
  dipanggilnya. **Letaknya berpindah 19–21 Agu 2026** karena `features/trip` dipecah:
  keenam fungsi yang dulu berkumpul di `features/trip/api/index.ts` kini tinggal di
  `features/{trip,cargo,expenses,titip,topup}/api/index.ts` — satu blok per berkas.
  Berkas-berkasnya sendiri PERMANEN: itulah jalur baca nyata dokumen lapangan, yang
  **tetap per-endpoint meski `/sync/pull` sudah mendarat 15 Agu 2026** (paket pull sengaja
  tidak memuat keempat tabel dokumen lapangan). Dua jalur baca yang lahir setelah
  13 Agu 2026 — `features/van-stock` dan `features/visits` — sengaja **tidak punya blok
  itu sama sekali**; dalam mode mock keduanya tak pernah tercapai sebab `refreshFieldData`
  sudah berhenti lebih dulu.
- Blok seed modul Trip di `apps/mobile/src/bootstrap/seed.ts` — `tripsDao.saveCurrent(
  mockActiveTrip)` + keempat `upsertMany` dokumen lapangan. **`tripsDao.setActive` di
  atasnya JANGAN ikut dihapus** selama seed masih ada: `saveCurrent` mempertahankan
  `outletsInRoute` dari baris yang sudah ada, jadi tanpa `setActive` lebih dulu daftar
  outletnya kosong dan mutasi lapangan offline kehilangan rutenya.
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

  Catatan kedua: backend **wajib dijalankan dengan JVM ber-zona UTC**. Tanpa itu ia menolak
  boot — disengaja, lihat conventions §3.8. Kalau penjaganya dilewati, setiap jam di layar
  akan meleset sebesar offset zona server tanpa satu pun pesan error.

  **Di Windows, `TZ=UTC` TIDAK berpengaruh** (terverifikasi 12 Agu 2026): `TZ` adalah
  variabel lingkungan Unix, dan JVM di Windows membaca setelan zona Windows — sehingga
  `UtcTimeZoneVerifier` tetap menolak boot dengan *"Zona waktu JVM harus UTC, sekarang
  'Asia/Jakarta'"*. Yang berlaku di semua sistem operasi adalah properti sistem JVM:

  ```bash
  # Linux/macOS
  TZ=UTC DB_PORT=6433 mvn -o -pl snack-app spring-boot:run
  # Windows (dan aman di mana pun)
  DB_PORT=5433 mvn -o -pl snack-app spring-boot:run -Dspring-boot.run.jvmArguments="-Duser.timezone=UTC"
  ```

  Test tidak pernah terkena ini karena `pom.xml` induk sudah memasang `-Duser.timezone=UTC`
  di `argLine` surefire.

  Catatan ketiga: `spring-boot:run -pl snack-app` mengambil modul lain dari `~/.m2`, BUKAN
  dari sumber. Setelah mengubah modul mana pun, jalankan `mvn -o install -DskipTests` lebih
  dulu — kalau tidak, aplikasi menyala memakai jar lama dan endpoint baru membalas 404
  sementara yang lama tetap 200. Gejalanya menyesatkan: aplikasinya benar-benar hidup.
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

### Mode ROUTE MOCK WEB — satu-satunya cara enam route sales terbukti

Dipindahkan dari `docs/TRIP_PROMPT.md` saat berkas itu dihapus (13 Agu 2026), sebab modul
trip sudah selesai dan brief-nya tak punya alasan hidup lagi.

Enam route mock milik SALES (`trips/current/`, `POST expenses/`, `POST topup-requests/`,
`cargo/shipments/[id]/pickup/`, `POST stock/titips/`, `stock/titip-pickups/`) **tidak
dipakai layar web mana pun** — pemakainya outbox mobile. Mode mock bawaan mobile juga tidak
menyentuhnya (`mockTransport` no-op + jalur baca di-short-circuit), jadi tanpa langkah di
bawah keenamnya adalah kode yang tak pernah dibuktikan benar.

1. `pnpm --filter web dev` (biarkan `API_BASE_URL` kosong — route mock yang melayani).
2. `apps/mobile/.env` → `EXPO_PUBLIC_API_BASE_URL=http://<ip-lan>:3000/api`.
   **IP LAN, bukan `localhost`**: emulator/perangkat punya `localhost` sendiri.
3. Login `sales@anekasnack.com` / `password123`, lalu buktikan alur penuhnya:
   `GET /trips/current` mengisi tab Trip → catat biaya → ajukan top-up → di web, gudang
   menerbitkan cargo yang menyebut `topupRequestId` → status permintaan bergerak **sendiri**
   → sales mengambil cargo → stok `CARGO_IN_TRANSIT` pindah ke van.

**Batasnya:** `X-Idempotency-Key` TIDAK disimulasikan route mock mana pun, jadi anti-duplikat
hanya bisa dibuktikan melawan Spring Boot nyata.

### Yang harus dibuktikan pada MODUL TRIP di kedua mode

Daftar penerimaan modul §6 + §12, dipindahkan dari `docs/TRIP_PROMPT.md`. Berguna sebagai
pemeriksaan regresi bila modulnya disentuh lagi.

1. Buat trip → `PLANNED`. Buat trip kedua untuk sales yang sama → **ditolak**.
2. Muat van → stok gudang turun, stok van naik, trip **berubah sendiri** ke `IN_PROGRESS`,
   dan **2 baris kardus produk sama menghasilkan SATU movement agregat**.
3. Muat van melebihi stok gudang → **422 `STOCK_INSUFFICIENT`**, bukan 500.
4. Sales ajukan top-up → gudang melihatnya di kotak masuk **tanpa harus membuka tab**.
   Tolak tanpa alasan → **400**. Buat cargo yang menyebut `topupRequestId` → status
   permintaan bergerak **sendiri**.
5. Cargo → pickup: stok berpindah `CARGO_IN_TRANSIT` → van, shipment `PICKED_UP`.
   Tidak ada status `ARRIVED` di mana pun.
6. Titip sebagian lalu ambil sebagian → `pickedQty` naik, sisanya **tetap `OPEN`**, dan
   titip itu **masih terlihat setelah tripnya ditutup**.
7. Catat biaya → `summary.byCategory` benar, dan **`/owner/trips/[id]` menampilkan
   `totalExpense` yang hidup** meski KPI penjualan di sebelahnya masih Rp 0.
8. Tutup trip saat van belum kosong → **ditolak**. Kosongkan van lewat opname + movement,
   lalu tutup → `trip_closures` terbit ber-`TR-...`, trip `CLOSED`. Tutup lagi → **422
   `TRIP_NOT_ACTIVE`**.
9. Kartu ringkasan yang bernilai 0 **menjelaskan sebabnya**, tidak memajang Rp 0 telanjang.
10. Mobile: catat biaya **dalam keadaan pesawat**, lalu nyalakan jaringan → terkirim
    sendiri **tanpa duplikat**, dan titip terkirim SEBELUM ambil-titip.
11. Mobile: `GET /trips/current` sebagai sales membalas tripnya sendiri **tanpa `summary`**;
    `GET /trips` dan `GET /trips/{id}` sebagai sales → **403** (`trip:read` tetap tidak
    diberikan). Owner memanggil `/trips/current` → `data: null`.
12. Tidak ada scroll horizontal di 390px pada seluruh layar baru.
