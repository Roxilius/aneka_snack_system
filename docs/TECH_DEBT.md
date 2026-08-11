# Tech Debt

Daftar utang teknis yang **sudah diverifikasi ada di kode**, bukan ide perbaikan.
Setiap baris menyebut: di mana, apa gejalanya bagi pengguna, dan kenapa belum dikerjakan.

`DEV_TASKS.md` tetap tracker pekerjaan fitur; berkas ini khusus hal yang sudah terlanjur
terpasang dan diketahui belum benar. Kalau sebuah utang dilunasi, **hapus barisnya** —
jangan ditandai selesai, supaya daftar ini selalu sependek kenyataannya.

Terakhir ditinjau: 12 Agu 2026. **Dua Belas Agustus: T-12 (zona pembuatan dokumen tidak
dicatat) dilunasi.** Kolom `created_tz VARCHAR(64)` kini ada di 13 tabel dokumen
(`quotations`, `invoices`, `receipts`, `foc_transactions`, `refunds`, `activities`,
`trips`, `trip_expenses`, `trip_closures`, `cargo_shipments`, `production_batches`,
`stock_opnames`, `stock_movements`); nilainya DIKIRIM KLIEN di body request — bukan
header, sebab mobile offline-first memasang header saat PUSH sehingga yang tercatat
akan jadi zona waktu sinkron, bukan zona waktu pembuatan — dan bukan diturunkan dari
provinsi outlet, yang mustahil untuk walk-in (`outlet_id IS NULL`). Sisi tampilan:
`formatDateTime/formatDate/formatDateFull/formatTime` di `@anekasnack/format` menerima
argumen kedua `tz`; tanpa argumen itu perilakunya PERSIS seperti dulu (WIB, tanpa
label), sehingga layar non-dokumen tidak tersentuh sama sekali.

Dua temuan yang mengubah rancangan saat dikerjakan, keduanya sudah terkunci test.
Pertama, **`ZoneId.of()` tidak cukup**: ia menerima `"GMT+7"` dan `"+07:00"`, padahal
`Intl.DateTimeFormat({timeZone:"GMT+7"})` di klien melempar `RangeError` — nilai itu
akan lolos tersimpan lalu MEMBUAT LAYAR GAGAL setiap kali dokumennya dibuka. Validator
karena itu memakai `ZoneId.getAvailableZoneIds()` (id wilayah saja). Kedua, **zona asing
sengaja TIDAK ditolak** (`Asia/Kuala_Lumpur` sah): `createdTz` tak pernah diketik manusia
dan tak tampil di layar mana pun, jadi 400 atasnya adalah penolakan yang tak bisa
diperbaiki sales di lapangan — pada mobile offline-first ia akan mendamparkan penjualan
sungguhan di outbox sampai `needs_review`.

Yang harus disebut jujur: penulis kolom itu **baru tiga endpoint gudang**
(`POST /production-batches`, `/stock/opnames`, `/stock/movements`). Sisanya lahir terisi
begitu T-2 digarap — field `createdTz` sudah terpasang lebih dulu di seluruh DTO request
penjualan & trip, jadi tidak ada yang perlu dirancang ulang. Baris seed lama di-backfill
`'Asia/Jakarta'` secara eksplisit; itu bukan tebakan, seluruh rute yang ada memang WIB.

Sebelumnya, 11 Agu 2026. Sepuluh Agustus: lima utang lama dilunasi (rute yang bisa
dihapus saat dipakai trip, nama rute tak unik, rute tak bisa dikosongkan, param wajib
hilang → 500, izin menu ≠ izin endpoint). Sebelas Agustus: **identitas akun tak bisa
dikoreksi** dilunasi bersama layar `/owner/users` — email kini bisa diubah
(`PUT /users/{id}`), dan password punya dua jalurnya sendiri
(`POST /users/{id}/reset-password`, `POST /auth/change-password`); API_CONTRACT §4.1
diperbarui. Sebelas Agustus juga: **dashboard hidup di mock saja** dilunasi —
`DashboardController` + `DashboardServiceImpl` kini melayani `GET /dashboard/owner` dan
`/dashboard/warehouse`, dirakit lewat modul baru `snack-sales-client` serta kontrak baru
`StockDashboardClient` / `TripClient.countInProgressTrips` / `OutletClient.getOutlets`;
API_CONTRACT §14.1–§14.2 ditulis ulang. Barisnya **dihapus**, bukan ditandai selesai;
penomoran dipakai ulang untuk cacat yang baru ditemukan.

**Ikut dilunasi di sesi yang sama — pergeseran zona waktu SE-APLIKASI.** Ditemukan saat
menguji dashboard ke database nyata, bukan lewat test. Seluruh field waktu entity bertipe
`LocalDateTime` (107 kolom) sedangkan kolomnya menyimpan UTC, dan Hibernate menerjemahkan
keduanya lewat **zona default JVM** — di server WIB setiap timestamp bergeser 7 jam, pada
baca maupun tulis. Terukur di endpoint yang sama sekali tidak berkaitan dengan pekerjaan
ini: `auth.users.created_at` berisi `2026-08-10 14:54:45` di database, tetapi `GET /users`
mengirim `21:54:45`; karena `@anekasnack/format` menggeser lagi UTC→WIB, layar meleset
**14 jam**. Pada dashboard, pergeseran yang sama menarik invoice 31 Juli ke total
penjualan Agustus. Diperbaiki dengan menjalankan JVM di UTC (`TZ=UTC` di `Dockerfile`,
`-Duser.timezone=UTC` di surefire) plus `UtcTimeZoneVerifier` yang **menolak boot** bila
zonanya bukan UTC — cacat ini tidak pernah memunculkan error, jadi peringatan di log akan
terlewat persis di lingkungan tempat ia paling berbahaya. Jaringnya ikut dipasang:
`SalesDashboardRepositoryIT` + `StockDashboardRepositoryIT` menjalankan SQL agregatnya ke
Postgres asli, karena 53 test yang hijau saat itu semuanya me-mock client dan tak satu pun
menyentuh database.

**Tidak ada cacat yang menyentuh pengguna yang tercatat saat ini.** Bagian itu sengaja
dihapus seluruhnya, bukan ditinggal kosong — daftar yang selalu sependek kenyataannya
lebih bisa dipercaya daripada daftar yang punya bagian kosong permanen.

---

## Yang sengaja ditunda (bukan cacat, tapi jangan lupa)

| # | Hal | Catatan |
|---|---|---|
| T-1 | `POST /outlets/{id}/reject` | Layar sengaja tidak menampilkan tombolnya selama endpointnya belum ada. Bila dibuat: status → `INACTIVE`, `notes` WAJIB, non-`PENDING_APPROVAL` → 422. |
| T-2 | Sisi TULIS modul penjualan | Quotation → invoice → receipt, check-in/checkout kunjungan. Sesi 10 Agu hanya membuka sisi BACA. Ini yang memblokir aplikasi mobile sales. **Sisa yang terlihat di layar:** KPI "Kas Belum Disetor" (§14.1) bernilai Rp 0 karena `sales.receipts` dan `trip.trip_closures` belum pernah terisi. Rumusnya sudah terpasang & ber-test (Σ kas diterima − Σ kas disetor), jadi angkanya hidup sendiri begitu penerimaan pembayaran bisa dicatat — tidak ada yang perlu diubah di reporting. **Zona pembuatan dokumen sudah disiapkan**: `createdTz` (`@NotBlank @ValidTimeZone`) sudah ada di `CreateQuotationRequest`, `CreateReceiptRequest`, `CreateActivityRequest`, `CreateRefundRequest`, `WalkInSaleRequest`, `CreateTripRequest`, `CreateExpenseRequest`, `CreateCargoShipmentRequest`, dan `CloseTripRequest`, dan kolomnya sudah ada di semua entity-nya — service tinggal `setCreatedTz(req.createdTz())`. Dokumen turunan MEWARISI zona induknya (invoice dari quotation, opname dari close-trip, movement dari dokumen sumbernya), JANGAN membaca zona server: server berjalan di UTC, jadi membacanya di sana membuat dokumen turunan tampil 7 jam meleset dari induknya. Polanya sudah terpasang & ber-test di `ProductionBatchServiceImpl`/`StockOpnameServiceImpl` lewat `MovementCommand.createdTz`. **Tiga koreksi rancangan 12 Agu 2026 menunggu di sini** (dipindahkan dari USE_CASES §10 yang dihapus; skema, katalog izin, dan enum-nya SUDAH ada — yang belum hanya endpointnya): **(a) `POST /receipts/{id}/void`** (UC-O-28, `receipt:void`, OWNER) — alasan wajib, membalik SELURUH alokasinya. Tanpa ini receipt yang salah input tidak punya jalan koreksi mana pun; memakai refund sebagai gantinya mengarang "pelanggan bayar lalu kami kembalikan" yang tak pernah terjadi. Kolom `receipts.status/voided_at/void_reason` + `RECEIPT_ALREADY_VOID` & `RECEIPT_SPANS_OTHER_INVOICES` sudah siap. **(b) `POST /walk-in-sales`** harus membuat activity `kind = WALK_IN` secara implisit — itulah yang membuat owner punya satu lini masa per trip dan membuat endpoint void walk-in tersendiri tidak perlu. Kolom `activities.kind` + CHECK pasangannya sudah ada; sisi BACA-nya sudah dilunasi (`GET /activities?tripId=`). **(c) check-in wajib menerima `serviceType`** (`NORMAL`/`CLOSED`): outlet tutup adalah kunjungan yang SAH, jadi `CLOSED` langsung `COMPLETED` tanpa transaksi — bukan `CANCELED`, yang artinya "catatan ini keliru". Kolom `activities.service_type` sudah ada. Konsekuensi yang mudah terlewat: satu outlet boleh punya BEBERAPA activity per trip (tutup saat pergi, buka saat pulang). |
| T-3 | `GET /sync/pull` | DTO-nya sudah ada (`snack-platform/.../SyncPullResponse`), perakitnya belum. Mobile tidak bisa sinkron tanpa ini. |
| T-4 | **Tidak ada daftar penjualan se-perusahaan** | `GET /invoices` & `/receivables` MEWAJIBKAN `outletId` (400 bila absen) — yang ada baru "invoice milik satu outlet", belum "seluruh invoice". Akibatnya layar `/owner/invoices` dan `/owner/receivables` belum bisa digarap jujur meski mock-nya sudah ada: di mode mock ia bisa dibuat menampilkan semuanya, di backend nyata tidak ada endpoint yang melayaninya. Yang dibutuhkan: `outletId` jadi opsional + filter `?status=`, `?tripId=`, `?dueBefore=`. Sengaja menunggu layar yang memakainya — tapi jangan mulai layarnya sebelum ini ada. **`/activities` dan `/invoices` SUDAH dikeluarkan dari utang ini (12 Agu 2026)** — bukan sebagai kenyamanan, melainkan karena keduanya menyimpan cacat yang lebih tajam: dokumen WALK-IN punya `outlet_id IS NULL`, sedangkan `NULL = ?` tidak pernah benar di SQL, jadi **tidak ada nilai `outletId` apa pun yang bisa mengembalikannya** — penjualan walk-in akan tercatat lalu hilang dari setiap layar begitu T-2 mendarat. Keduanya kini menerima `?tripId=` sebagai lingkup pengganti (`trip_id` NOT NULL termasuk untuk walk-in), `outletId` jadi opsional dengan aturan **salah satu wajib**, plus `?kind=`/`?status=` di `/activities`. Dijaga `SalesRepositoryIT` ke Postgres asli. Yang TERSISA di utang ini: daftar se-perusahaan yang benar-benar tanpa lingkup, `?dueBefore=`, dan `/receivables` — semuanya menunggu layar pemakainya. `receipts`/`quotations`/`foc_transactions` belum punya endpoint baca sama sekali; saat dibuat, **jangan ulangi `where x.outletId = :outletId`**. |
| T-5 | Impor CSV harga (FR-PRICE-02) | Endpoint bulk lama dibuang bersama model harga per-outlet. Bila digarap, targetnya `price_code_items`. |
| T-6 | Penjadwalan & riwayat harga | `price_code_items` sengaja tanpa dimensi waktu — invoice lama sudah menyimpan harganya sendiri. Jangan tambahkan `effective_from` "sekalian". |
| T-7 | Nomor dokumen seed mulai `900001` | Akal-akalan agar `platform.document_sequences` tidak perlu di-seed (DB_SCHEMA §8.4 + `DocumentNumberServiceIT` menjaga barisnya lahir dari service). Bukan masalah sampai ada 900.000 dokumen. |
| T-8 | Matriks izin per peran (`PUT /roles/{id}/permissions`) | Endpoint + `GET /permissions` sudah lengkap & ber-test, mock-nya pun ada — yang belum layarnya. Sengaja BUKAN bagian `/owner/users`: 40+ izin × 3 peran, dan pola drafnya lebih dekat ke `owner/pricing/[id]` (tahan perubahan lalu kirim sekali) daripada ke daftar pengguna. Bila digarap, buat `/owner/roles` terpisah. |
| T-10 | **Sebab 409 email dijelaskan FE, seharusnya BE** | `PUT/POST /users` membalas `DUPLICATE_RESOURCE` + `"User dengan email 'x' sudah ada"`. Itu tidak menyebut sebab yang sebenarnya — email milik akun yang sudah DIHAPUS pun tetap terpakai (`users.email` UNIQUE global menembus soft-delete). Sekarang penjelasannya ditulis di `user-form.tsx`, padahal **datanya wewenang backend**: hanya BE yang tahu email itu milik akun aktif atau akun terhapus, dan FE menebak dengan menyamaratakan keduanya. Bila digarap: bedakan di `UserServiceImpl` (dua kode, mis. `DUPLICATE_RESOURCE` vs `EMAIL_RESERVED_BY_DELETED`) lalu petakan masing-masing di katalog §16.2 + `ERROR_MESSAGES`, dan hapus kalimat buatan tangan di form. Catatan: `messageForCode` sengaja mengabaikan `message` server untuk code yang dikenal, jadi menambah KODE — bukan memperbaiki kalimat backend — yang menyelesaikannya. |
| T-11 | **`GET /dashboard/sales` (§14.3)** | `SalesDashboardResponse` lengkap di `snack-reporting/model`, dan sebagian besar bahannya sudah tersedia lewat kontrak yang dibuat 11 Agu. Sengaja TIDAK ikut digarap: ia butuh identitas sales yang sedang login (`SecurityContextHolder`, tidak ada helper `CurrentUser` di codebase ini) plus dua kontrak yang belum ada — "trip aktif MILIK user X" beserta nama rutenya (butuh `RouteClient`, juga belum ada) dan cacah outlet yang belum dikunjungi. Konsumennya aplikasi mobile, yang belum digarap; endpoint tanpa pemakai adalah kode yang tidak pernah dibuktikan benar. Bila digarap, ikuti pola `DashboardServiceImpl` dan tambahkan method ke `SalesDashboardClient`/`TripClient`, jangan buat jalur baca kedua. **Cacah "outlet dikunjungi" WAJIB `COUNT(DISTINCT outlet_id)`** yang punya ≥1 activity `NORMAL` + `COMPLETED` — bukan `COUNT(*)` baris activity. Sejak `service_type` ada, satu outlet bisa punya beberapa activity dalam satu trip (tutup saat pergi, buka saat pulang), sehingga `COUNT(*)` akan melaporkan kunjungan lebih banyak daripada outlet yang benar-benar dilayani. |
| T-9 | Sesi web yang dibuat SEBELUM `web:user-sessions` ada tidak ter-index | Konsekuensinya: reset/ganti password tidak mencabutnya secara eksplisit. Bukan kebocoran permanen — refresh token-nya ikut di-revoke, jadi sesi itu mati saat access token-nya habis (≤1 jam) dan TTL-nya sendiri (30 hari) menghapus sisanya. Hilang sendiri setelah semua orang login ulang sekali. |

---

## Layar yang masih placeholder

10 layar jadi, **15 placeholder** (`shared/ui/under-construction`). Yang backend-nya sudah
siap dan tinggal layarnya:

- **Peran GUDANG — 7 layar, NOL yang jadi.** `snack-stock` lengkap & ber-test (saldo,
  mutasi, opname, batch produksi); mock web sudah ada untuk saldo/mutasi/batch, belum untuk
  opname. Satu peran penuh yang login lalu tidak menemukan apa pun.
- `/warehouse/dashboard` — `GET /dashboard/warehouse` **sudah jadi & ber-test** sejak
  11 Agu 2026 (§14.2), termasuk `dashboard:view_warehouse` yang dijaga terpisah dari izin
  owner. Layarnya masih `under-construction` dan route mock-nya belum ada — begitu digarap,
  keduanya lahir bersamaan supaya mode mock tidak berbeda perilaku dari backend nyata.
- `/owner/forecast` — `ForecastController` lengkap.

Sisanya (`invoices`, `receivables`, `refunds`, `reports`, `trips`, `audit-logs`,
`settings`) menunggu modul backendnya.
