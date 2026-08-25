# Brief pengerjaan — TECH_DEBT T-2 (sisi TULIS modul penjualan) + T-13/T-17 (penyimpanan berkas)

Ditulis 21 Agu 2026. Keputusan di §3 diambil pemilik proyek pada tanggal yang sama.

> **Berkas ini SEMENTARA.** Hapus begitu pekerjaannya selesai, seperti `docs/TRIP_PROMPT.md`
> yang dihapus saat modul trip beres — brief yang hidup lebih lama daripada pekerjaannya
> akan dibaca sebagai rencana yang masih berlaku.

---

## 1. Tujuan

Membuka rantai E2E yang hari ini putus tepat di langkah **"jual"**:
produksi → trip → **jual** → bayar → tutup trip.

Tidak ada satu pun endpoint yang bisa menerbitkan invoice. Akibatnya menyebar ke tempat yang
kelihatan tidak berhubungan: `POST /receipts/office` + void (sudah jadi 15 Agu 2026) hanya
bisa dipakai atas invoice hasil seed; KPI "Kas Belum Disetor" tetap Rp 0; tab Beranda mobile
memajang nol; `/owner/invoices` masih placeholder (T-4 menunggu di belakangnya); dan
`/trips/{id}/live-monitor` (T-12) belum layak dibuat karena isinya milik modul ini.

**Definisi selesai:** satu trip bisa dijalankan dari check-in di outlet sampai invoice terbit,
dibayar (tunai maupun transfer berbukti foto), kunjungan ditutup, dan hasilnya terlihat di
`/owner/receivables` serta `/owner/trips/{id}` — **tanpa menyentuh database secara manual**,
dan **dari aplikasi mobile**, bukan dari REST client.

---

## 2. Aturan main (dibaca lebih dulu)

- **Semua keputusan ada di pemilik proyek.** Setiap percabangan yang belum terjawab di §3 —
  bentuk data, nama field, perilaku bisnis, urutan, cakupan — **berhenti dan tanyakan**.
  Jangan memilih sendiri lalu melapor belakangan, dan jangan memperlakukan "yang paling
  masuk akal" sebagai izin.
- Pertanyaan **ditanyakan langsung ke pemilik proyek** (bukan ditulis ke berkas untuk dibaca
  nanti), dikumpulkan **sekaligus per tahap**, tidak menetes satu per satu.
- Menemukan pertanyaan baru di tengah tahap: kerjakan dulu yang **tidak** bergantung padanya,
  lalu berhenti dan tanyakan sebelum menyentuh yang bergantung.
- **Berhenti dan lapor di akhir tiap tahap** (§5). Jangan menggabungkan tujuh tahap jadi satu
  setoran besar.
- **Lapor apa adanya.** Yang gagal disebut gagal; yang dilewati disebut dilewati.

---

## 3. Keputusan yang SUDAH diambil (21 Agu 2026)

| # | Pertanyaan | Keputusan | Konsekuensi yang harus dieksekusi |
|---|---|---|---|
| **D1** | Cakupan ronde | **Backend langkah 1–5 + layar mobile penuh** | Lima endpoint tulis + seluruh layarnya di `apps/mobile` |
| **D2** | Stok konsinyasi keluar van ke mana | **Tambah tipe lokasi `OUTLET`** | V007 CHECK `stock_locations.type` += `OUTLET`; lokasi lahir on-demand per outlet (pola `findOrCreateTitipLocation`); katalog enum + filter lokasi yang sudah ada ikut menyesuaikan |
| **D3** | `due_date` invoice dari mana | **Kolom termin di outlet** | V005: `master.outlets` += `payment_term_days`; DTO outlet + form outlet di web ikut; invoice mewarisinya saat terbit |
| **D4** | `unitPrice` dari klien | **Server hitung ulang dari price code, tolak 422 bila beda** | Berlaku untuk `POST /quotations` dan `POST /walk-in-sales`. Perlu kode error baru di katalog §16.2 + `ERROR_MESSAGES`. Klien tetap mengirim harga (dipakai struk) |
| **D5** | Pembayaran transfer di lapangan | **Tunai + transfer, bukti foto lewat pre-signed URL** | `POST /receipts` menerima `transferAmount` > 0 dengan `transferRef` + `evidenceUrls` hasil presign |
| **D6** | FOC di checkout | **Ikut, foto lewat pre-signed URL** | `POST /checkout` menerima `foc` berisi; minimal 1 foto tetap wajib (400 `FOC_PHOTO_REQUIRED`) |
| **D7** | `createdTz` §7.1 | **Perbaiki dokumennya** | Tambahkan `createdTz` ke contoh request `POST /activities` di API_CONTRACT. DTO sudah benar, jangan dilonggarkan |
| **D8** | Object storage | **MinIO di `docker-compose.yml`** | Service + volume baru bersebelahan dengan postgres/redis; backend menambah dependensi AWS SDK S3; env kredensial + bucket |
| **D9** | Validasi URL yang dikirim klien | **Wajib hasil presign sendiri** | Server menolak URL di luar bucket + pola key yang ia terbitkan. Pola key-nya harus ditetapkan (lihat §7 Q1) |
| **D10** | Foto yang diambil offline | **Simpan lokal, unggah saat online** | Foto disimpan di perangkat; saat ada jaringan: presign → unggah → **baru** entri outbox dikirim membawa URL-nya. Dokumen tidak pernah terkirim tanpa bukti yang dijanjikannya |
| **D11** | Cakupan foto | **Semua sekaligus** | FOC, bukti transfer, **foto struk biaya (T-17)**, **foto activity (§7.2)**, dan **foto swap (§11.5)** |
| **D12** | Swap | **Dikerjakan penuh** | `POST /swaps` + `GET /swaps` + layar mobile-nya; melunasi UC-S-12 |
| **D13** | Koordinat outlet kosong diisi saat check-in | **Ya — dan kegagalannya TIDAK menjatuhkan check-in** | Efek samping: gagal mengisi dicatat log, activity tetap terbit. Check-in adalah aksi utama sales di depan pemilik toko; menggagalkannya demi master data berarti kunjungan yang sah tidak tercatat |
| **D14** | Penjagaan akurasi GPS | **Terima apa adanya** | Check-in **pertama** yang punya koordinat langsung mengisi. Tanpa ambang akurasi, tanpa field akurasi baru. Koordinat kira-kira benar jauh lebih berguna daripada kosong |
| **D15** | Lingkup pengisian | **NORMAL + CLOSED + outlet `PENDING_APPROVAL`** | Ketiganya mengisi. `CLOSED` ikut karena sales tetap berdiri di depan tokonya — dan §7.1 harus DITEGASKAN bahwa larangan "tidak boleh punya transaksi apa pun" tidak mencakup pengisian koordinat ini |
| **D16** | Jejak siapa yang mengisi | **Cukup dari `activities`** | **Tidak ada kolom baru** di `master.outlets`. Jejaknya sudah lengkap di activity (`checkInLat`/`checkInLng` + pelaku + waktu), tinggal dicocokkan bila ada koordinat mencurigakan |

**Yang ikut lunas bila semua ini selesai:** T-2, T-13, T-17, dan UC-S-12. T-4 dan T-12 tidak
otomatis lunas, tetapi penghalangnya hilang.

---

## 4. Batasan yang mengikat

Sumber: `CLAUDE.md`, `docs/conventions.md`, `CONTRIBUTING.md` §6.

**Cara kerja (sejak 13 Agu 2026 — deadline):**

- **Tanpa test baru**: tidak ada unit test service, slice `@WebMvcTest`, IT Postgres, maupun
  test FE. **Pengecualian yang TETAP wajib TDD: `packages/calc` dan `packages/contracts`** —
  dan ronde ini menyentuh keduanya, jadi bagian itu ditulis test-first beserta golden fixture.
- **Tanpa mock baru**: tidak ada route baru di `apps/web/src/app/api/**`, tidak ada fixture
  baru di `packages/mock`, tidak ada blok `if (env.useMock)` / `*.mock.ts` / seed baru di
  mobile. Fitur baru memakai jalur HTTP-nya langsung — konsekuensinya ia hanya jalan bila env
  terisi dan backend menyala, dan itu bentuk yang memang dipilih.
- Build backend **`mvn install -DskipTests`**; `mvn test` tidak dijalankan. Menyentuh batas
  modul/skema → jalankan **kelas itu saja**: `mvn test -Dtest=ArchitectureTest`,
  `SchemaValidationIT`, atau `SchemaBoundaryIT`.
- Gate FE tetap penuh: `pnpm lint && pnpm typecheck && pnpm test`.

**Arsitektur & data:**

- **Migrasi disunting LANGSUNG** (V005/V007/V011/V003), jangan menumpuk `V0xx` baru, lalu
  reset database. Menambah izin berarti ikut memperbarui
  `packages/constants/src/permissions.ts` **dan** hitungan `packages/mock/src/roles.test.ts`.
- Cache SQLite mobile: **edit `db/migrations/0000_init.sql` langsung**, reset lewat
  `EXPO_PUBLIC_RESET_DB=1`.
- **Controller tipis**; logika di service. Lintas modul **hanya lewat interface `-client`**;
  tidak pernah FK lintas schema (dijaga `ArchitectureTest` + `SchemaBoundaryIT`).
- Uang = **integer Rupiah**. Waktu UTC; `createdTz` dari **body**; **dokumen turunan mewarisi
  zona induknya** (invoice dari quotation, movement dari dokumen sumbernya) — jangan membaca
  zona server.
- Wire JSON **camelCase**; envelope `ApiResponse`; daftar `PageResponse`.
- Stok **hanya** lewat `StockClient`/`StockMovementService`.
- Mutasi create/payment menerima **`X-Idempotency-Key`**.
- **Setiap respons baru wajib punya skema zod di `packages/contracts`.**
- Mobile: `features/*` **dilarang saling impor** — komposisi lintas fitur dirakit di lapisan
  `app`/`src/sync`. Logika uang/integritas yang tak reversibel naik ke `core/usecases` di
  balik port (kriteria conventions §4.6). Pesan penolakan skema lewat `core/validation.ts`.
  Tipe tabel tidak boleh keluar dari `db/`.

---

## 5. Rencana bertahap — berhenti & lapor di tiap batas

### Tahap 0 — Fondasi berkas (D8, D9, D10, D11)

MinIO di compose, `PresignService` + endpoint presign, aturan pola key, validasi URL, dan
sisi mobile: penyimpanan foto lokal + unggah-sebelum-push. **Didahulukan** karena empat
dokumen di tahap berikutnya menuntut foto, dan menambalnya belakangan berarti membongkar
alur outbox yang sudah jalan.

### Tahap 1 — Kunjungan (langkah 1)

`POST /activities` + `POST /activities/{id}/complete` + `POST /activities/{id}/photos` (§7.1,
§7.2, §7.3). `serviceType`: `NORMAL` → `STARTED`; `CLOSED` → **langsung `COMPLETED`** dan
menolak transaksi apa pun. Satu outlet boleh punya beberapa activity per trip. Layar mobile:
check-in dari Rencana kunjungan (yang penanda "sudah dikunjungi"-nya sudah jalan).

**Pengisian koordinat outlet dari GPS sales (D13–D16)** — di tahap ini juga, dan ada empat hal
yang mudah salah bila dikerjakan tanpa membacanya:

1. **Penjaga "hanya bila masih kosong" hidup di modul MASTER, bukan di sales.** Sales
   mengirim koordinatnya; **master** yang memutuskan mengisi atau tidak. Kalau sales yang
   membaca-lalu-menulis, dua check-in yang hampir bersamaan bisa sama-sama membaca "kosong"
   lalu yang belakangan menimpa yang duluan — persis hal yang aturan "jangan menimpa" ini
   ada untuk mencegahnya. Operasinya **idempoten**: outlet yang koordinatnya sudah ada
   adalah **no-op**, bukan galat.
2. **`OutletClient` hari ini hanya punya method BACA** (`getOutlet`, `getOutlets`), jadi
   kontrak lintas modul bertambah **satu method tulis** yang menyatakan maksudnya —
   "isi bila masih kosong", bukan "set koordinat". Nama method yang menyatakan maksud
   menutup penyalahgunaannya sebagai jalur ubah koordinat umum. Modul sales **tidak boleh**
   menyentuh `master.outlets` langsung (dijaga `ArchitectureTest`).
3. **Sales TIDAK diberi `outlet:update`, dan itu memang tidak dibutuhkan.** Ini panggilan
   antar-modul di dalam satu proses, bukan endpoint HTTP, jadi tidak ada `@PreAuthorize` yang
   berlaku. **Jangan "memperbaikinya"** dengan memberi sales `outlet:update` — izin itu
   membuka pengubahan seluruh data outlet, jauh melampaui satu koordinat kosong.
4. **Kegagalannya ditelan, tapi jangan diam-diam**: catat di log dengan `outletId` yang jelas.
   Ini satu-satunya jejak yang akan dipunyai kalau kelak ada yang bertanya kenapa sebuah
   outlet masih tanpa koordinat padahal sudah berkali-kali dikunjungi.

### Tahap 2 — Penerbitan invoice (langkah 2)

`POST /quotations` (§8.1) + `POST /balance-stock` (§9.1). Di sinilah D2 (lokasi `OUTLET`),
D3 (`payment_term_days` → `due_date`), dan D4 (hitung ulang harga, tolak 422) mendarat.

### Tahap 3 — Pembayaran lapangan (langkah 3)

`POST /receipts` (§8.5), `tripId` **WAJIB**. Tunai + transfer (D5). **Setelah tahap ini rantai
uangnya sudah utuh dan bisa didemokan** — checkpoint terpenting di seluruh brief ini.

### Tahap 4 — Checkout + FOC (langkah 4, D6)

`POST /checkout` (§10.A.1) untuk konteks `ACTIVITY` maupun `WALK_IN`.

### Tahap 5 — Walk-in (langkah 5)

`POST /walk-in-sales`, **wajib membuat activity `kind = WALK_IN` implisit** — itulah yang
membuat owner punya satu lini masa per trip dan membuat endpoint void walk-in tak perlu.

### Tahap 6 — Swap (D12)

`POST /swaps` + `GET /swaps` (§11.5). Per item: movement **IN van** (`returnedCondition`) +
movement **OUT van** (`GOOD`), keduanya `ref_type = SWAP`, `ref_id` = swap.id. **Nol uang**,
invoice asal tak berubah. Foto wajib — kini lewat presign, bukan multipart seperti di kontrak
lama, jadi §11.5 ikut diperbarui.

---

## 6. Yang SUDAH ada dan wajib dipakai ulang (jangan buat jalur kedua)

- **`allocateFifo` + `applyPaymentStatus`** di `ReceiptServiceImpl` — matematika uang jalur
  lapangan **sudah ada di kelas yang sama**, dan aturan status invoice hidup di SATU method
  yang dipakai jalur catat maupun void. Menyalinnya berarti dua sumber untuk satu aturan.
- **`createdTz`** sudah ada di seluruh DTO request dan kolomnya di semua entity — service
  tinggal `setCreatedTz(...)`. Pola pewarisan sudah jalan di `ProductionBatchServiceImpl` /
  `StockOpnameServiceImpl` lewat `MovementCommand.createdTz`.
- **`packages/calc/price-resolver.ts`** — aturan harga efektif sudah ber-test. D4 menuntut
  aturan yang sama ditegakkan di server; pastikan keduanya tidak berselisih.
- **Kolom `activities.kind` & `service_type`**, dan `stock_movements.ref_type` yang sudah
  memuat `QUOTATION`, `RETURN`, `FOC`, `SWAP`.
- **`SalesLabeler`** (pelabelan lintas modul, SELALU batch) & **`SalesScope`** (validasi
  lingkup) di `service/support/`.
- **`ACTIVITY_PHOTO` sudah ada di `OUTBOX_PUSH_ORDER`** — jalur foto menyusul sudah punya
  tempatnya.
- **Sisi BACA sudah lengkap** (`GET /activities?tripId=`, `/invoices`, `/receipts`,
  `/receivables/aging`, `/foc-transactions`). Begitu tabelnya terisi, `/owner/receivables`,
  `/owner/trips/{id}`, dan Rencana kunjungan di mobile menyala **tanpa perubahan FE**.
- **`RECEIPT_SPANS_OTHER_INVOICES`** sudah ada di katalog error, menunggu pemakainya.

---

## 7. Yang masih harus DITANYAKAN saat tahapnya tiba

Sengaja tidak dijawab sekarang karena bentuk pastinya baru terlihat saat dikerjakan:

1. **Pola key objek di MinIO** (mis. `foc/{tripId}/{uuid}.jpg`) — D9 menuntut server menolak
   URL di luar pola ini, jadi polanya bagian dari kontrak, bukan detail implementasi.
2. **Batas ukuran & tipe berkas**, dan masa berlaku URL presign.
3. **Izin untuk endpoint presign** — menumpang izin dokumen yang memakainya, atau keluarga
   izin sendiri. Ingat: action `read` tersapu otomatis ke gudang & sales di seed V003.
4. **Nama & kode error baru** untuk penolakan harga (D4) dan URL di luar presign (D9).
5. **Tiga entity outbox baru** — `BALANCE_STOCK`, `WALK_IN_SALE`, `SWAP` belum ada di
   `outboxEntitySchema` yang **tertutup dan divalidasi sebelum enqueue**; tanpa ditambahkan,
   mutasinya secara harfiah tak bisa diantrekan. Posisinya dalam `OUTBOX_PUSH_ORDER` mengikuti
   aliran stok, dan itu perlu dipastikan bersama.
6. **Apakah `POST /activities/{id}/photos` tetap multipart** atau ikut berpindah ke presign
   (konsisten dengan FOC/receipt/swap).
7. **Termin default** untuk outlet yang sudah ada saat `payment_term_days` ditambahkan (D3).

---

## 8. Verifikasi — lewat pemakaian, bukan test

```bash
cd snack-common && mvn install && cd ..
cd aneka-snack-system && mvn install -DskipTests
DB_PORT=5433 mvn -pl snack-app spring-boot:run -Dspring-boot.run.jvmArguments="-Duser.timezone=UTC"
```

> JVM **wajib** UTC — tanpa itu aplikasi menolak boot (disengaja). Di Windows `TZ=UTC` tidak
> berpengaruh; yang berlaku `-Duser.timezone=UTC`.
> `spring-boot:run -pl snack-app` memakai jar dari `~/.m2` — **`mvn install -DskipTests` dulu**
> setiap kali modul berubah, kalau tidak endpoint baru membalas 404 sementara aplikasinya
> terlihat hidup.

Yang dibuktikan berurutan, dilaporkan apa adanya:

1. Check-in → activity `STARTED`; `serviceType = CLOSED` → langsung `COMPLETED` dan transaksi
   apa pun atasnya **ditolak**.
1b. Check-in di outlet yang koordinatnya **kosong** → koordinat outlet terisi dari GPS
   perangkat, dan **aksi "navigasi" di layar mobile berhenti mati** pada outlet itu. Check-in
   **kedua** dari titik berbeda → koordinatnya **TIDAK berubah**. Check-in tanpa GPS
   (`checkInLat` null) → outlet tetap kosong, activity tetap terbit. Berlaku juga untuk
   `serviceType = CLOSED` dan outlet `PENDING_APPROVAL`.
2. Quotation direct sale → invoice terbit ber-`IN-...`, stok van berkurang, `due_date`
   terisi dari termin outlet.
3. Kirim `unitPrice` yang menyimpang dari price code → **422**, bukan tersimpan diam-diam.
4. Quotation konsinyasi → **tidak ada** invoice; stok pindah ke lokasi `OUTLET`;
   `POST /balance-stock` menerbitkan invoice untuk qty yang laku saja, sisanya kembali ke van
   per kondisi.
5. `POST /receipts` multi-invoice → alokasi FIFO oldest-first, status `PAID`/`PARTIAL` sesuai
   sisa; transfer tanpa `evidenceUrls` hasil presign → ditolak.
6. **Foto diambil dalam keadaan pesawat**, lalu jaringan dinyalakan → foto terunggah lebih
   dulu, baru dokumennya terkirim, **tanpa duplikat** dan tanpa dokumen bertumpu pada URL yang
   belum ada isinya.
7. Kirim ulang dengan `X-Idempotency-Key` yang sama → tidak ada dokumen ganda.
8. Swap → sepasang movement per item, invoice asal **tidak berubah**, tidak ada uang bergerak.
9. `/owner/receivables` memuat barisnya; **"Kas Belum Disetor" di `/owner/dashboard` berhenti
   Rp 0**; tab Beranda mobile berhenti memajang nol dan keterangan T-2 hilang sendiri.
10. Tutup trip → `trip_closures` terbit, selisih setoran terhitung dari kuitansi LAPANGAN
    (kuitansi kantor sengaja tidak dihitung di sana).

---

## 9. Dokumen yang diperbarui saat selesai

- **`docs/TECH_DEBT.md`** — **hapus baris T-2, T-13, dan T-17** bila benar-benar habis (aturan
  berkas itu: utang yang lunas dihapus, bukan ditandai selesai), dan catat sekali di kepala
  berkas nomor mana yang hilang. Perbarui juga bagian "Layar mobile (peran SALES)".
- **`docs/DEV_TASKS.md`** — centang item modul sales, item mobile, dan item infrastruktur
  berkas; perbarui ringkasan status backend di kepala berkas.
- **`docs/USE_CASES.md`** — tabel katalog §4.4 **dan** blok rinci UC-S-06, UC-S-07,
  UC-S-09…UC-S-12, UC-S-14, UC-S-15; peta layar §9.2; legenda jumlah status §10.A **dihitung
  ulang**, jangan diwariskan.
- **`docs/API_CONTRACT.md`** — tanda **BELUM ADA** → **TERSEDIA (tanggal)**; §7.1 ditambah
  `createdTz` (D7) **dan efek samping pengisian koordinat outlet** (D13–D16) berikut
  penegasan bahwa larangan transaksi pada `serviceType = CLOSED` tidak mencakupnya;
  §7.2/§10.A.1/§11.5 disesuaikan dari multipart ke presign; endpoint presign didokumentasikan;
  kode error baru masuk katalog §16.2.
- **`docs/DB_SCHEMA.md`** — tipe lokasi `OUTLET` (D2), `payment_term_days` (D3), dan tabel
  foto yang benar-benar terpakai. **Koordinat outlet TIDAK menambah kolom** (D16) — yang
  berubah hanya siapa yang boleh mengisinya, dan itu urusan API_CONTRACT.
- **`docs/USE_CASES.md` UC-S-05** — outlet buatan lapangan kini bisa mendapat koordinatnya
  dari check-in pertama, bukan hanya dari isian saat pendaftaran.
- **`docs/FE-MOCK-CHECKLIST.md`** — bila ada klaster mock lama yang jadi bisa dihapus.
- **`README.md` / `docs/CICD.md`** — service MinIO + env barunya.
- **`CLAUDE.md`** — hanya bila lahir pola layar atau keputusan yang layak diwariskan.
- **Hapus berkas ini.**
