# Tech Debt

Daftar utang teknis yang **sudah diverifikasi ada di kode**, bukan ide perbaikan.
Setiap baris menyebut: di mana, apa gejalanya bagi pengguna, dan kenapa belum dikerjakan.

`DEV_TASKS.md` tetap tracker pekerjaan fitur; berkas ini khusus hal yang sudah terlanjur
terpasang dan diketahui belum benar. Kalau sebuah utang dilunasi, **hapus barisnya** —
jangan ditandai selesai, supaya daftar ini selalu sependek kenyataannya.

> **Cara utang dilunasi berubah 13 Agu 2026:** pekerjaan baru tidak lagi disertai test
> (dan tidak lagi menyediakan mock). Jadi ketika sebuah baris di bawah dikerjakan, jangan
> menunggu test pendampingnya — verifikasinya lewat menjalankan layar/endpoint terhadap
> backend yang menyala. Alasannya deadline; rinciannya di `CLAUDE.md`.

Terakhir ditinjau: 21 Agu 2026.

> **Yang DIHAPUS pada tinjauan 21 Agu 2026** (dicatat sekali di sini supaya nomor yang
> hilang tidak dikira terlewat, lalu tidak diwariskan lagi): **T-3** `GET /sync/pull` dan
> **T-11** `GET /dashboard/sales` — keduanya mendarat 15 Agu 2026 beserta pemakainya, dan
> baris "LUNAS" yang sempat berdiri di sini melanggar aturan berkas ini sendiri. Riwayat
> keputusannya tidak ikut hilang: bentuk `/sync/pull` ada di API_CONTRACT §15.1, alasan
> `?period=` dicabut dari dashboard sales ada di §14.3 + CLAUDE.md, dan keduanya tercatat
> selesai di `DEV_TASKS.md`. **Nomor T-3 dan T-11 tidak dipakai ulang** untuk utang baru.

## Cacat yang menyentuh pengguna

Kosong. Tidak ada cacat yang menyentuh pengguna yang diketahui saat ini.

---

## Yang sengaja ditunda (bukan cacat, tapi jangan lupa)

| # | Hal | Catatan |
|---|---|---|
| T-19 | **Produk tidak punya GAMBAR** | Ditemukan 22 Agu 2026 saat merancang ulang layar Balance stock mobile. `Product` (`packages/types`) memuat sku, nama, kategori, harga, satuan — tak ada satu pun kolom gambar, dan backend maupun cache perangkat sama-sama tidak menyimpannya. Rancangan layar yang disetujui pemilik proyek memajang thumbnail per produk, jadi untuk sementara diisi **ubin ikon + inisial nama**. Titik pasangnya SUDAH disiapkan: komponen kartu produk menerima prop URL gambar opsional yang hari ini tak pernah terisi, sehingga melunasi utang ini tidak menuntut perombakan layar — cukup mengisi datanya. Bila digarap, ia pekerjaan LINTAS MODUL: kolom di `master.products`, endpoint unggah (infrastrukturnya sudah ada sejak T-13 lunas — `POST /files/presign`, tinggal menambah `FileKind` baru), layar owner untuk mengisinya, dan penyalinan URL-nya ke `/sync/pull` agar terlihat offline. Yang mudah terlewat: berkasnya harus ikut tersimpan di perangkat, bukan hanya URL-nya — sales membuka layar ini justru di tempat tanpa sinyal, dan thumbnail yang gagal dimuat lebih buruk daripada ubin inisial yang selalu tampil. |
| T-18 | **Gudang kedua masih harus disisipkan manual** | Ditemukan & sebagian dilunasi 13 Agu 2026. `StockLocationController` hanya punya `@GetMapping`; tidak ada POST/PUT/DELETE. Sisi VAN sudah ditutup (`StockClient.findOrCreateVanForSales` membuat van saat trip dibuat), dan `CARGO_TITIP` memang lahir on-demand — tetapi **`WAREHOUSE` tetap tak bisa dibuat lewat aplikasi**. Instalasi sekarang satu gudang, jadi belum terasa; begitu gudang kedua dibuka, satu-satunya jalan adalah menyisipkan baris ke database atau menambahkannya di V008 lalu reset. Bila digarap: CRUD lokasi stok + izinnya sendiri, JANGAN menumpang `stock:movement`. |
| T-1 | `POST /outlets/{id}/reject` | Layar sengaja tidak menampilkan tombolnya selama endpointnya belum ada. Bila dibuat: status → `INACTIVE`, `notes` WAJIB, non-`PENDING_APPROVAL` → 422. |
| T-2 | Sisi TULIS modul penjualan | Quotation → invoice → receipt, check-in/checkout kunjungan. Sesi 10 Agu hanya membuka sisi BACA. Ini yang memblokir aplikasi mobile sales. **SUDAH MENDARAT 15 Agu 2026 — dua endpoint, keduanya jalur OWNER di web:** (1) **`POST /receipts/office`** (§8.5a, `receipt:create_office`) mencatat pembayaran yang masuk rekening/tangan owner tanpa trip, alokasi FIFO oldest-first + pemutakhiran `invoices.paid_amount`/`status`; `receipts.trip_id` jadi **nullable** untuk itu (V011 diedit langsung), dan NULL di situ berarti "tidak lahir dari trip". Ia lahir dari keadaan nyata: ~2 bulan tanpa trip sementara outlet tetap melunasi lewat transfer, sehingga `/owner/receivables` memajang tunggakan yang sudah dibayar. (2) **`POST /receipts/{id}/void`** (§8.8, UC-O-28, `receipt:void`, OWNER): alasan wajib, membalik SELURUH alokasinya, dan invoice `VOID` tidak ikut dihitung ulang agar tak hidup lagi jadi `UNPAID`. Aturan status invoice hidup di SATU method yang dipakai jalur catat maupun void. `RECEIPT_SPANS_OTHER_INVOICES` masih menunggu pemakainya — pagar itu milik cancel activity (UC-S-08) yang belum ada. **RANTAI SAMPAI UANG SUDAH UTUH (22–24 Agu 2026):** `POST /activities` + `/complete` + `/photos` (§7.1–7.3), `POST /quotations` (§8.1), `POST /balance-stock` (§9.1, penerbitan invoice), dan `POST /receipts` jalur sales lapangan (§8.5, `tripId` WAJIB, `activityId` opsional per J12 — jalur kantor tetap BUKAN penggantinya). Invoice kini lahir dari aplikasi di DUA tempat (slip direct sale & balance konsinyasi), dan pembayarannya bisa dicatat dari lapangan lewat dua pintu: langkah 5 rantai kunjungan dan menu pembayaran tingkat trip. **YANG MASIH KOSONG:** `POST /checkout` + FOC (§10.A.1), `POST /walk-in-sales` (§10.1), `POST /swaps` (§11.5), dan `POST /activities/{id}/cancel` (§7.4) — jadi kunjungan belum bisa DITUTUP dari aplikasi. **Sisa yang terlihat di layar:** KPI "Kas Belum Disetor" (§14.1) tetap Rp 0 sampai `trip.trip_closures` dan kuitansi LAPANGAN terisi — kuitansi kantor sengaja tidak dihitung di sana (`sumCashAmount` menyaring `tripId IS NOT NULL`), sebab uangnya tak pernah singgah di tangan sales. Rumusnya sudah terpasang & ber-test (Σ kas diterima − Σ kas disetor), tidak ada yang perlu diubah di reporting. **Di mobile (per 24 Agu 2026):** rantai kunjungan sudah berjalan sampai UANG — check-in, balance stock, stock in slip, dan pembayaran punya layarnya masing-masing, semuanya lewat outbox sehingga bisa dicatat tanpa sinyal. Angka nol di tab Beranda karena itu MULAI TERISI SENDIRI begitu ada trip berjalan yang mencatat penjualan, dan keterangan T-2 di sana hilang bersamanya. Yang masih menahan rantainya di ujung: kunjungan belum bisa DITUTUP (checkout + FOC), walk-in belum ada, dan swap belum ada — ketiga pilnya berdiri di bilah roadmap sebagai langkah yang mengaku "belum ada di aplikasi". **Zona pembuatan dokumen sudah disiapkan**: `createdTz` (`@NotBlank @ValidTimeZone`) sudah ada di `CreateQuotationRequest`, `CreateReceiptRequest`, `CreateActivityRequest`, `WalkInSaleRequest`, `CreateTripRequest`, `CreateExpenseRequest`, `CreateCargoShipmentRequest`, dan `CloseTripRequest`, dan kolomnya sudah ada di semua entity-nya — service tinggal `setCreatedTz(req.createdTz())`. Dokumen turunan MEWARISI zona induknya (invoice dari quotation, opname dari close-trip, movement dari dokumen sumbernya), JANGAN membaca zona server: server berjalan di UTC, jadi membacanya di sana membuat dokumen turunan tampil 7 jam meleset dari induknya. Polanya sudah terpasang & ber-test di `ProductionBatchServiceImpl`/`StockOpnameServiceImpl` lewat `MovementCommand.createdTz`. **Dua koreksi rancangan 12 Agu 2026 masih menunggu di sini** (dipindahkan dari USE_CASES §10 yang dihapus; skema, katalog izin, dan enum-nya SUDAH ada — yang belum hanya endpointnya): **(a) `POST /walk-in-sales`** harus membuat activity `kind = WALK_IN` secara implisit — itulah yang membuat owner punya satu lini masa per trip dan membuat endpoint void walk-in tersendiri tidak perlu. Kolom `activities.kind` + CHECK pasangannya sudah ada; sisi BACA-nya sudah dilunasi (`GET /activities?tripId=`). **(b) check-in wajib menerima `serviceType`** (`NORMAL`/`CLOSED`): outlet tutup adalah kunjungan yang SAH, jadi `CLOSED` langsung `COMPLETED` tanpa transaksi — bukan `CANCELED`, yang artinya "catatan ini keliru". Kolom `activities.service_type` sudah ada. Konsekuensi yang mudah terlewat: satu outlet boleh punya BEBERAPA activity per trip (tutup saat pergi, buka saat pulang). |
| T-17 | **Foto struk biaya (§12.1)** | `POST /expenses` JSON-only dan `ExpenseResponse.photoUrl` selalu null — backend belum punya infrastruktur penyimpanan berkas sama sekali. Karena itu layar biaya di mobile sengaja **tanpa tombol kamera** (13 Agu 2026): menawarkan pengambilan struk berarti menawarkan sesuatu yang pasti hilang, dan sales akan mengira sudah menyimpan bukti yang tak pernah terkirim. Satu keluarga dengan foto activity/FOC/swap — bila digarap, garap sekaligus; titik isolasinya sudah terpasang di `apps/mobile/src/services/camera`, dan `ACTIVITY_PHOTO` sudah ada di `OUTBOX_PUSH_ORDER`. |
| T-4 | **Tidak ada daftar penjualan se-perusahaan** | `GET /invoices` & `/receivables` MEWAJIBKAN `outletId` (400 bila absen) — yang ada baru "invoice milik satu outlet", belum "seluruh invoice". Akibatnya layar `/owner/invoices` belum bisa digarap jujur meski mock-nya sudah ada: di mode mock ia bisa dibuat menampilkan semuanya, di backend nyata tidak ada endpoint yang melayaninya. Yang dibutuhkan: `outletId` jadi opsional + filter `?tripId=`, `?dueBefore=`. Sengaja menunggu layar yang memakainya — tapi jangan mulai layarnya sebelum ini ada. **`/activities` dan `/invoices` SUDAH dikeluarkan dari utang ini (12 Agu 2026)** — bukan sebagai kenyamanan, melainkan karena keduanya menyimpan cacat yang lebih tajam: dokumen WALK-IN punya `outlet_id IS NULL`, sedangkan `NULL = ?` tidak pernah benar di SQL, jadi **tidak ada nilai `outletId` apa pun yang bisa mengembalikannya** — penjualan walk-in akan tercatat lalu hilang dari setiap layar begitu T-2 mendarat. Keduanya kini menerima `?tripId=` sebagai lingkup pengganti (`trip_id` NOT NULL termasuk untuk walk-in), `outletId` jadi opsional dengan aturan **salah satu wajib**, plus `?kind=`/`?status=` di `/activities`. Dijaga `SalesRepositoryIT` ke Postgres asli. **`/receivables` KELUAR dari utang ini 14 Agu 2026** bersama UC-O-20: `GET /receivables/aging` (§13.1a) melayani daftar piutang se-perusahaan berikut sebaran umurnya, dan `GET /invoices` menerima `?status=` sehingga halaman detailnya bisa menanyakan "invoice mana yang masih beredar". Keduanya dibuat SESUDAH layarnya diputuskan, persis urutan yang diminta baris ini. `GET /receivables` (§13.1) sengaja TIDAK diubah — daftar barunya endpoint terpisah, sebab daftar itu membuang outlet yang lunas dan kartu piutang di `/owner/outlets/[id]` justru butuh baris nol itu. Yang TERSISA di utang ini: daftar INVOICE se-perusahaan yang benar-benar tanpa lingkup dan `?dueBefore=` pada `/invoices` — keduanya menunggu layar pemakainya. `receipts`/`quotations`/`foc_transactions` belum punya endpoint baca sama sekali; saat dibuat, **jangan ulangi `where x.outletId = :outletId`**. |
| T-5 | Impor CSV harga (FR-PRICE-02) | Endpoint bulk lama dibuang bersama model harga per-outlet. Bila digarap, targetnya `price_code_items`. |
| T-6 | Penjadwalan & riwayat harga | `price_code_items` sengaja tanpa dimensi waktu — invoice lama sudah menyimpan harganya sendiri. Jangan tambahkan `effective_from` "sekalian". |
| T-7 | Nomor dokumen seed mulai `900001` | Akal-akalan agar `platform.document_sequences` tidak perlu di-seed (DB_SCHEMA §8.4 + `DocumentNumberServiceIT` menjaga barisnya lahir dari service). Bukan masalah sampai ada 900.000 dokumen. |
| T-8 | Matriks izin per peran (`PUT /roles/{id}/permissions`) | Endpoint + `GET /permissions` sudah lengkap & ber-test, mock-nya pun ada — yang belum layarnya. Sengaja BUKAN bagian `/owner/users`: 40+ izin × 3 peran, dan pola drafnya lebih dekat ke `owner/pricing/[id]` (tahan perubahan lalu kirim sekali) daripada ke daftar pengguna. Bila digarap, buat `/owner/roles` terpisah. |
| T-10 | **Sebab 409 email dijelaskan FE, seharusnya BE** | `PUT/POST /users` membalas `DUPLICATE_RESOURCE` + `"User dengan email 'x' sudah ada"`. Itu tidak menyebut sebab yang sebenarnya — email milik akun yang sudah DIHAPUS pun tetap terpakai (`users.email` UNIQUE global menembus soft-delete). Sekarang penjelasannya ditulis di `user-form.tsx`, padahal **datanya wewenang backend**: hanya BE yang tahu email itu milik akun aktif atau akun terhapus, dan FE menebak dengan menyamaratakan keduanya. Bila digarap: bedakan di `UserServiceImpl` (dua kode, mis. `DUPLICATE_RESOURCE` vs `EMAIL_RESERVED_BY_DELETED`) lalu petakan masing-masing di katalog §16.2 + `ERROR_MESSAGES`, dan hapus kalimat buatan tangan di form. Catatan: `messageForCode` sengaja mengabaikan `message` server untuk code yang dikenal, jadi menambah KODE — bukan memperbaiki kalimat backend — yang menyelesaikannya. |
| T-12 | **`GET /trips/{id}/live-monitor` (UC-O-18)** | SENGAJA di luar cakupan sesi modul trip (12 Agu 2026). Ia belum ada di API_CONTRACT sama sekali, dan isinya — posisi GPS kunjungan terakhir, outlet sudah/belum dikunjungi, dokumen baru terbit — hampir seluruhnya milik modul sales yang sisi tulisnya belum ada (T-2). Bila digarap sekarang ia hanya bisa membalas peta kosong, dan layar yang selalu kosong lebih buruk daripada menu yang belum ada. Bahan yang SUDAH tersedia bila kelak digarap: `RouteClient.getRouteOutlets` (urutan kunjungan) dan `TripClient.getTrip`. |
| T-13 | **Infrastruktur penyimpanan berkas** | Backend belum punya satu pun jalur unggah/simpan file — tidak ada `MultipartFile`, tidak ada storage service, tidak ada konfigurasinya. Akibatnya `POST /expenses` hanya menerima JSON meski §12.1 menyebut varian multipart untuk foto struk; kolom `trip_expenses.photo_url` ada dan tetap null. Utang yang SAMA memblokir `POST /activities/{id}/photos` (§7.2), foto wajib di `/checkout` (§10.A.1), dan `/swaps` (§11.5) — jadi ini satu keputusan untuk empat fitur, bukan empat tambalan. Yang harus diputuskan lebih dulu adalah TEMPATNYA (disk lokal vs object storage), dan itu keputusan deployment, bukan detail modul mana pun. |
| T-14 | **Listener notifikasi belum ada** | `NotificationEvent` sudah ada di `snack-common` 1.3.0 dan `POST /topup-requests` sudah memancarkan `TOPUP_PENDING` lewat `ApplicationEventPublisher` — tetapi modul notification baru sampai entity, jadi eventnya terpancar tanpa penyimpan. Tidak ada yang rusak: kotak masuk gudang membaca `GET /topup-requests?status=PENDING` langsung, bukan lewat lonceng. Yang belum: listener yang menyimpan ke `notification.notifications` (menerjemahkan `recipientRole` → daftar user lewat `UserClient`), `GET /notifications`, tandai-dibaca, dan retensi 30 hari. **Saat listener-nya dibuat, pakai `@TransactionalEventListener(phase = AFTER_COMMIT)`** — `publishEvent` sekarang dipanggil DI DALAM transaksi, jadi listener biasa akan menyimpan notifikasi untuk permintaan top-up yang transaksinya ternyata rollback: pemberitahuan tentang dokumen yang tidak pernah ada. Polanya sudah dipakai `RolePermissionCache.afterCommit`, dan ini TIDAK menuntut broker apa pun. |
| T-16 | **Enam hal yang menahan modul jadi runtime terpisah** | Bukan cacat — modularnya sudah benar (audit di bawah). Ini daftar apa yang HARUS berubah bila salah satu modul dipisah, ditulis sekarang supaya keputusannya tidak diambil di tengah insiden. Rinciannya di bagian "Memisahkan modul jadi runtime sendiri". |

---

## Memisahkan modul jadi runtime sendiri (T-16)

Ditulis 12 Agu 2026 setelah **audit dependensi seluruh modul**, bukan dari asumsi.

### Hasil audit: modularnya SUDAH benar

Tiga hal ini diperiksa langsung ke kode dan hasilnya bersih:

1. **Tidak ada satu pun impor lintas-modul ke implementasi.** Seluruh `import
   com.anekasnack.*` di `src/main` tiap modul jatuh ke `*.client` (interface) atau
   `common.*` (pustaka mandiri). Ditegakkan `ArchitectureTest`.
2. **`snack-auth` & `snack-platform` ber-`scope=test`** di `snack-master`, `snack-stock`,
   `snack-trip`, `snack-sales` — dipakai `@WebMvcTest` untuk merakit `SecurityConfig`,
   bukan dependensi runtime. Yang compile-scope hanya `*-client` + `snack-common`.
3. **NOL foreign key lintas-schema** — aturan `conventions.md` §5 ("FK lintas schema
   **dilarang**") benar-benar ditegakkan, bukan sekadar tertulis. V002–V011 diperiksa: tiap
   schema hanya mereferensi tabelnya sendiri. `trip.trips.sales_user_id` tidak ber-FK ke `auth.users`;
   `trip_van_loading_items.product_id` tidak ber-FK ke `master.products`. Databasenya
   **sudah** terpartisi di batas modul — memecahnya jadi 8 database tidak menabrak satu
   constraint pun.

`snack-notification` bahkan sudah sepenuhnya berdiri sendiri (hanya butuh
`snack-notification-client` + `snack-platform-client`).

### Yang TETAP harus berubah

Kemandirian kode sumber tidak sama dengan kemandirian runtime. Enam hal berikut hari ini
dijamin oleh satu proses Spring, dan jaminannya hilang begitu dipecah:

| # | Yang hilang | Kenapa & rekomendasi |
|---|---|---|
| 1 | **Transaksi lintas modul** | `CargoServiceImpl.createShipment` ber-`@Transactional` menulis `trip.cargo_shipments` LALU `stockClient.moveAll()` menulis `stock.stock_movements`+`stock_balances` — atomik karena satu `DataSource`. Setelah dipecah, cargo bisa terbit sementara stoknya gagal berkurang. **Ini konsekuensi terberat, jauh di atas urusan security.** Rekomendasi: pola **outbox + saga** dengan kompensasi eksplisit per dokumen (van loading, cargo, pickup, titip). Jangan andalkan 2PC. Sebelum itu ada, jangan pisahkan `snack-stock` maupun `snack-trip`. |
| 2 | **Sumber authority** | `RolePermissionCache` membaca `auth.users` & `auth.role_permissions` lewat **JPA repository langsung**. Modul yang dipisah tidak memiliki tabel itu. Menanam izin ke JWT sudah ditolak eksplisit di javadoc-nya (access token 1 jam — terlalu lama untuk pencabutan). Rekomendasi: **`snack-auth` jadi satu-satunya PENULIS cache Redis**, modul lain hanya membaca `auth:role-perms:*` & `auth:user-access:*`. Konsekuensi yang harus diterima: fallback-ke-DB hilang, Redis naik dari cache jadi dependensi keras. Alternatif introspeksi per-request ditolak — satu hop jaringan di setiap request dan auth jadi SPOF. |
| 3 | **Kunci JWT simetris** | HS256 dengan `app.jwt.secret`. Secret yang sama di N runtime berarti setiap service bisa **MENCETAK** token, bukan sekadar memverifikasi. Rekomendasi: pindah ke RS256/EdDSA — private key hanya di `snack-auth`, sisanya ambil public key lewat JWKS. Perubahannya kecil (`JwtService` + konfigurasi decoder) dan **layak dikerjakan lebih dulu**, bahkan selagi masih monolit. |
| 4 | **Filter chain keamanan** | `SecurityConfig` + `JwtAuthenticationFilter` hidup di `snack-auth` dan dirakit sekali di `snack-app`. Tiap runtime baru membutuhkannya, sementara `snack-auth` sekarang `scope=test`. Rekomendasi: pecah jadi artefak `snack-auth-starter` berisi HANYA sisi resource-server (decoder + filter + `@PreAuthorize` support), tanpa `UserService`/`AuthController`. Jangan naikkan `snack-auth` penuh ke compile-scope — itu menyeret seluruh tabel `auth.*` ke tiap service. |
| 5 | **Nomor dokumen** | `DocumentNumberServiceImpl` mengalokasi `doc_no` dari `platform.document_sequences` — satu tabel, satu transaksi, dikunci baris. Setelah dipecah ia jadi panggilan jaringan **di dalam transaksi penulisan dokumen**, yakni titik gagal baru pada jalur paling kritis. Rekomendasi: alokasi **blok** (mis. 100 nomor sekali ambil) yang di-cache tiap service, bukan satu-per-satu. Nomor yang bolong saat service restart dapat diterima; `doc_no` tak pernah dijanjikan rapat. |
| 6 | **`NotificationEvent` in-process** | `POST /topup-requests` memancarkannya lewat `ApplicationEventPublisher` — hanya sampai ke listener di JVM yang sama. **Tidak ada broker sama sekali hari ini: nol dependensi Kafka/Rabbit/AMQP di seluruh `pom.xml`.** Rekomendasi: **Redis Stream, bukan Kafka.** Redis sudah wajib (sesi, refresh token, cache izin, idempotency) dan Streams memberi durabilitas + consumer group yang cukup; Kafka membayar dirinya lewat replay, banyak consumer group, dan retensi panjang — tak satu pun dipakai di sini, sementara biayanya broker + KRaft + monitoring untuk SATU jenis pesan. Perpindahannya murah karena `NotificationEvent` sudah broker-agnostik (record berisi String & primitif, nol tipe domain, dijaga ArchUnit): yang berubah hanya satu baris `publishEvent`. Karena listenernya memang belum ada (T-14), **ini satu-satunya yang lebih murah dikerjakan SETELAH pemisahan** daripada sebelum. |

### Opsi API Gateway — menyelesaikan (2), (3), (4) sekaligus

Bila sebuah gateway dipakai, **bagi tugasnya begini: gateway MENGAUTENTIKASI, service
tetap MENGOTORISASI.**

Kuncinya `JwtAuthenticationFilter` hanya merakit
`UsernamePasswordAuthenticationToken(jwt.getSubject(), null, authorities)`. Seluruh
`@PreAuthorize` di 22 controller dan seluruh `authentication.getName()` di 22 endpoint
pencatat pelaku bergantung HANYA pada objek itu — bukan pada JWT, Redis, maupun tabel
`auth.*`. Jadi penggantinya di tiap service cukup satu filter yang membaca header
identitas dari gateway dan merakit token yang sama. **Nol perubahan di controller,
service, maupun test.**

Yang terselesaikan: (2) `RolePermissionCache` tinggal di gateway sebagai satu-satunya
yang menyentuh `auth.*` + Redis; (3) hanya gateway memegang secret, sehingga RS256 tak
lagi mendesak; (4) `snack-auth-starter` menyusut jadi satu filter header tanpa DB.
Bonus: cookie `asnack_sid` (`X-Client-Type: web`) ikut diterjemahkan di gateway,
sehingga service tak perlu tahu ada dua jenis klien. **Yang TIDAK tersentuh: (1), (5),
(6)** — gateway ortogonal terhadap ketiganya.

**Yang JANGAN dilakukan: menaruh keputusan izin di gateway.** Peta
`POST /api/trips → trip:create` di konfigurasi gateway adalah sumber kebenaran KEDUA
yang pasti menyimpang dari anotasi di controller, dan `@PreAuthorize` yang tersisa jadi
kode mati yang tetap terlihat benar saat dibaca. Ini kelas bug yang sudah dua kali
ditambal di repo ini (`/owner/invoices`, `/owner/receivables`).

**Jebakan yang wajib ditutup, bukan opsional.** Begitu identitas dibawa header, siapa
pun yang bisa menjangkau service langsung bisa menyamar dengan mengirim `X-User-Id`
sendiri. Dua syarat: (i) service hanya reachable lewat gateway — network policy/mTLS,
bukan sekadar "tidak dipublikasikan"; (ii) filter di service MENOLAK header identitas
yang tak disertai bukti dari gateway (mTLS client cert, atau JWT internal berumur
pendek yang ditandatangani gateway). Tanpa (ii), gateway justru MENURUNKAN keamanan
dibanding keadaan sekarang — hari ini setiap request masih diverifikasi tanda tangannya.

### Service discovery (Eureka) — belum perlu, dan ada kendala versi

Discovery menjawab pertanyaan yang BERBEDA dari gateway ("instance `snack-stock` di
mana?", bukan "siapa pengguna ini?"), jadi keduanya melengkapi — tapi hanya satu yang
dibutuhkan sistem ini.

**Kendala yang harus diperiksa lebih dulu:** `pom.xml` memakai
`spring-boot-starter-parent` **4.1.0**. Spring Cloud (Gateway + Netflix Eureka) dirilis
per *release train* yang harus cocok dengan versi Boot, dan dukungan untuk Boot mayor
baru selalu tertinggal. Bila belum ada train yang mendukung 4.1, pilihannya: turunkan
Boot, atau pakai gateway non-Spring (Traefik/Envoy/Kong) yang tak peduli versi Boot.

**Untuk deployment sekarang (`docker compose`, lima layanan tetap), Eureka belum
perlu**: DNS compose sudah me-resolve `http://snack-stock:8080` sendiri. Yang
ditambahkannya justru biaya — satu komponen lagi yang harus HA (registry mati saat
service booting = tak ada yang menemukan siapa pun), lalu lintas heartbeat, dan mode
kegagalan yang sulit dijelaskan: registry basi tetap menyodorkan instance mati sampai
~90 detik (renewal + eviction interval), diperparah *self-preservation mode* yang menahan
penghapusan saat jaringan bergejolak.

Pilihan menurut target deploy: **Kubernetes → jangan Eureka** (K8s Service sudah
discovery + LB lewat DNS; menambahkannya berarti dua sumber kebenaran yang bisa
berselisih). **docker-compose/VM tetap → belum perlu.** **Instance naik-turun tak
terduga tanpa orkestrator → baru di sini Eureka berguna.**

Yang benar-benar berubah bila tetap dipakai: `StockClient` versi HTTP menembak nama
logis `http://snack-stock/api/...` alih-alih host terkonfigurasi. Satu baris konfigurasi
— bukan alasan yang cukup kuat sendirian.

**Discovery adalah yang TERMUDAH dari enam hal di atas dan yang paling terakhir terasa
sakit.** Bila energinya terbatas, habiskan di (1) saga/outbox — itu yang menentukan
apakah cargo bisa terbit tanpa stoknya berkurang.

### Urutan yang direkomendasikan

Bila pemisahan benar-benar dilakukan, urutannya penting:

1. **`snack-notification` duluan** — sudah berbasis event, tidak ikut transaksi siapa pun,
   dan tidak ada yang memanggilnya secara sinkron. Risiko paling rendah, sekaligus
   pembuktian jalur (3) & (4) tanpa mempertaruhkan uang atau stok.
2. **`snack-reporting`** — baca-saja, hanya memanggil `*-client`. Tidak ada transaksi
   tulis yang bisa pecah.
3. **`snack-master`** — mayoritas master data, tulisnya berdiri sendiri.
4. **`snack-stock` & `snack-trip` PALING AKHIR, dan sebagai pasangan.** Keduanya terikat
   satu transaksi di setiap dokumen logistik; memisahkan salah satunya saja langsung
   menagih (1).

**Yang tidak boleh dilakukan:** memisahkan runtime sambil tetap berbagi satu database
"supaya transaksinya aman". Itu menghapus satu-satunya keuntungan pemisahan (deploy &
skala mandiri) sambil menambahkan seluruh biayanya, dan membuat `ddl-auto=validate` tiap
service menjaga tabel yang bukan miliknya.

---

## Catatan struktur backend (14 Agu 2026)

`OutletSalesController`/`Service`/`Impl` — satu kelas yang melayani ENAM domain sekaligus
(823 baris) — **dipecah jadi enam pasang controller + service per dokumen**: Invoice,
Receivable, Activity, Quotation, Receipt, Foc. Seluruh controller lain di repo sudah
satu-domain sejak awal (`StockBalanceController`, `StockMovementController`,
`TripExpenseController`, …); yang satu ini satu-satunya yang menyimpang, jadi memecahnya
mengembalikannya ke konvensi yang sudah berlaku — bukan memperkenalkan pola baru.

Dua kelas pendukung lahir dari pemecahan itu, dan keduanya menahan hal yang akan tersalin
enam kali bila tidak ada: `service/support/SalesLabeler` (pelabelan lintas modul — nama
outlet, pengguna, produk; SELALU batch, dan entitas terhapus tidak pernah menggagalkan
pembacaan) dan `service/support/SalesScope` (validasi lingkup, dengan nama parameter
dibawa bersama nilainya supaya pesan galat tak bisa menyimpang dari parameter yang
benar-benar diterima endpoint).

Akhiran `QueryService` **bukan** CQRS — alasannya lengkap di `docs/conventions.md` §3.2.

## Layar yang masih placeholder

**Web: 31 layar jadi, 3 placeholder utuh** + 1 layar SEBAGIAN (`/owner/reports`).
Cara mengeceknya (21 Agu 2026): 24 `page.tsx` di `(owner)` − 3 yang memakai
`shared/ui/under-construction` = 21, ditambah 10 di `(warehouse)`.

- **Peran GUDANG — 9 menu jadi 9/9 (13 Agu 2026), plus satu halaman RINCIAN tak-bermenu**
  (`/warehouse/cargo/[id]`, 21 Agu 2026). Peran PERTAMA yang lengkap: tidak ada lagi menu
  gudang yang berujung "sedang dibangun". Tak ada utang tersisa di sini. Rincian cargo
  sengaja tak masuk menu — ia selalu tentang SATU kiriman, jadi entri menu tanpa id hanya
  bisa membawa pengguna ke halaman yang tak tahu kiriman mana; ia didaftarkan di
  `UNLISTED_ROUTE_PERMISSIONS`, bukan di `nav-config`.
- **Peran OWNER — 3 placeholder utuh, dan semuanya MENUNGGU BACKEND**, bukan menunggu
  layar: `invoices` (T-4), `audit-logs`, `settings`. (`refunds` turun dari daftar
  14 Agu 2026 — layarnya DIHAPUS, bukan selesai: refund dicabut seluruhnya beserta
  tabel, izin, dan endpointnya. `receivables` turun hari yang sama karena SELESAI —
  UC-O-20, layar daftar + detail per outlet, dilayani §13.1a yang dibuat bersamanya.)
- **`/owner/reports` kini SEBAGIAN hidup** (14 Agu 2026), dan itu bentuk yang memang
  dituju — bukan keadaan setengah jadi yang perlu diluruskan. Bagian **Laporan FOC**
  (UC-O-22) berjalan penuh terhadap `GET /foc-transactions`; penjualan, aging piutang,
  trip closure, dan ekspor PDF/Excel masih menunggu modul reporting. Halamannya
  MENYEBUTKAN yang belum ada alih-alih diam: laporan yang hilang tanpa keterangan tak
  bisa dibedakan dari laporan yang dihapus dari rencana. Sengaja TIDAK memakai
  `shared/ui/under-construction` — kalimat bakunya ("tampilannya belum dibuat") kini
  keliru dan akan membuat laporan FOC di atasnya ikut terbaca belum selesai. **Di antara
  MENU web tidak ada lagi yang backend-nya siap tetapi layarnya belum ada** — satu-satunya
  pengecualian yang tersisa adalah matriks izin per peran (T-8), yang memang sengaja belum
  punya menu sendiri.
- **`/owner/performance` (+ `[userId]`) mendarat 15 Agu 2026** (UC-O-23) bersama
  endpointnya (§14.5–§14.6). Ia layar pertama yang membalas daftar **tanpa metadata
  paginasi** — peringkat yang terpotong halaman bukan peringkat — dan satu-satunya layar
  yang memajang kolom yang SENGAJA tidak ikut berubah saat periode diganti
  (`outstandingReceivable` adalah saldo). Keduanya dijelaskan di layar, bukan diserahkan
  ke pembaca.

Layar yang dibangun sejak 13 Agu 2026 **tidak punya mode mock** — dengan `API_BASE_URL`
kosong ia merender keadaan gagal-muat, bukan data palsu.

## Layar mobile (peran SALES) — apa yang ada dan apa yang belum (21 Agu 2026)

Mobile tidak memakai placeholder "sedang dibangun" sama sekali: menu yang belum ada memang
tidak dipasang. Karena itu daftar berikut, bukan hitungan layar, yang menggambarkan sisanya.

- **Empat tab, urutannya disengaja: Beranda · Trip · Sinkron · Profil** (dirombak 19 Agu
  2026). Di bawah tab Trip: Biaya trip, Ajukan top-up, Ambil cargo, Titipan, **Muatan van**,
  dan **Rencana kunjungan** (dua yang terakhir mendarat 19–21 Agu 2026). Di bawah tab
  Profil: **Setelan** (tema, ukuran teks, sinkron otomatis, hapus data lokal).
- **Yang SUDAH bisa dicatat dari lapangan:** biaya trip, pengajuan top-up, pengambilan
  cargo (berikut jumlah yang benar-benar diterima), penitipan barang, dan pengambilan
  titipan. Semuanya lewat outbox, dan sejak 21 Agu 2026 setiap entri antrean bisa
  **dibatalkan** atau **dicoba lagi** dari tab Sinkron.
- **SUDAH ADA sejak 22–24 Agu 2026**: check-in, stock in slip, balance stock, dan
  **pembayaran** (dua pintu — langkah kunjungan + menu tingkat trip). Keempatnya mengantre
  lewat outbox dan menulis baris optimistic, jadi seluruhnya bisa dikerjakan tanpa sinyal.
- **Yang belum ada, dan menunggu sisa T-2** (bukan menunggu layar): checkout + FOC, walk-in,
  dan swap. Ketiganya tetap berdiri sebagai pil di bilah roadmap kunjungan, mengaku "belum
  ada di aplikasi" — kunjungan karena itu belum bisa ditutup dari perangkat.
- **Yang belum ada karena sebab LAIN:**
  - **Daftar piutang & invoice per outlet di mobile** (UC-S-22) — datanya sudah ada di
    perangkat (ikut potret `/sync/pull`), layarnya yang belum. Ini satu-satunya sisa
    "backend siap, layar belum" di sisi sales.
  - **Ganti password sendiri dari mobile** (UC-G-04) — `POST /auth/change-password` sudah
    ada dan dipakai web; tab Profil belum menawarkannya.
  - **Pendaftaran outlet baru dari lapangan** (UC-S-05) — backend menegakkan
    `PENDING_APPROVAL`, layarnya belum ada.
  - **Cetak struk thermal** (UC-S-21) — aplikasi tidak punya jalur cetak sama sekali; yang
    ada baru spike di luar aplikasi. Tab Profil karena itu MENGAKU "printer belum tersedia"
    alih-alih memajang status terhubung/terputus yang tak bisa diketahuinya.
  - **Foto struk biaya** — T-17.
