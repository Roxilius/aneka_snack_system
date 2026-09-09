# Daftar Pekerjaan Pengembangan — Aneka Snack Minang

Catatan ini saya pakai untuk melacak progres pembangunan sistem, dari backend sampai aplikasi web dan mobile. Isinya saya susun per modul dan per fitur. Untuk tiap fitur backend, urutan pengerjaannya kira-kira sama: bikin entity, lalu repository, lalu service (kalau butuh data modul lain, lewat interface `-client`), lalu controller, terakhir tes (unit, slice controller, dan integration test ke Postgres) — **langkah terakhir itu dihentikan sejak 13 Agu 2026, lihat catatan di bawah**.

> **Perubahan cara kerja, 13 Agustus 2026 — pekerjaan BARU tanpa mock dan tanpa test.**
> Deadline sudah dekat, jadi kecepatan implementasi didahulukan. Sejak tanggal ini:
> urutan pengerjaan backend di atas **berhenti di controller** (tanpa unit test, tanpa slice
> `@WebMvcTest`, tanpa integration test Postgres); web tidak lagi menambah route mock di
> `src/app/api/**` maupun fixture `packages/mock`; mobile tidak menambah blok
> `if (env.useMock)`, seed, atau `*.mock.ts`. Layar & endpoint baru dicoba dengan **mengisi
> env dan menyalakan backend** (`API_BASE_URL` / `EXPO_PUBLIC_API_BASE_URL`).
> Yang TETAP: TDD `packages/calc` & `packages/contracts`, dan seluruh test yang sudah ada
> harus tetap hijau. Aturan lengkapnya di `CLAUDE.md` bagian "Fitur baru: langsung ke
> backend nyata, tanpa mock, tanpa test".

Tanda `[x]` berarti sudah selesai, `[ ]` belum, `[~]` baru sebagian.

Ringkasan status per 19 Juli 2026 (backend): seluruh entity/tabel untuk semua modul sudah dibuat dan lolos validasi skema. Modul platform, auth, master, dan stock sudah jadi lengkap. Modul trip, sales, notification, dan reporting baru sampai tahap entity — logika bisnisnya belum ada.

**Ringkasan status per 26 Agu 2026 (backend):** platform (termasuk perakit `GET /sync/pull`
dan penyimpanan berkas `POST /files/presign`), auth, master, stock, dan **trip** sudah lengkap.
`snack-reporting` lengkap untuk dashboard ketiga peran + forecast + performance + **ekspor
laporan** (5 Sep 2026); bulk import di luar cakupan. **`snack-sales` kini punya rantai lapangan yang utuh sampai UANG**: check-in
(§7.1–7.3), stock in slip (§8.1), balance stock (§9.1), dan pembayaran lapangan (§8.5, 24 Agu
2026) — di samping sisi BACA yang memang sudah lengkap dan dua jalur bayar kantor
(`POST /receipts/office`, `POST /receipts/{id}/void`) — dan sejak 24 Agu 2026 **kunjungannya
bisa DITUTUP dari lapangan** lewat `POST /checkout` (§10.A.1), yang sekaligus satu-satunya
penerbit FOC. Slip & balance ikut membawa foto bukti opsional pada tanggal yang sama.
**Penjualan WALK-IN selesai 26 Agu 2026** — tanpa endpoint baru: ia kunjungan
ber-`kind = WALK_IN` yang memakai rantai yang sama, dan `POST /walk-in-sales` (§10.1) DICABUT
dari kontrak bersama izin `walk_in_sale:create`. **TUKAR BARANG selesai 29 Agu 2026**
(`POST /swaps` + `GET /swaps`, §11.5, izin `swap:create`/`swap:read`) — dan dengan itu rantai
kunjungan lengkap ENAM langkah. **PEMBATALAN KUNJUNGAN selesai 1 Sep 2026**
(`POST /activities/{id}/cancel`, §7.4, UC-S-08) — dan dengan itu **T-2 LUNAS seluruhnya**:
sisi tulis `snack-sales` tak punya endpoint yang tertinggal lagi. T-13 (penyimpanan berkas)
lunas 21 Agu; **T-17 belum** — `CreateExpenseRequest`
masih tanpa `photoUrl`, jadi foto struk biaya tetap tak bisa disimpan.
`snack-notification` masih entity saja (T-14).

Ringkasan status per 25 Juli 2026 (frontend): **fondasi monorepo web + mobile selesai** (Fase 0–4 + pengerasan bagian B) dengan satu slice referensi per app. Aturan arsitektur, konvensi, dan checklist hapus-mock kini ada di `CLAUDE.md` (root) + `docs/FE-DOMAIN-LAYERING.md`, `docs/FE-MOCK-CHECKLIST.md`, `docs/BUILD-MOBILE.md`, dan `README.md` — sehingga `docs/FRONTEND_ARCHITECTURE_PROMPT.md` sudah terserap dan boleh dihapus. Fitur domain web/mobile menyusul mengikuti pola slice referensi (lihat dua section aplikasi di bawah).

Dokumen ini mengikuti PRD, PDD, DB_SCHEMA, API_CONTRACT, dan OWNER_FLOW yang sudah diperbarui.

## Dokumentasi
- [x] PRD (kebutuhan produk, cakupan MVP, daftar fitur)
- [x] PDD (desain proses, state machine, urutan interaksi)
- [x] DB_SCHEMA (rancangan tabel + kamus data)
- [x] API_CONTRACT (kontrak endpoint)
- [x] OWNER_FLOW (alur kerja owner)
- [x] USE_CASE_MODEL (spesifikasi use case ketiga role — owner, gudang, sales; sejak 2 Sep 2026 satu-satunya dokumen use case, `USE_CASES.md` dilebur ke sana dan dihapus)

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

Diselesaikan 12 Agustus 2026 bersama modul trip — **seluruh kontrak `-client` kini lengkap**:

- [x] `StockClient` di `stock-client` — `move`/`moveAll` (id lokasi, bukan entity),
  `getLocation`, `findOrCreateTitipLocation`, `findTransitLocation`, `totalQtyByLocation`.
  Pembungkus `StockMovementService`, **bukan jalur mutasi kedua**. Ditambah helper statis
  `PackingListAggregation` (murni, ber-test sendiri) yang memecah packing list jadi
  pergerakan per (produk, kondisi) — ditaruh di kontraknya, bukan disalin tiga kali di
  van-loading/cargo/titip.
  - Ikut pindah ke `-client`: enum `StockMovementType`, `StockMovementRef`,
    `StockLocationType`. Pemanggil harus bisa MENYEBUT jenis mutasi yang diterbitkannya, dan
    separuh nilai `StockMovementRef` justru menggambarkan dokumen milik modul lain. Preseden
    yang sama sudah dipakai `StockCondition`.
- [x] `UserClient` di `auth-client` (sudah sejak 10 Agu 2026)
- [x] `TripClient` di `trip-client` diperluas — `isInProgress`, `getTrip`, `getTrips` (batch)
- [x] `RouteClient` di `master-client` — interface TERSENDIRI (bukan menempel ke
  `OutletClient`): `getRoutes` (batch, membawa `outletCount`), `getRouteOutlets` (berurut),
  `countOutlets` (guard rute kosong).
- [x] `SalesTripClient` di `sales-client` — agregat penjualan/kas/piutang **per trip**, bahan
  `TripDetailResponse.Summary` dan rekonsiliasi setoran. Tidak ada di rencana awal; ternyata
  wajib, sebab `SalesDashboardClient` seluruhnya agregat se-perusahaan. Rumusnya dipasang
  lengkap meski hasilnya masih nol sampai T-2 mendarat.
- [x] `GET /stock/locations?type=&isActive=` (`stock:view`, daftar polos) — **lubang yang
  tidak tercatat di dokumen mana pun**: `POST /trips` mewajibkan `vanLocationId` sementara
  tidak satu pun endpoint pernah memajang daftar lokasi, jadi form "Buat trip" secara harfiah
  tidak bisa diselesaikan.
- [x] `NotificationEvent` di `snack-common` **1.3.0** — record generik tanpa pengetahuan
  domain (`type`/`title`/`body`/`link` + sasaran peran atau daftar user). Listener-nya belum
  ada, lihat TECH_DEBT T-14.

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

## Modul trip — trip, cargo, titip, biaya, penutupan (SELESAI 12 Agu 2026)

Client yang dipakai: `StockClient`, `ProductClient`, `RouteClient`, `UserClient`, `DocumentNumberClient`.

Selesai 12 Agustus 2026 (sisi backend penuh; layar web & mobile menyusul).

- [x] Entity semua tabel trip beserta enum-nya
- [x] Trip: buat (status terencana), daftar, detail beserta ringkasan — `POST/GET /trips`,
  `GET /trips/{id}`. **E1** satu sales satu trip BERJALAN (yang ditahan hanya `IN_PROGRESS`;
  menjadwalkan trip berikutnya tetap boleh), **E2** rute tanpa outlet ditolak. Nama rute &
  sales dilengkapi BATCH sekali per halaman, dijaga test.
- [x] Muat van (H-1): packing list per kardus/plastik → transfer stok gudang → van; trip jadi
  berjalan. Movement **diagregasi per (produk, kondisi)** — 2 kardus 100+78 jadi SATU
  perpindahan 178 pcs; helper-nya `PackingListAggregation` di `stock-client`, dipakai bersama
  oleh van loading, cargo, dan titip. Trip → `IN_PROGRESS` sebagai AKIBAT, tidak ada aksi
  "Mulai trip". Hanya barang `GOOD` yang boleh naik van.
- [x] Kirim cargo: packing list + berat total, gudang → lokasi `CARGO_IN_TRANSIT`
- [x] Ambil cargo di loket: `IN_TRANSIT` → `PICKED_UP` langsung, **tanpa status `ARRIVED`**
- [x] **Selisih kirim-vs-terima cargo tersimpan (21 Agu 2026)** — tabel BARU
  `trip.cargo_pickup_items` (V009 diedit langsung) + `GET /cargo/shipments/{id}`.
  Sebelumnya `pickup()` memakai `receivedItems` untuk menggerakkan stok lalu MEMBUANGNYA:
  jumlah yang benar-benar diterima sales tidak tersimpan di mana pun, jadi selisih yang
  sumbernya human error gudang tak pernah bisa dilaporkan. Empat hal yang menyertainya:
  - **Selisihnya diposting sebagai PENYESUAIAN, bukan transfer yang dibesarkan.** Lokasi
    transit cargo hanya SATU untuk seluruh sistem dan saldonya menumpuk lintas-kiriman
    tanpa sekat, jadi memindahkan lebih banyak daripada yang dikirim memakan jatah kiriman
    lain yang masih di jalan — dan bila tak ada kiriman lain, gerakannya gagal
    `STOCK_INSUFFICIENT` sehingga sales tidak bisa mencatat apa yang benar-benar
    diterimanya. Per (produk, kondisi): `TRANSFER` transit→van sebesar
    `min(dikirim, diterima)`, lalu `ADJUSTMENT` ber-`refType` `CARGO_PICKUP` untuk
    selisihnya — kelebihan MASUK ke van, kekurangan KELUAR dari transit.
  - **`variance` kolom GENERATED** (`qty - shipped_qty`), bukan diisi service: dua sumber
    untuk satu angka pasti menyimpang, dan yang menyimpang diam-diam adalah angka selisih.
  - **`qty >= 0`, bukan `> 0`** seperti `cargo_shipment_items` — baris yang dikirim tetapi
    tidak diterima sama sekali harus tetap punya baris, kalau tidak "0 dari 60" hilang.
  - **Catatan sales dipisah dari catatan gudang**: DTO menamainya `pickupNotes`, bukan
    `notes` kedua. Dua kalimat bebas bertumpuk tanpa label membuat catatan sales terbaca
    sebagai jawaban gudang.
- [x] **`cargo:read` dicabut dari SALES_STAFF, diganti `cargo:read_own` (21 Agu 2026)** —
  V003 diedit langsung. `GET /cargo/shipments` tidak menyaring per-pemilik (`tripId` cuma
  query param opsional), jadi satu akun sales yang memanggilnya tanpa `tripId` menerima
  kiriman SEMUA sales; sejak responsnya ikut membawa `pickupNotes` + selisih terima, yang
  bocor bukan lagi sekadar nomor resi. Ditutup dengan BENTUK: pemegang izin ini dipaksa
  tersaring ke trip miliknya, `salesUserId` dari TOKEN dan tak pernah dari parameter.
  `GET /cargo/shipments/{id}` membalas **404** — bukan 403 — untuk kiriman di luar lingkup
  pemanggil: membedakan "tidak ada" dari "ada tapi bukan milikmu" menjawab keberadaannya
  kepada orang yang tak berhak mengetahuinya. Action-nya `read_own` karena seed V003
  menyapu `p.action IN (…, 'read')` ke gudang & sales sekaligus.
- [x] Permintaan top-up: sales mengajukan (idempotent, memancarkan `NotificationEvent`
  `TOPUP_PENDING`), gudang menolak dengan alasan WAJIB. **Tidak ada endpoint "Penuhi"** —
  pemenuhan ADALAH `POST /cargo/shipments` ber-`topupRequestId`, dan statusnya bergerak
  sendiri ke `FULFILLED`/`PARTIALLY_FULFILLED`. Dibandingkan per PRODUK, bukan per total pcs.
- [x] Titip barang: parkir stok di tempat arbitrer, ambil sebagian, **bertahan lintas-trip**
  (`?status=OPEN` tanpa `tripId` tetap memuat titip milik trip yang sudah ditutup). Lokasi
  `CARGO_TITIP` dibuat-atau-ditemukan server dari `titipPlace`, dibandingkan tanpa peduli
  besar-kecil huruf supaya menitip dua kali di tempat sama tidak membelah saldonya.
- [x] Biaya trip: catat pengeluaran + rekap per kategori **dihitung di database** (`group by`).
  JSON saja — foto struk menunggu TECH_DEBT T-17 (`CreateExpenseRequest` belum punya
  `photoUrl`; jalur berkasnya sendiri sudah ada sejak `POST /files/presign`).
- [x] Tutup trip: owner memverifikasi setoran lalu menutup. Guard van harus nol menghitung
  **SEMUA kondisi** (GOOD+OBBF+SPOILED), bukan hanya yang layak jual — van bersisa barang
  rusak tidak boleh lolos. Titip terbuka & piutang BUKAN penghalang.
- [x] `TripClient` diperluas: `isInProgress`, `getTrip`, `getTrips` (batch) — dipakai modul
  sales kelak; TIDAK membuat jalur baca kedua.
- [x] Pantau trip real-time (posisi terakhir, aktivitas, dokumen baru) — **2 Sep 2026**,
  melunasi TECH_DEBT T-12. Dikerjakan di **`snack-reporting`, bukan di sini**:
  `GET /api/monitoring/trips/{id}` (§14.7) merakit kunjungan (`snack-sales`), koordinat
  outlet (`snack-master`), sisa van (`snack-stock`), dan biaya (modul ini) lewat interface
  `*-client`. Yang ditambahkan DARI SISI TRIP hanya `TripClientResponse.actualEndAt` —
  monitor perlu membedakan trip yang sudah ditutup dari yang masih berjalan.

Tiga hal yang ditemukan meleset dari dokumen saat digarap, dan sudah diperbaiki:

- **6 DTO ternyata belum ada** (`CreateTopupRequest`, `TopupRequestResponse`,
  `RejectTopupRequest`, `CreateTitipRequest`, `StockTitipResponse`, `TitipPickupResponse`)
  dan **4 lainnya bertentangan dengan API_CONTRACT §6**: `CloseTripRequest` masih membawa
  `opnameItems[]` (§6.1 sudah membuangnya — opname van langkah gudang terpisah),
  `CargoPickupRequest/Response` masih membawa titip + menyebut `ARRIVED`, bentuk
  `TitipPickupRequest` beda dari §6.4, dan field packing (`packageLabel`/`packageType`/
  `weightKg`) ada di entity tapi tidak di DTO request. Semuanya diselaraskan ke API_CONTRACT.
- **`created_tz` belum ada di 4 tabel dokumen** (`trip_van_loadings`, `cargo_pickups`,
  `stock_titips`, `topup_requests`) padahal keempatnya menerbitkan movement yang harus
  mewarisi zona induknya. V009 diedit (bukan ALTER bertumpuk) lalu database di-reset.
- **Lokasi `CARGO_IN_TRANSIT` belum ada di seed** — tanpanya `POST /cargo/shipments`
  menolak setiap kiriman. Ditambahkan ke V008. Lokasi `CARGO_TITIP` sengaja TIDAK di-seed:
  tempat titip arbitrer dan lahir bersama dokumennya.

## Modul sales — kunjungan, penjualan, pembayaran, FOC, swap (rantai ENAM langkah selesai: check-in → balance → slip → swap → bayar → checkout; walk-in ikut memakainya)

Client yang dipakai: `StockClient`, `ProductClient`, `OutletClient`, `PriceClient`, `TripClient`, `UserClient`, `DocumentNumberClient`.

- [x] Entity semua tabel sales beserta enum-nya
- [x] Kunjungan (activity): check-in dengan GPS dan foto **selesai 22 Agu 2026** (§7.1–7.3);
  **pembatalan menyeluruh selesai 1 Sep 2026** (§7.4) — `ActivityCancelService` membalik slip,
  tagihan, kuitansi, FOC, swap, dan baris balance dalam satu transaksi; gerakan pembaliknya
  ber-`refType = ACTIVITY_CANCEL`, dan yang menabrak saldo yang sudah ditarik gerakan lain
  ditolak `ACTIVITY_CANCEL_STOCK_MOVED` alih-alih dipaksa lewat `ADJUSTMENT`
- [x] **Stock In Slip (22 Agu 2026)**: penjualan langsung (invoice) atau konsinyasi; stok
  keluar van ke lokasi `OUTLET` (D2/J11), harga dihitung ulang server (D4), satu slip terbuka
  per outlet (J10)
- [x] Invoice: dokumen tagihan, daftar yang belum lunas — terbit di DUA tempat (slip direct
  sale & balance stock); pembatalan hanya lewat pembatalan kunjungan
- [x] **Balance stock (23 Agu 2026)**: hitung retur, tentukan yang laku, terbitkan invoice;
  bisa terjadi di trip berikutnya
- [x] **Pembayaran (24 Agu 2026)**: `POST /receipts` (§8.5) — DUA pintu lewat satu endpoint,
  di dalam kunjungan (`activityId` terisi) dan di luarnya (`activityId` null, J12); multi-invoice
  FIFO tertua lebih dulu, boleh dicicil, transfer wajib ber-`transferRef` + foto bukti hasil
  presign. Sisi BACA selesai 14 Agu 2026 (`GET /receipts`, §8.6)
- [x] **Walk-in (26 Agu 2026) — TANPA endpoint baru.** `POST /walk-in-sales` (§10.1) DICABUT;
  penjualan di depan van adalah KUNJUNGAN ber-`kind = WALK_IN` yang memakai rantai yang sama
  (`/activities` → `/quotations` → `/receipts` → `/checkout`). Yang membedakannya cuma dua:
  tidak ada balance stock (slipnya lahir `is_returned = true`, barangnya `OUT` dari ledger),
  dan **wajib dibayar lunas** — ditegakkan di `/receipts` (400 `WALK_IN_PAYMENT_MISMATCH`)
  DAN di `/checkout` (422 `WALK_IN_NOT_SETTLED`). Harga dari price code ber-`code` `Walk-In`
  (fallback `base_price` + log WARN bila owner mencabutnya); id-nya ikut `/sync/pull` sebagai
  `walkInPriceCodeId`. Konsinyasi walk-in ditolak 422 `WALK_IN_REQUIRES_INVOICE`. Izin
  `walk_in_sale:create` **dihapus** dari V003 — tak ada lagi endpoint yang menjaganya
- [x] **Checkout + FOC (24 Agu 2026)**: `POST /checkout` (§10.A.1) — satu-satunya penutup
  kunjungan sejak §7.3 dicabut, dan satu-satunya penerbit FOC. Foto wajib begitu ada barang
  (400 `FOC_PHOTO_REQUIRED`), foto TANPA barang ditolak, checkout ulang ditolak 400
  `ACTIVITY_ALREADY_COMPLETED`. **Harga FOC ditetapkan server dari `products.base_price`** —
  klien tidak mengirimnya sama sekali. Stok keluar van (`OUT`, `ref_type = FOC`).
  **Field `context` DICABUT 26 Agu 2026** bersama `walkInTripId`/`walkInReceiptId`: walk-in
  kini kunjungan biasa, jadi `activityId` cukup — dan response menyebut `activityKind`, yaitu
  apa yang benar-benar tercatat alih-alih apa yang dikatakan pemanggil.
  Sisi BACA sudah dibuka 14 Agu 2026 (`GET /foc-transactions`, §10.A.2)
- [x] **Foto bukti slip & balance (24 Agu 2026)**: `photoUrls` OPSIONAL di `POST /quotations`
  dan `POST /balance-stock`, tersimpan di `quotation_photos` / `balance_stock_photos`, jenis
  berkas `QUOTATION` / `BALANCE` (§17). Ikut muatan `/sync/pull`
- [x] Swap (tukar barang) atas barang yang sudah tertagih — dua sumbernya retur penjualan langsung & kelebihan retur konsinyasi; foto WAJIB, tidak menyentuh uang, menunjuk SLIP bukan invoice (29 Agu 2026)
- [ ] Piutang beserta aging (saldo kredit outlet **dicabut** 14 Agu 2026 — lihat di bawah)
- [x] ~~Refund & saldo kredit outlet~~ — **DIHAPUS SELURUHNYA (14 Agu 2026).** Dua langkah,
  dan langkah keduanya yang penting. **12 Agu 2026:** refund dikeluarkan dari cakupan — retur
  penjualan langsung diselesaikan lewat **swap** (tukar barang), yang tak menyentuh uang.
  Entity & tabelnya waktu itu DIBIARKAN sebagai kerangka. **14 Agu 2026:** kerangkanya
  dibongkar juga, dan alasannya bukan kerapian melainkan **angka yang salah** —
  `customer_credit_balances` cuma bisa ditulis approve refund ber-metode `CREDIT`, jadi tanpa
  refund ia selamanya nol, tetapi `ReceivableRepository` tetap **mengurangkannya dari
  piutang**. Sebaris data yang mustahil ada tetap sanggup memperkecil piutang di layar.

  Yang ikut dihapus: 11 kelas BE (`Refund*`, `CustomerCreditBalance`, request/response-nya),
  4 tabel di V011 §3.9, izin `refund:create`/`refund:approve` (V003), kolom
  `creditBalance`/`netReceivable` pada `ReceivableResponse` & `receivableSchema`,
  `NotificationType.REFUND_PENDING`, `ErrorCode.REFUND_NOT_PENDING`, prefix dokumen `RF`,
  entity outbox `REFUND`, tabel cache SQLite `customer_credit_balances`, layar
  `/owner/refunds` + entri menunya, serta parameter `totalCashRefund` di
  `packages/calc/src/trip-deposit.ts` — pengurang yang selamanya 0 tetap terbaca sebagai
  pengurang yang suatu saat akan terisi. Rumus setoran kini `Σ tunai − Σ expense`.

## Modul notification — notifikasi dalam aplikasi (baru sampai entity)

Cara kerjanya berbasis event: modul lain memancarkan `NotificationEvent`, modul ini mendengarkan dan menyimpannya. Tidak perlu client khusus.

- [x] Entity `notifications`
- [ ] `NotificationEvent` di `snack-common` beserta helper untuk memancarkannya, dipakai saat outlet menunggu persetujuan, stok menipis, permintaan top-up, piutang jatuh tempo, atau error sinkronisasi
- [ ] Listener di modul notification yang menyimpan notifikasi
- [ ] `GET /notifications` (polling), tandai sudah dibaca, retensi 30 hari

## Modul reporting — dashboard, laporan, pengaturan (dashboard ketiga peran + forecast + performance jadi)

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
- [x] **Dashboard sales (15 Agu 2026)** — `GET /dashboard/sales?period=today|trip|month`
  (baku `today`, beda dari owner yang `month`). Melunasi TECH_DEBT T-11. Identitas sales dari
  **token** (`Authentication.getName()`, pola `TripController`), tidak pernah dari query param.
  Seluruh angka berlingkup trip berjalan; `myOutstandingReceivables` sengaja TIDAK ikut periode
  karena ia SALDO. Kunjungan dicacah `COUNT(DISTINCT outlet_id)` atas activity `NORMAL` +
  `COMPLETED`, dan sisa outlet = **selisih himpunan** rute vs yang sudah dikunjungi — bukan
  pengurangan dua angka. Periode WIB lewat `DashboardPeriodRange` yang sama dengan §14.1.
- [x] **Ekspor laporan Excel + PDF** (5 Sep 2026, UC-O-26 §19) — tujuh jenis: penjualan,
  umur piutang, stok, aktivitas operasional, FOC, performa sales, penutupan trip.
  `POST /report-exports` membalas **JOB**, bukan berkas; perakitannya dikerjakan
  `ReportExportPollerJob` (`@Scheduled` poller, **bukan `@Async`** — job yang sedang
  dirakit saat restart akan menggantung `RUNNING` selamanya pada model itu).
  - **Berkas disimpan BYTEA di `reporting.report_exports`, bukan MinIO** — bucket berkas
    bukti public-read dengan URL permanen tidak boleh memegang laporan keuangan.
    Konsekuensinya `snack-common` tak tersentuh: backend tak perlu bisa menulis objek S3.
  - **Builder (data) dipisah dari writer (byte)** di `service/export/` — itulah yang
    membuat 7 laporan × 2 format bukan 14 kelas. `ReportBuilderRegistry` MENOLAK BOOT bila
    ada jenis/format tanpa perakitnya.
  - **Tiga `*ExportClient` BARU** (`snack-sales`, `snack-stock`, `snack-trip`), berdiri
    terpisah dari `*DashboardClient`/`*PerformanceClient` yang Javadoc-nya melarang method
    per-baris. Menumpangkannya ke sana akan menghapus larangan itu untuk seluruh
    pemakainya — lihat catatan di kepala tiap interface baru.
  - **Umur piutang berlingkup POSISI** (boleh tanggal lampau) — `searchAgingAsOf`
    merekonstruksi sisanya dari `receipt_invoice_allocations`, BUKAN dari
    `invoices.paid_amount` yang selalu berisi keadaan hari ini. Query-nya berdiri
    TERPISAH dari `searchAging` yang melayani `/owner/receivables`; batas ember & aturan
    status diulang di sana dan **wajib dijaga tetap sama**. Pembatalan invoice ikut
    berlingkup waktu lewat `invoices.voided_at` — kolom baru (5 Sep 2026, bersama
    `quotations.voided_at`) yang CHECK constraint-nya membuat `VOID` tanpa jejak waktu
    mustahil.
  - Batas: 50.000 baris & 366 hari; retensi berkas 7 hari, riwayat 90 hari.
- [x] Pengaturan sistem — `GET /system-settings`, `PUT /system-settings/{key}`, bulk
  `PUT /system-settings` (3 Sep 2026, UC-O-25). Validasi per `value_type` di
  `SettingValidator` (rentang INTEGER **hardcode**, bukan kolom DB: rentang adalah aturan
  program, dan kolomnya menuntut menyunting V014 yang sudah ter-apply). Bulk
  **all-or-nothing** dengan satu pesan gabungan. Cache in-memory ber-TTL 60 detik,
  di-invalidasi **setelah commit**.
- [x] Audit log — `GET /audit-logs` + `GET /audit-logs/{id}` (8 Sep 2026, UC-O-24,
  API_CONTRACT §20). Lima penulis BARU dipasang bersamaan (outlet, golongan harga,
  `products.base_price`, pengguna, kuitansi) lewat `AuditLogEvent` di `snack-common` —
  `AuditLogRecorder` terkunci di `snack-reporting` oleh ArchUnit. Listener
  `AFTER_COMMIT`, jadi jaminannya lebih lemah daripada jalur `system_settings` yang
  sinkron; sengaja, supaya jejak audit tak pernah membatalkan perubahan yang sah.
  Retensi dipicu `AuditLogCleanupJob` (`fn_cleanup_audit_logs()`, V016).
- [x] Forecasting (moving average) — `GET /forecast/products` (8 Agu 2026). Dihitung dari
  `ProductClient` + `StockForecastClient`, **tanpa view lintas modul**, supaya tetap benar
  bila modul dipindah ke schema/service tersendiri.
  ⚠️ **Menunggu modul sales untuk jadi akurat:** tanpa baris invoice, "terjual" diukur dari
  stok yang keluar ke outlet, sehingga konsinyasi yang belum laku ikut terhitung dan retur
  belum mengurangi — angkanya condong lebih besar dari permintaan sebenarnya. Saat modul
  sales jadi, pindahkan sumbernya ke `invoice_items`. Sejak 12 Agu 2026 batas ini
  **disebutkan di layar** `/owner/forecast`, tidak lagi hanya di dokumen: owner yang
  memproduksi berdasarkan angka ini berhak tahu bahwa angkanya cenderung ketinggian.
- [~] ~~Impor massal CSV~~ — **DIKELUARKAN dari cakupan** (keputusan 8 Agu 2026). Entity
  `BulkImport` dibiarkan, tetapi tidak ada controller/service dan tidak ada layar di FE.

## Sinkronisasi offline (backend)
- [x] Idempotency (sudah ada di platform); mobile mengirim ulang pakai endpoint biasa dengan kunci idempotency
- [x] `GET /sync/pull` — **SELESAI 15 Agu 2026** (§15.1, UC-S-02, melunasi TECH_DEBT T-3). Perakit
  lintas modul di `snack-platform` (`SyncController` + `SyncServiceImpl`), seluruh datanya lewat
  interface `-client`. Isi paketnya: produk aktif, `outletsAssigned` (**rute trip aktif ∪ outlet
  yang masih ditagih**), `priceCodeItems`, `activeTrip`, invoice beredar beserta baris & nama
  outletnya, dan rekap piutang. **Tiga hal yang berbeda dari rencana baris ini:** (a) *kredit*
  DICABUT 14 Agu 2026 — `customerCreditBalances` tidak ada dan tidak boleh dihidupkan lagi;
  (b) *harga* dikirim sebagai isi price code, bukan diratakan per (outlet, produk) — bentuk rata
  berukuran ribuan baris tiap sinkron; (c) *konsinyasi terbuka & stok van* **tidak ikut** — modul
  Trip di mobile membacanya per-endpoint (§15.1), dan pull tidak menggantikannya. `?since=`
  diterima tetapi **tidak menyaring**: potret selalu penuh, alasannya di §15.1.
- [ ] Dokumentasikan urutan sinkronisasi antar dokumen

## Fondasi Frontend — monorepo (selesai 25 Juli 2026)

Dibangun dari referensi pola KasirMu, diadaptasi ke Aneka (single-DB → tanpa tenant; grup role owner+warehouse; header `X-Idempotency-Key`; sync **agregat** `/sync/pull`; cookie `asnack_sid`). Prinsip saat fondasi dibangun: **mock-first & env-switchable** ("BE ready = cukup isi env"); **UI/UX sengaja netral** (digarap fase berikutnya). Detail aturan: `CLAUDE.md` + `docs/FE-*.md`.

> Prinsip mock-first itu **berlaku untuk yang sudah dibangun, bukan untuk yang berikutnya**
> (13 Agu 2026). Mock yang ada tetap hidup dan `server-client` tetap env-switchable; yang
> berhenti adalah menambah klaster mock baru.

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
  jadi staf gudang tidak melihat pekerjaan yang bukan miliknya. **Seluruh kalimat tentang
  banner & dialog Setujui di baris ini DICABUT 2 Sep 2026** — lihat butir di bawahnya.
  - Halaman detail `/owner/outlets/[id]` SENGAJA belum dibuat: isinya (harga khusus
    outlet, riwayat kunjungan, piutang) milik modul yang belum digarap, jadi sekarang ia
    hanya akan jadi "panel yang sama tapi lebih besar".
  - **Setujui & Tolak DICABUT 2 Sep 2026** — bersama seluruh alur persetujuan outlet
    (UC-O-06 & UC-O-07). Banner antrean, tab "Menunggu", dan dialog Setujui dibongkar;
    `POST /outlets/{id}/reject` tidak pernah dibuat dan tidak akan dibuat. Outlet buatan
    sales lahir `ACTIVE` — koordinasinya sudah terjadi lewat telepon sebelum formnya
    dibuka.
- [x] **Provinsi jadi master data** (9 Agu 2026) — `master.provinces` (38 baris, kode
  BPS) + `outlets.province_id` FK menggantikan teks bebas; `GET /outlets` menerima
  `?provinceId=` (bukan `?province=`). Alasannya: filter provinsi membandingkan PERSIS,
  sehingga teks bebas dari lapangan membuat filter itu mustahil ditepati.
  Ikut berubah: `OutletRequest/Response`, `packages/types` + `contracts`, skema SQLite
  mobile (`province_id` + `province_name` didenormalisasi), `SyncPullResponse.OutletItem`.
- [x] ~~Tolak outlet — `POST /outlets/{id}/reject`~~ **DICABUT 2 Sep 2026.** Persetujuan
  outlet dihapus seluruhnya; yang dibongkar justru `POST /outlets/{id}/approve` dan
  `GET /outlets/pending-approval`. `POST /outlets` sebagai gantinya menerima `id` dari
  klien (pola J8) dan `tripId` opsional yang menyisipkan outlet ke rute trip berjalan.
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
  - Izin: keluarga `price_code:*` SENDIRI, bukan `product:*` — pemicunya, WAREHOUSE_STAFF
    dulu memegang `product:create/update` sehingga menumpang keluarga produk berarti gudang
    bisa menaikkan harga jual. Izin itu **dicabut 13 Agu 2026**, tetapi pemisahannya tetap:
    penetapan harga berbeda jenis dari pengelolaan katalog. V003 mengecualikannya dari
    grant warehouse & sales.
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
- [x] **Trip** (12 Agu 2026) — `/owner/trips` + `/owner/trips/[id]`: daftar ber-tab status &
  filter sales (keduanya di URL), panel geser Buat trip, dialog konsekuensi Tutup trip, dan
  halaman detail ber-agregat. Yang khas dan layak ditiru:
  - **Dialog Tutup menyebut SELISIH sebelum dikirim** (`depositVariance` dari
    `@anekasnack/calc`, bukan hitungan sendiri). Owner yang baru mengetahui selisihnya
    setelah trip terkunci tidak bisa lagi memeriksa uangnya. Ringkasannya dimuat SAAT
    dialog dibuka — daftar hanya membawa `TripResponse` yang tak punya `summary`, dan
    memuatnya per baris berarti N+1 permintaan demi dialog yang jarang dibuka.
  - **Kartu KPI menjelaskan sebab Rp 0.** Empat angka penjualan nol karena T-2, bukan
    karena tripnya tidak menjual apa pun — dan keterangannya hilang SENDIRI begitu salah
    satu angka terisi (`salesNotRecordedYet` memeriksa keempatnya, bukan hanya `totalSales`).
  - **Tidak ada tombol "Mulai trip" maupun "Ubah trip"**: status naik ke `IN_PROGRESS`
    sebagai AKIBAT muat van, dan `PUT /trips/{id}` memang tidak ada di §6.1.
  - Tiga kartu detail (biaya, titipan, cargo) dalam **Suspense terpisah**; yang gagal muat
    tetap dirender ber-"—", yang tak boleh dilihat dihilangkan sama sekali.
- [x] **Trip live-monitor (2 Sep 2026)** — UC-O-18b, `/owner/trips/[id]/live-monitor`
  terhadap **`GET /api/monitoring/trips/{id}`** (§14.7) yang dibuat bersamanya. Melunasi
  TECH_DEBT T-12; penanda 🔶 dicabut — endpointnya nyata, **tanpa mock** (aturan 13 Agu 2026),
  jadi layar ini hanya hidup bila `API_BASE_URL` terisi. Path-nya **bukan**
  `/trips/{id}/live-monitor` yang dijanjikan spek lama; alasannya di §14.7. Empat hal yang
  perlu diingat kontributor berikutnya:
  - **Layar PERTAMA di repo yang menyegar dirinya sendiri.** `shared/ui/auto-refresh.tsx` +
    `shared/lib/auto-refresh.ts` (konstanta & hitungan umur, MURNI tanpa `"use client"`) —
    sebelum ini tak ada satu pun `setInterval`/SWR/TanStack Query di `apps/web`. Ditulis di
    `shared/` sejak awal supaya layar berikutnya memakainya apa adanya, bukan menyalin
    `setInterval`-nya.
  - **Umur data dihitung terhadap `serverTime` SERVER**, bukan jam browser; jam klien yang
    meleset melaporkan "sales baru saja check-in" pada trip yang diam sejak pagi.
  - **Penyegaran berhenti** saat tab tersembunyi dan saat trip `CLOSED` — yang kedua
    MENYEBUTKAN sebabnya, sebab layar diam yang tetap menjanjikan pembaruan membuat pengamat
    menunggu angka bergerak sampai ia menyimpulkan layarnya rusak.
  - **BUKAN entri menu** — terdaftar di `UNLISTED_ROUTE_PERMISSIONS` (`trip:read`): pemantauan
    selalu tentang SATU trip, jadi ia tak punya arti sebagai butir menu yang bisa dibuka tanpa
    memilih trip lebih dulu. Nilai uang digating `invoice:read` lagi, terpisah, di dalam
    halaman. Peta: `react-leaflet` + OpenStreetMap (TECH_DEBT T-20, T-21).
- [x] **Piutang & umur utang (14 Agu 2026)** — UC-O-20, `/owner/receivables` + detail
  `[outletId]`, terhadap **`GET /receivables/aging`** (§13.1a) yang dibuat bersamanya.
  Melunasi bagian `/receivables` dari TECH_DEBT T-4. Yang perlu diingat kontributor
  berikutnya: endpoint daftarnya **terpisah** dari `GET /receivables` lama (§13.1) —
  daftar ini membuang outlet yang lunas (daftar pekerjaan), sedangkan kartu piutang di
  `/owner/outlets/[id]` justru butuh baris nol itu. Sebaran umur (FR-AR-04) dihitung
  sejak `issued_at`, bukan sejak jatuh tempo, dan Σ empat bucket = nilai beredar.
  Halaman detailnya memakai `GET /invoices?outletId=&status=` — filter `?status=` yang
  ditambahkan di sesi yang sama — bukan §13.2, yang sengaja tidak dibuat.
- [x] **Laporan FOC (14 Agu 2026)** — `/owner/reports`, bagian FOC, terhadap
  `GET /foc-transactions` (§10.A.2). Periode berbaku 30 hari di URL, rekap dari
  `summary` server (BUKAN dijumlahkan dari `content` — satu halaman bukan periode).
  Halamannya di-gate `report:export` sementara datanya `activity:read`, jadi bagian FOC
  digating SENDIRI di dalam halaman dan dihilangkan bila tak berhak.
- [x] **Performance per Sales (15 Agu 2026)** — UC-O-23, `/owner/performance` + rincian
  `[userId]`, terhadap **`GET /performance/sales`** & **`GET /performance/sales/{userId}`**
  (§14.5–§14.6) yang dibuat bersamanya, plus `topSales` yang ditambahkan ke §14.1
  (FR-PERF-04). Yang perlu diingat kontributor berikutnya:
  - **Satu definisi "sales" untuk seluruh kolom: `trip.trips.sales_user_id`.** `invoices`
    punya `created_by_user_id` dan `foc_transactions` punya `given_by_user_id`, tapi
    `trip_expenses` tidak punya pilihan lain — memakai keduanya berarti dua arti "sales"
    pada satu layar penilaian.
  - **Angka DISTINCT tidak boleh dilipat dari hasil per-trip.** `SalesPerformanceClient`
    menerima peta grup→`tripIds` dan menghitung `COUNT(DISTINCT outlet_id)` per grup;
    outlet yang disinggahi dua trip akan tercacah dua kali kalau tidak.
  - **`outstandingReceivable` adalah SALDO**, tidak berubah saat periode diganti — dan
    kepala kolomnya mengatakan itu, sebab kolom yang diam saat periode berganti terbaca
    sebagai kolom rusak.
  - **Amplop `{content, summary}` TANPA metadata paginasi** — satu-satunya di repo.
    Peringkat yang terpotong halaman bukan peringkat; urutan tetap dari server
    (`?sortBy=&order=`) supaya lima batang grafik dan lima baris teratas tabel tidak
    bisa berselisih.
  - Preset periodenya `today|week|month` + rentang sendiri — **berbeda** dari preset
    dashboard (`today|month|year`), dan itu disengaja.
- [x] **Ekspor laporan** (5 Sep 2026, UC-O-26) — `/owner/reports`: form pemilih jenis +
  format + periode + saringan, dan daftar riwayat job yang **menyegar dirinya sendiri**
  (`AutoRefresh`, 10 detik) sampai seluruh job selesai. `PendingReportsNote` DIHAPUS —
  kalimatnya tidak lagi benar.
  - **Route Handler proxy** `app/(owner)/owner/reports/exports/[id]/download/route.ts` —
    satu-satunya jalur BINER di `apps/web`. Meneruskan body sebagai STREAM dan meneruskan
    `Content-Disposition` dari backend apa adanya; kegagalannya jadi redirect ber-pesan,
    sebab `<a download>` yang menerima envelope JSON akan menyimpan `.xlsx` yang rusak.
  - Saringan pembuatan ekspor SENGAJA tidak di URL (beda dari filter FOC di atasnya): ia
    isian FORM, dan draf form di URL membuat tiap ketikan menulis riwayat browser.
- [x] **Forecast produk** (12 Agu 2026) — `/owner/forecast`: pemilih periode 30/60/90 dan
  saringan urgency (Semua · Mendesak · Segera · Aman · Tanpa saran), keduanya di URL.
  BACA-SAJA — tidak ada panel, dialog, maupun Server Action, dan karena itu tidak ada satu
  pun komponen `"use client"` di fiturnya.
  - **Sentinel diterjemahkan, bukan dipajang.** `estimatedDaysCover: 999` berarti "belum
    ada penjualan", bukan "aman 2,7 tahun" — dan dengan seed apa adanya SELURUH produk
    berada di keadaan itu, jadi ia keadaan baku, bukan kasus pinggiran. Dikunci
    `selectors.test.ts`.
  - **Urutan tampil dibalik dari urutan backend**: `HIGH → MEDIUM → LOW → tanpa saran`,
    lalu cover menaik, lalu nama (pemutus terakhir supaya susunannya stabil saat semua
    baris bernilai 999). BE mengurut cover menaik, dan dengan sentinel itu justru
    melempar produk yang paling perlu diproduksi ke dasar daftar.
  - **Kontrak diperketat**: `movingAverage30` & `estimatedDaysCover` jadi `.int()` di
    `packages/contracts`. Test "angka pecahan diterima apa adanya" DIBALIK — alasan
    lamanya ("memaksakan integer akan membulatkan 0,3 hari jadi 0") gugur karena
    `ForecastServiceImpl` sudah membulatkan di sumbernya, sehingga kontrak longgar hanya
    menyembunyikan fixture mock berdesimal.
  - **Mock disamakan perilakunya**: route `?period=` dulu DIABAIKAN, dan
    `mockProductForecasts` menyimpan hasil yang sudah dihitung. Fixture kini berupa arus
    keluar ber-offset relatif (`mockProductOutflows`) dan mock-store menurunkan forecast
    dengan rumus `ForecastServiceImpl` — tanpa itu pemilih periode tampak mati di mode
    mock lalu hidup sendiri begitu env diisi.
  - Layar menyebutkan batas ketelitiannya sendiri (titipan yang belum laku ikut terhitung,
    jadi saran produksinya condong berlebih) — lihat peringatan di bawah.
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
  - Matriks izin per peran sengaja DI LUAR cakupan → layar tersendiri, lihat baris di bawah.
- [x] **Matriks izin per peran** (9 Sep 2026, UC-O-14) — `/owner/roles` + `/owner/roles/{id}`,
  melunasi TECH_DEBT T-8. Layar DRAF seperti `owner/pricing/[id]`: SELURUH katalog izin
  ditampilkan sebagai centang per grup `resource`, perubahan tertahan, lalu dikirim sekali
  lewat `PUT /roles/{id}/permissions` yang mengganti seluruh kumpulan.
  - **Katalog izin datang dari `GET /permissions`, bukan `ALL_PERMISSIONS`** di
    `packages/constants`: paket itu cermin seed yang boleh memuat izin yang endpoint-nya
    sudah dicabut, dan merendernya berarti menawarkan kemampuan yang tak ada — kendali
    yang berbohong, lalu ditolak 404 saat disimpan.
  - **Pagar penguncian-diri ditegakkan DUA kali** (UC-O-14 E2, sebelumnya tak dijaga sama
    sekali): server menolak 422 `ROLE_LOCKOUT_FORBIDDEN` bila `user:manage` dicabut dari
    peran TERAKHIR yang memilikinya — pagarnya pada pemegang terakhir, BUKAN pada nama
    `OWNER`, sebab izin itu bisa didelegasikan lewat data. Layar mengunci centangnya bila
    peran itu peran pengguna yang sedang login, dan memperingatkan untuk peran lain.
  - **Tak ada tombol Tambah/Hapus peran** — `POST /roles` & `DELETE /roles/{id}` memang tak
    ada di kontrak; peran lahir dari seed (FR-RBAC-01).
  - Perubahannya kini berjejak `audit_logs` (`entity_type` = `role_permissions`) — sebelum
    ini satu-satunya perubahan RBAC yang tak tercatat, padahal `users` sudah sejak UC-O-24.
  - **Tanpa mock `PUT`** (aturan 13 Agu 2026): kedua GET mock lama tetap melayani daftar &
    detail, tetapi Simpan hanya jalan bila `API_BASE_URL` terisi dan backend menyala.
- [ ] Bulk import (template/upload/confirm) — `/bulk-imports/*` (🔶)
- [x] Audit log — `/owner/audit-logs` (8 Sep 2026, UC-O-24)
- [x] **Pengaturan sistem (+logo)** (3 Sep 2026, UC-O-25) — `/owner/settings`. Layar DRAF:
  bentuk isian ditentukan `valueType` dari server (bukan daftar kunci di klien), satu tombol
  mengirim bulk `PUT`. Logo diunggah lewat presign `kind: "BRANDING"` (tanpa `tripId`) —
  berkasnya tak pernah lewat Server Action; unggah hanya mengisi draf, Simpan yang menulis.
- [ ] Notifikasi (bell polling, mark-read) — `/notifications*` (🔶)

- [x] **Pergerakan Stok + Stock Opname** (13 Agu 2026) — `/warehouse/stock/movements` &
  `/warehouse/stock/opnames`. **Melunasi TECH_DEBT T-17**: sebelumnya van yang sudah dimuat
  tak bisa dikosongkan lewat UI mana pun, sehingga `POST /trips/{id}/close` menolak
  selamanya dan alur trip buntu di langkah terakhirnya. Diverifikasi ke backend nyata: van
  berisi 7 pcs → opname hitung fisik 0 → `discrepancy -7` → ADJUSTMENT terbit → saldo van 0.
  - **Form mengikuti MAKSUD, bukan enum backend**: pengguna memilih "Pindah lokasi / Barang
    masuk / Penyesuaian tambah…", lalu hanya isian lokasi yang relevan muncul.
  - **`refType` dikunci `MANUAL`** dan tidak ditanyakan — sepuluh nilai lain diterbitkan
    dokumennya sendiri ber-`refId`, jadi memilihnya melahirkan baris riwayat yang mengaku
    berasal dari dokumen yang tak pernah ada.
  - **Opname: isian kosong BUKAN nol.** Baris terlewat yang dikirim sebagai 0 akan menghapus
    seluruh saldonya, jadi Simpan menolak selama masih ada baris kosong. Barang yang ada
    fisik tapi tak tercatat bisa ditambahkan (systemQty 0 → selisih positif).
  - Backend ikut diperbaiki: **`requireLocationsMatchType`** menolak `movementType` yang
    bertentangan dengan pasangan lokasinya (`IN` dengan hanya lokasi asal dulu diterima —
    stok berkurang sementara riwayat berbunyi "Masuk"), dan `GET /stock/movements` kini
    **terurut terbaru-dulu** (`@PageableDefault` sebelumnya tanpa `sort` sama sekali).
- [x] **Satu van per sales** (13 Agu 2026). Sebelumnya hanya ada satu van untuk seluruh
  instalasi dan tak ada satu pun endpoint yang bisa membuat lokasi bertipe VAN —
  `StockLocationController` hanya `@GetMapping` — sehingga sales kedua terpaksa memakai van
  orang lain, dan saldo van (disimpan per LOKASI) tercampur tanpa bisa dipisahkan lagi.
  - `StockClient.findOrCreateVanForSales` — van lahir saat TRIP dibuat, bukan saat akun
    dibuat: pola yang sama dengan `findOrCreateTitipLocation`, dan modul auth tak perlu
    mengenal stok. Dicari lewat `owner_user_id`, bukan nama.
  - `CreateTripRequest.vanLocationId` jadi **opsional**; bila diisi, van milik sales LAIN
    **ditolak 400**. Layar Buat trip berbaku "Van milik sales ini (otomatis)" dan hanya
    menawarkan van yang boleh dipakai.
  - Seed: sales kedua di V003, van per sales ber-`owner_user_id` di V008. V010 memilih van
    lewat KEPEMILIKAN, bukan nama — `l.name = 'Van Sales A'` tidak melempar error saat
    namanya berubah, ia hanya berhenti cocok dan seluruh seed trip lenyap tanpa pesan.
- [x] **Lokasi titip dinonaktifkan saat isinya habis** (13 Agu 2026). Tempat titip lahir
  on-demand dan sebelumnya tidak pernah pergi — setiap rumah/warung/loket menumpuk selamanya
  di dropdown lokasi. **Dinonaktifkan, bukan dihapus**: empat FK menunjuk ke
  `stock_locations`, dan lokasi titip pasti punya movement. Syaratnya **saldo LOKASI nol**,
  bukan dokumen titip selesai — satu lokasi bisa menampung beberapa dokumen. Diverifikasi:
  titip 20 pcs → ambil habis → `is_active = false`, hilang dari daftar lokasi aktif.
- [x] **`role.id` di `UserResponse`** (13 Agu 2026) — tanpa itu panel "Ubah pengguna"
  terbuka dengan isian Peran KOSONG, sebab pemilihnya mencocokkan berdasarkan id. Aditif;
  `roleSchema.id` di frontend memang sudah `.optional()`. **Mock tidak pernah menangkap ini**
  — `roleSummaryOf` di mock-store sudah mengirim `id` sejak awal.
- [x] **Pesan 400 body tak terbaca menyebut sebabnya** (13 Agu 2026, `snack-common`).
  `handleUnreadableBody` dulu tidak menerima exception-nya sama sekali, jadi setiap
  kegagalan deserialisasi berbunyi sama: "Request body wajib dan harus JSON valid". Nilai
  enum keliru — kesalahan paling lazim di API ini — tak bisa dibedakan dari body rusak.
  Kini: `Nilai 'BAGUS' tidak dikenal; yang diterima: SPOILED, GOOD, OBBF`. Body yang
  benar-benar rusak tetap generik.

- [x] **Batch Produksi + Saldo Stok** (13 Agu 2026) — `/warehouse/production-batches` &
  `/warehouse/stock/balances`. **Peran GUDANG kini LENGKAP 9/9** — peran pertama di sistem
  ini yang tak punya satu pun menu berujung "sedang dibangun". Nol pekerjaan
  `packages/contracts`: `productionBatchSchema` & `stockBalanceSchema` sudah ada.
  - **Batch produksi membuka langkah PERTAMA rantai** produksi → trip → jual → tutup trip.
    Sebelumnya stok hanya bisa masuk lewat "Barang masuk" di layar mutasi — jalur
    penyesuaian manual tanpa kode batch maupun kedaluwarsa, sehingga barang di rak tak
    punya penanda yang bisa dicocokkan ke dokumennya. Diverifikasi ke backend: batch 500
    pcs → movement `IN` terbit → saldo gudang 500.
  - Layar menyebut EFEK SAMPINGNYA sebelum disimpan ("menambah stok baik sebanyak … di
    Gudang Utama"): staf yang mengira ini sekadar buku catatan tidak akan mengerti kenapa
    saldo berubah. Gudang tidak ditanyakan bila hanya ada satu — dropdown berisi satu
    pilihan cuma menambah langkah yang jawabannya sudah pasti.
  - **Kode batch diusulkan, bukan dipaksakan** (`SNJ-0813` dari nama produk + tanggal).
    Backend menuntutnya terisi tapi tidak menentukan bentuknya; pabrik yang sudah punya
    penomoran sendiri harus bisa memakainya. Yang dihindari isian kosong yang memaksa staf
    mengarang kode berbeda tiap hari — padahal kode itulah yang dicocokkan ke fisik.
  - **Saldo Stok BACA-SAJA**, tanpa satu pun Server Action: saldo adalah AKIBAT dari batch,
    muat van, penjualan, opname, dan mutasi — dan `StockMovementService` satu-satunya pintu
    perubahannya. Tombol "ubah saldo" di sana akan jadi jalur mutasi kedua.
  - Banner stok menipis didatangkan ke ATAS daftar (pola `/owner/outlets`): daftar saldo
    diurut backend, bukan menurut kegentingan, jadi produk yang hampir habis bisa terkubur
    di halaman ketiga justru saat ia paling perlu dilihat. Tiga keadaan dibedakan — gagal
    dimuat tetap MENGAKU tidak tahu, kosong berarti semua di atas ambang.

Warehouse — **LENGKAP 9/9 menu** (13 Agu 2026), peran pertama yang tak punya placeholder,
**plus satu halaman RINCIAN tak-bermenu** (21 Agu 2026):

- [x] **Rincian kiriman cargo (21 Agu 2026)** — `/warehouse/cargo/[id]`, BACA-SAJA, terhadap
  `GET /cargo/shipments/{id}` yang dibuat bersamanya. Rute tak-bermenu (didaftarkan di
  `UNLISTED_ROUTE_PERMISSIONS`, bukan `nav-config`): ia selalu tentang SATU kiriman, jadi
  entri menu tanpa id hanya membawa pengguna ke halaman yang tak tahu kiriman mana.
  - **Halaman, bukan panel `?shipment=`.** Bentuk lama membaca rinciannya dari respons
    DAFTAR yang kebetulan sudah dimuat (endpoint detailnya belum ada), sehingga membuka
    rincian memicu Suspense ulang seluruh daftar untuk aksi yang sekadar "lihat saja", dan
    kiriman di luar halaman yang sedang dibuka tak bisa ditampilkan sama sekali — tautan
    yang dikirim ke staf lain diam-diam membuka daftar tanpa panel.
  - **Empat keadaan penerimaan dipisah, bukan tiga**: belum diambil · terima TAK TERCATAT ·
    terima cocok · N selisih. Yang kedua dan ketiga sama-sama berarti "tak ada selisih yang
    terlihat", tapi yang satu karena sudah dihitung dan yang satu karena tak pernah
    dihitung — dan kiriman yang diambil sebelum `trip.cargo_pickup_items` ada masuk ke yang
    kedua (`receivedItems` **null**, bukan array kosong).
  - **Kurang dan lebih tidak pernah dijumlahkan jadi satu angka bersih**: +10 pada satu
    produk dan −10 pada produk lain menghasilkan 0, dan kartu berbunyi "0" pada kiriman yang
    punya DUA kesalahan hitung menyembunyikan tepat apa yang dicari.
  - Selisihnya **tidak dihitung ulang di layar** — `variance` datang dari backend (kolom
    GENERATED). `selectors.ts` hanya meringkas.

- [x] **Dashboard gudang** (13 Agu 2026) — `/warehouse/dashboard`. Layar PERTAMA yang
  dibangun di bawah aturan baru: **tanpa route mock**, langsung ke
  `GET /dashboard/warehouse` yang sudah ada sejak 11 Agu 2026. Dengan `API_BASE_URL`
  kosong ia merender keadaan gagal-muat — itu bentuk yang dipilih, bukan cacat.
  - **Banner antrean di atas ringkasan** (pola `/owner/outlets`): permintaan top-up
    `PENDING` dan trip `PLANNED` yang menunggu vannya dimuat. Angkanya BUKAN bagian
    §14.2 — dirakit di lapisan `app` dari `GET /topup-requests?status=PENDING&size=1` dan
    `GET /trips?status=PLANNED&size=1`, sebab `features/*` dilarang saling impor. Tanpa
    banner ini, staf gudang membuka layar pertamanya dan hanya melihat angka stok,
    sementara dua pekerjaan yang paling mendesak baginya tersembunyi di menu lain.
  - **Tiga keadaan per baris antrean**: tidak berhak → baris dihilangkan; gagal dimuat →
    baris tetap tampil dan MENGAKU tidak tahu; nol → tidak dirender. Banner yang diam
    saat gagal berbunyi persis seperti banner yang diam karena tidak ada pekerjaan.
  - **`PLANNED` = "belum dimuat"**, dan itu tepat karena memuat van-lah yang menaikkan
    trip ke `IN_PROGRESS`. Menghitung `IN_PROGRESS` juga akan melaporkan pekerjaan yang
    sudah selesai sebagai pekerjaan yang menunggu.
  - **Kartu "Mutasi Hari Ini" menjelaskan dua hal yang membuatnya salah dibaca**: ia
    mencacah KEJADIAN (bukan pcs), dan `TRANSFER` tidak ikut — tanpa itu gudang yang
    sibuk memuat van membaca "0 · 0 · 0" lalu menyangka kartunya rusak.
  - **`ADJUSTMENT` tidak diberi tanda + / −.** Bentuk ramping §14.2 tanpa lokasi
    asal/tujuan, sedangkan qty selalu positif — tidak ada keterangan yang membedakan
    opname selisih-lebih dari selisih-kurang, dan angka bertanda salah lebih buruk
    daripada angka tanpa tanda.
  - Dua hal turun ke `shared/` karena kini dipakai dua fitur: `shared/ui/kpi-card.tsx`
    (dari `owner/dashboard`) dan `shared/lib/stock-labels.ts` (dari `owner/products`).
  - `warehouseDashboardSchema` ditambahkan di `packages/contracts` — TETAP ditulis meski
    tanpa mock, sebab ia memvalidasi respons Spring Boot yang sesungguhnya.








## Aplikasi Mobile — Expo React Native offline-first (sales)

Fondasi + slice referensi sudah jadi; alur lapangan menyusul mengikuti pola `features/<domain>/{screens, hooks, domain, store, api/*.http.ts}` + route tipis (re-export). Mutasi masuk **outbox** lalu di-push per-endpoint sesuai urutan sync (API_CONTRACT §15.3); peta layar §6.3.

**Susunan tab per 19 Agu 2026: Beranda · Trip · Sinkron · Profil** (Beranda jadi tab
PERTAMA). Di bawah tab Trip: Biaya trip, Ajukan top-up, Ambil cargo, Titipan, Muatan van,
dan Rencana kunjungan. Di bawah Profil: Setelan. Mobile **tidak memakai placeholder "sedang
dibangun"** — menu yang belum ada memang tidak dipasang, jadi daftar tugas di bawah (bukan
hitungan layar) yang menggambarkan sisanya.

**`features/trip` dipecah** menjadi `features/{cargo, expenses, titip, topup, van-stock,
visits, dashboard, sync, profile, settings}`; yang tersisa di `features/trip` hanya tab Trip
sendiri. Konsekuensi yang harus diingat: jalur baca dokumen lapangan ikut pindah, jadi blok
mock `if (env.useMock)` yang dulu terkumpul di satu berkas kini tersebar — daftar
terbarunya di `docs/FE-MOCK-CHECKLIST.md`. Orkestrasi penyegaran lintas-fitur tinggal di
`src/sync/field.ts` (lapisan `sync/`, satu-satunya yang boleh mengimpor banyak fitur), dan
layar menerima penyegarnya sebagai **prop** dari route-nya — `features/*` dilarang mengimpor
berkas itu balik.

Fondasi mobile:
- [x] Setup Expo Router + NativeWind + providers (Zustand per-domain + React Query + safe-area/gesture), theme netral, `resetAllStores()` saat logout
- [x] `apiClient` — Bearer + refresh **single-flight** + `X-Idempotency-Key`; token di `expo-secure-store`; konektivitas `netinfo`; `services/camera` (isolasi expo-camera)
- [x] Offline: Drizzle + expo-sqlite — schema/dao/migrasi untuk produk, outlet, harga, **trip aktif** (working-set §15.1: tripId + outlet-di-route, dibutuhkan semua mutasi offline), invoice, piutang, kredit, **outbox**, sync-meta; driver diisolasi (`db/client.ts`+`reactive.ts`, swappable op-sqlite)
- [x] Sync engine — PULL **agregat** `/sync/pull` (short-circuit + seed dari `packages/mock` saat mock), PUSH outbox per-endpoint urutan §15.3; auto-sync via netinfo; `reconcile` saat start
- [x] Auth switch `mock|http` (§7b), route guard `<Redirect>` berbasis auth store
- [x] Slice referensi: Login sales (real ke `:8080` / mock) + daftar produk (cache SQLite reaktif `useLiveQuery`) + layar Sinkron (status outbox; **tombol Keluar pindah ke tab Profil 19 Agu 2026**)

Alur lapangan — **modul trip §6 + §12 SELESAI 13 Agu 2026**, sisanya menunggu sisi tulis penjualan (T-2):
- [x] **Tab Sinkron penuh (21 Agu 2026)** — status antrean + **Batalkan** & **Coba lagi**
  per entri. Sebelumnya tab ini sepenuhnya baca-saja: sales yang salah mencatat hanya
  disarankan "catat ulang lewat layar asalnya", dan saran itu MENAMBAH masalahnya — entri
  lamanya tetap mengantre, jadi yang sampai ke server adalah dua dokumen untuk satu
  kejadian. Empat hal yang membentuknya:
  - **Batal-lalu-catat-ulang, BUKAN pengeditan payload.** Tiap entri membawa
    `idempotencyKey` yang lahir bersamanya; mengubah isinya sambil mempertahankan kunci itu
    membuat server mengembalikan respons percobaan pertama untuk badan yang sudah berbeda,
    sedangkan mengganti kuncinya membuang satu-satunya pengaman duplikat.
  - **"Coba lagi" TIDAK mengganti `idempotencyKey`** — kunci yang sama itulah yang membuat
    percobaan ulang aman, dan cache idempotency backend hanya menyimpan respons 2xx
    sehingga percobaan yang gagal tak meninggalkan jejak yang menelan kiriman berikutnya.
  - **"Coba lagi" hanya pada entri MACET**, tidak pada yang menunggu: entri menunggu memang
    akan dicoba sendiri, dan tombol yang menjanjikan sesuatu yang toh terjadi membuat sales
    mengira antreannya macet.
  - **Ringkasan entri memakai bahasa orang yang mencatatnya** ("2 kemasan · 11 pcs di Loket
    Sentral Bireuen"), bukan nama endpoint — label entitas saja tidak cukup begitu ada dua
    penitipan dalam satu hari. Nama produk dicari lewat katalog yang dilanggan SEKALI di
    layar lalu dioperkan sebagai prop (tak satu pun payload membawa `productName`), dan
    peringkasnya **tidak pernah melempar**: entri yang payload-nya rusak justru yang paling
    mungkin dibatalkan.
  - Keduanya naik ke `core/usecases/{cancel,retry}-mutation.ts` meski tak menyentuh uang
    langsung — pembatalan membuang catatan lapangan untuk selamanya, dan aturan status
    antrean mustahil diuji lewat UI dengan biaya wajar (kriteria conventions §4.6).
- [x] **Trip berjalan (13 Agu 2026)** — tab Trip + endpoint BARU `GET /trips/current` (izin baru
  `trip:read_own`). Blocker yang tidak tercatat di dokumen mana pun sebelumnya: sales tak punya
  `trip:read`, dan V003 §9.11 menolaknya karena `GET /trips` tak menyaring per-pemilik sementara
  detailnya membawa kas & piutang SELURUH trip. Endpoint baru menutup keduanya lewat BENTUK —
  pemiliknya dari token, responsnya `TripResponse` yang memang tanpa `summary`. `trip:read` TETAP
  tidak diberikan ke sales. Layar menyebut STATUS dan menutup keempat pintu aksinya selama trip
  masih `PLANNED`: biaya/cargo/titip semuanya menuntut `IN_PROGRESS`, dan aksi yang pasti ditolak
  server tidak boleh ditawarkan
- [x] **Check-in activity (GPS + foto) — 22 Agu 2026** — `/activities*`; batal kunjungan belum
- [x] **Stock In Slip (konsinyasi/direct) — 22 Agu 2026** — `/quotations`
- [x] **Balance stock — 23 Agu 2026** — `/balance-stock`
- [x] **Walk-in (wajib lunas) — 26 Agu 2026.** Rantai layar yang SAMA dengan kunjungan outlet,
  dilonggarkan menerima `outletId` kosong alih-alih dibuatkan rantai kedua: Mulai → Penjualan →
  Pembayaran → Checkout+FOC. Balance stock & Swap HILANG dari roadmapnya (tak ada rak siapa pun
  untuk dihitung), pilihan "titip dulu" tak ditawarkan, tagihannya ditemukan lewat rantai
  `activity → slip → tagihan` (`quotations.invoice_id`, kolom baru yang ikut `/sync/pull`) —
  bukan lewat "tagihan tanpa outlet", yang akan menggabungkan dua penjualan van yang terbuka
  bersamaan. Hub `/trip/walk-in` (`features/walk-in`), pintu masuknya tombol lengket di layar
  Rencana kunjungan. Harga dari price code walk-in lewat `createPriceResolver` yang sama
- [x] **Pembayaran (multi-invoice FIFO, boleh cicil) — 24 Agu 2026** — `/receipts`.
  DUA layar: langkah 5 rantai kunjungan (`/trip/activity/payment`) dan menu tingkat trip
  (`/trip/payments`) untuk menagih di luar kunjungan; keduanya memanggil usecase
  `core/usecases/create-receipt.ts` yang sama, mengantre lewat outbox, menggeser sisa tagihan
  lokal (dibalik saat entrinya dibatalkan), dan mengunggah bukti transfer lewat presign
- [x] **Checkout + FOC — 24 Agu 2026** — `/checkout`. Langkah TERAKHIR rantai kunjungan
  (`/trip/activity/checkout`), **satu layar tanpa pasangan ringkasan** (sesudahnya sales
  kembali ke hub, jadi tak ada pil yang perlu dibuka lagi). FOC opsional; **tanpa satu pun
  angka rupiah** — nilainya ditetapkan server. Kunjungan ditandai `COMPLETED` optimistic saat
  mengantre, dan pembatalan entrinya membalikkan penandaan itu beserta saldo van
- [x] **Cache foto offline — 24 Agu 2026**: berkas yang sudah terunggah DIPERTAHANKAN sebagai
  salinan lokal, yang belum punya salinan diunduh di LATAR sesudah sinkron, dan salinan yang
  tak lagi ditunjuk dokumen mana pun disapu (§17.3). Menutup kotak-kosong-tanpa-keterangan
  pada foto check-in yang sudah ada sebelumnya
- [x] Swap / tukar barang (foto wajib) — `/swaps` (29 Agu 2026): layar langkah ke-3 rantai kunjungan + pasangan ringkasannya, mengantre lewat outbox (`SWAP`), riwayatnya ikut `/sync/pull`
- [x] **Biaya trip (13 Agu 2026)** — usecase `core/usecases/record-expense.ts` (uang + tak
  reversibel + melewati antrean offline = memenuhi ketiga kriteria conventions §4.6). **Tanpa
  tombol kamera**: backend JSON-only, `photoUrl` selalu null (TECH_DEBT T-17)
- [x] **Top-up / Titip / Ambil cargo (13 Agu 2026)** — tiga layar di bawah tab Trip. Titip, ambil
  titip, dan ambil cargo naik ke usecase `core/` (integritas stok); pengajuan top-up SENGAJA tidak
  — ia tak menyentuh stok maupun uang, jadi cukup screen → dao. Prasyaratnya: **empat entity baru
  di `OutboxEntity`** yang dulu membuat mutasi ini secara harfiah tak bisa diantrekan, disisipkan
  menurut ALIRAN STOK (masuk van sebelum penjualan memakainya, titip sesudahnya) dan bukan ditempel
  di ekor
  - **Ambil cargo diperluas 21 Agu 2026** bersama `trip.cargo_pickup_items`: layar kini
    memajang pecahan "50 dari 60 pcs diterima" — tetapi **hanya bila KEDUA sisinya ada**.
    Kiriman tanpa data terima MENGAKU tidak tahu, dan kiriman yang packing list-nya tak
    tersalin menulis "50 pcs diterima" polos ("50 dari 0" akan melaporkan seluruh kiriman
    sebagai kelebihan yang tak pernah ada). **Isian kosong BUKAN nol** — baris yang belum
    disentuh tidak memunculkan peringatan selisih palsu. Selisih di layar DRAF dihitung per
    BARIS, sedangkan di riwayat per (produk, kondisi): `computeCargoVariances` menggabungkan
    dua kardus produk sama, dan selisih gabungan yang dicetak di bawah KEDUA isian terbaca
    dua kali lipat. Catatan sales berlabel "Catatan Anda saat mengambil", terpisah dari
    "Catatan gudang".
  - **Layar draf Titipan diperbaiki 21 Agu 2026 — empat aturan** yang berlaku untuk layar
    draf ber-BARIS mobile berikutnya: (a) baris draf baru **mewarisi setelan baris terakhir**
    (bukan selalu `GOOD`), dan pewarisan itu DIKATAKAN di keterangan draf — perilaku yang tak
    disebut hanya bisa disimpulkan, dan simpulan termudah dari kemasan kedua yang lahir
    "Rusak" adalah bahwa pilihannya tidak tersimpan per baris; (b) kendali massal muncul
    hanya sejak baris KEDUA; (c) aksi yang membuang ketikan lewat `ConfirmDialog`, yang
    hanya menimpa setelan tidak; (d) daftar riwayat dibatasi 5 kartu dan judulnya menyebut
    berapa yang disembunyikan — daftar yang terpotong diam-diam terbaca sebagai riwayat
    yang hilang.
- [x] **Dashboard sales (15 Agu 2026; dirombak 19 Agu 2026)** — tab **Beranda**, kini tab
  PERTAMA (Beranda · Trip · Sinkron · Profil). **`?period=` DICABUT**: layar ini potret trip
  berjalan, dan pecahan kunjungan yang pembilangnya harian di atas penyebut se-trip terbaca
  salah. Muatan van dibaca terpisah dari modul stok lalu di-cache, bukan ditempelkan ke
  respons dashboard (modularitas, T-16). Responsnya di-cache ke SQLite sehingga saat offline angka terakhir tetap
  tampil berlabel "belum tersinkron", bukan layar kosong. Tanpa mock & tanpa test baru (aturan
  13 Agu); yang ber-test hanya `salesDashboardSchema` di `packages/contracts`. Jumlah antrean
  outbox TIDAK diambil dari respons — ia lokal, dibaca dari SQLite lewat tab Sinkron
- [x] **Rencana kunjungan (19–21 Agu 2026)** — `trip/outlets`, susunan outlet rute trip
  berjalan. Penandanya datang dari `GET /activities?tripId=` (§7.5, `activity:read` yang
  memang dipegang sales), jadi kunjungan sudah bisa DIBACA meski belum bisa DICATAT (T-2).
  Penandanya dihitung `visit-status.ts` yang SAMA dengan kartu Beranda — dua cara menghitung
  berarti dua angka yang berselisih tanpa ada yang tampak salah. Jarak adalah keterangan
  TAMBAHAN, bukan syarat: izin lokasi yang ditolak tidak mematikan layar, hanya menghilangkan
  jaraknya, dan layarnya mengatakan sebabnya. Urutannya urutan SERVER (`sequenceOrder`) —
  mengurutkan ulang menurut jarak memajang rencana yang tak pernah dibuat siapa pun.
- [x] **Muatan van (19–21 Agu 2026)** — `trip/van-stock`, dibaca dari modul STOK
  (`GET /stock/balances?locationId=<van>`, izin `stock:view` yang sudah dipegang sales) lalu
  di-cache ke SQLite. **Sengaja bukan bagian respons dashboard**: `snack-reporting` tidak
  perlu memikul dependensi baru ke `snack-stock` demi satu kartu (T-16), dan daftar barang
  yang diringkas jadi satu angka tak bisa dipakai menawarkan apa pun. `GOOD` berdiri sendiri;
  `OBBF`/`SPOILED` di bawahnya dan **tidak pernah dijumlahkan ke dalamnya** — satu angka
  gabungan membuat sales menjanjikan barang yang tak boleh dijual. Saldo MINUS dipajang apa
  adanya (hasil sah opname selisih kurang), tidak dipotong ke nol.
- [x] **Tab Profil + Setelan (19 Agu 2026)** — tab keempat, plus `profile/settings`.
  Tombol Keluar pindah ke sini dari `headerRight` setiap tab: aksi yang memutus sesi tidak
  boleh berbagi tepi layar dengan aksi harian. Status printer **MENGAKU belum tersedia**
  alih-alih memajang terhubung/terputus yang tak bisa diketahui aplikasi ini (tak ada jalur
  cetak sama sekali). Setelan berisi empat butir yang semuanya BEKERJA dan persist: tema,
  ukuran teks, sinkron otomatis, dan hapus data lokal — yang terakhir **DITOLAK selama
  antrean outbox belum kosong**, dengan penolakan yang menyebut berapa mutasi tertahan.
- [x] **Pesan penolakan skema lewat `core/validation.ts` (21 Agu 2026)** — kelima usecase
  dulu melempar `parsed.error.issues[0]?.message` apa adanya, sehingga layar Titipan memajang
  *"Too small: expected string to have >=1 characters"* kepada sales. `pesanValidasi` memakai
  `issue.path` (yang sudah tersedia tapi dibuang) untuk menerjemahkannya jadi "Nama tempat
  belum diisi." Ia **tidak mengimpor zod** (bentuk issue-nya struktural), membuang indeks
  larik dari kunci peta, dan mencari **issue pertama yang path-nya DIKENALI** — bukan
  `issues[0]`, sebab satu payload cacat kerap melahirkan beberapa issue dan menyerah ke
  fallback hanya karena yang teratas kebetulan field internal (`tripId`, `createdTz`)
  membuang keterangan yang sudah dipegang. Skema tetap jaring TERAKHIR: layar memasang
  pagarnya sendiri lebih dulu.
- [x] **`packages/calc` bertambah dua modul ber-test (21 Agu 2026)** — dua paket ini masih
  wajib TDD, jadi keduanya ditulis dengan test lengkap:
  - `cargo.ts` (`computeCargoVariances`) — selisih kirim-vs-terima per (produk, kondisi),
    dibutuhkan klien **meski backend sudah mengirim `variance`** karena kartu penerimaan
    menghitung selagi diketik, sebelum ada dokumen pickup apa pun. Ia MENGGABUNGKAN baris
    ber-(produk, kondisi) sama: packing list bukan ledger, dan dua kardus produk sama adalah
    satu baris.
  - `price-resolver.ts` — resolusi harga efektif outlet×produk, pindah dari server saat
    `/sync/pull` berhenti meratakan harga per (outlet, produk). Yang membuat pemindahan itu
    aman bukan "aturannya sederhana", melainkan bahwa ia mendarat di SATU fungsi ber-test
    yang dipakai bersama web dan mobile — aturan uang yang disalin ke tiap layar akan
    menyimpang diam-diam, dan cabang yang paling mudah terlupa (outlet punya price code tapi
    produknya tidak terdaftar → `basePrice`) justru yang paling sering terjadi.
- [ ] Cetak struk thermal 58/80 mm lewat Bluetooth (lihat Spike)
- [x] ~~Ganti password sendiri dari mobile (UC-G-04)~~ — **DICABUT 2 Sep 2026.** Keputusan
  pemilik proyek: yang mengganti password adalah Owner (dari `/owner/users`, sudah berjalan);
  password sales & gudang direset Owner lewat UC-O-13. Aktor UC-G-04 menyempit jadi Owner
  semata, use case-nya ✅, dan tab Profil tidak akan menawarkan ganti password
- [x] Daftar piutang & invoice per outlet (UC-S-22) — **selesai 2 Sep 2026**. Baris ini dulu
  berbunyi "layarnya yang belum", dan itu KELIRU: daftar outlet menunggak sudah berdiri sejak
  24 Agu di `Trip → Pembayaran`. Yang benar-benar kurang tiga hal, dan ketiganya lunas —
  jatuh tempo terlama (datanya sudah sampai perangkat tapi tak pernah dipajang), kartu
  piutang di hub outlet supaya terbaca SEBELUM check-in seperti yang diminta use case-nya,
  dan umur potret sinkron (Alt-A1)
- [x] **Daftarkan outlet baru dari lapangan** (UC-S-05, 2 Sep 2026) — `Trip → Outlet baru`.
  Outlet lahir `ACTIVE` tanpa persetujuan siapa pun, id-nya dari klien (J8) sehingga bisa
  langsung dikunjungi offline, dan bila ada trip `IN_PROGRESS` ia disisipkan sebagai
  perhentian terakhir pada rutenya. Provinsi & golongan harga ikut `/sync/pull` supaya
  formnya bisa diisi penuh tanpa jaringan.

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
- Refund **dihapus seluruhnya** 14 Agu 2026; retur penjualan langsung diselesaikan lewat swap, dan koreksi uang yang salah dicatat lewat void receipt.
- Prasyarat teknis paling awal adalah `StockClient`, disusul `UserClient`, `TripClient`, dan `RouteClient`.
- Urutan pengerjaan backend yang disarankan: siapkan kontrak client dulu, lalu trip, sales, notification, reporting, terakhir sinkronisasi. Frontend menyusul atau paralel.
- Kalau saat pembangunan ada perubahan skema, edit V001 lalu reset database dan migrasi ulang, sambil menjaga SchemaValidationIT tetap hijau. Aturan yang sama berlaku untuk cache SQLite mobile: **edit `0000_init.sql` langsung**, jangan menumpuk `0001_*` — perangkat pengembangan tinggal di-reset lewat `EXPO_PUBLIC_RESET_DB=1`.
- Modul trip di mobile **tidak menunggu `/sync/pull`**: layar §6/§12 membaca per-endpoint lewat `features/trip/api` memakai izin yang memang sudah dipegang sales. **Sejak pull mendarat 15 Agu 2026 itu TETAP berlaku** — `activeTrip` di paket pull memang memakai `TripClient.findCurrentForSales` yang sama, tetapi paketnya sengaja TIDAK memuat keempat tabel dokumen lapangan (`trip_expenses`, `topup_requests`, `cargo_shipments`, `stock_titips`), dan jalur baris optimistic (`insertPending`/`prunePending`) tetap dibutuhkan sebab ia menjawab pertanyaan yang berbeda: "apa yang sudah saya catat tapi belum terkirim".
- Frontend ⇄ backend: fitur FE bertanda 🔶 (trip, sales, receivable, reporting, forecast, notification) baru bisa dari mock → real setelah modul backend terkait jadi. **`/sync/pull` keluar dari daftar itu 15 Agu 2026** — backendnya sudah ada, jadi yang tersisa di sisi mobile adalah membuang `if (env.useMock)` di `sync/engine.ts` (lihat `docs/FE-MOCK-CHECKLIST.md`). Fitur FE yang endpoint-nya sudah ✅ (auth, master, stock) bisa langsung ke real cukup dengan mengisi env (`API_BASE_URL` web / `EXPO_PUBLIC_API_BASE_URL` mobile) — lihat `docs/FE-MOCK-CHECKLIST.md`.
- Arsitektur & konvensi frontend terserap dari `FRONTEND_ARCHITECTURE_PROMPT.md` ke `CLAUDE.md` (root) + `docs/FE-DOMAIN-LAYERING.md`, `docs/FE-MOCK-CHECKLIST.md`, `docs/BUILD-MOBILE.md`, dan `README.md`; prompt itu boleh dihapus. Pola pengerjaan diambil dari referensi KasirMu (repo terpisah, di luar monorepo ini), diadaptasi.
