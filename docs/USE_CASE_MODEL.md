# Model Use Case
## Sistem Inventory & Penjualan Aneka Snack Minang

| Atribut | Nilai |
|---|---|
| **Versi** | 3.0 |
| **Tanggal** | 2 September 2026 |
| **Penulis** | Fajri Khairan Masti (NIM 02032311021) |
| **Status** | Final — **satu-satunya dokumen use case yang berlaku** |
| **Isi** | Katalog use case · Diagram use case · Spesifikasi use case · Keterlacakan |
| **Jumlah use case** | 67 (5 umum · 27 owner · 12 gudang · 23 sales) |

### Riwayat Revisi

| Versi | Tanggal | Perubahan |
|---|---|---|
| 1.0 | 11 Agu 2026 | Terbitan pertama sebagai `USE_CASES.md` — spesifikasi bergaya PDD §3.3. |
| 2.0 | 24 Agu 2026 | Disusun ulang menjadi **model use case** bergaya baku: katalog, diagram, dan spesifikasi skenario (Aksi Aktor ↔ Respons Sistem). Status modul Kunjungan Outlet diverifikasi ulang terhadap kode. |
| 3.0 | 2 Sep 2026 | **`USE_CASES.md` DILEBUR ke sini dan berkasnya dihapus.** Sejak v2.0 keduanya hidup berdampingan, dan akibatnya persis yang bisa diduga: dua dokumen yang sama-sama tampak terawat, statusnya menyimpang diam-diam (`USE_CASES.md` dihitung ulang 29 Agu dan disunting 1 Sep, berkas ini berhenti di 24 Agu), dan pembaca tak punya cara tahu mana yang berlaku. Yang dilebur: catatan naratif *mengapa* pada 11 use case, matriks keterlacakan yang lebih baru, peta layar yang lebih baru, dan catatan lingkup dokumen. **Aturan pelerainya, dipakai konsisten: bila kedua dokumen berbeda, yang menang adalah pernyataan yang TANGGALNYA lebih baru** — bukan yang lebih rapi bentuknya. Ditambah pula UC-O-18 (monitor trip berjalan) 🟡 → ✅. |

### Hubungan dengan dokumen lain

Berkas ini adalah **model use case sekaligus spesifikasinya** — apa yang bisa dilakukan
tiap aktor, digambarkan, dispesifikasikan, dan disertai alasan keputusan yang tidak
terbaca dari bentuk akhirnya. Sejak 2 Sep 2026 ia **satu-satunya** dokumen use case:
`USE_CASES.md` dilebur ke sini dan dihapus, sebab dua dokumen yang menjawab pertanyaan
yang sama hanya menunggu waktu sampai keduanya menjawab berbeda.

| Dokumen | Perannya |
|---|---|
| [PRD.md](PRD.md) | Apa yang **diinginkan** — user story (§9) & persyaratan fungsional (§10, 146 FR dalam 27 kelompok) |
| [PDD.md](PDD.md) | Bagaimana sistem **dirancang** — arsitektur, state machine, urutan interaksi |
| [API_CONTRACT.md](API_CONTRACT.md) | **Kontrak** endpoint, hak akses, kode kesalahan — sumber baris Endpoint & Skenario Gagal |
| [DB_SCHEMA.md](DB_SCHEMA.md) | Tabel & kamus data — sumber nama entitas dan enum status |
| [OWNER_FLOW.md](OWNER_FLOW.md) | **Perjalanan** Owner, layar demi layar. Berkas ini spesifikasi per use case; OWNER_FLOW urutan hari kerjanya |
| [TECH_DEBT.md](TECH_DEBT.md) | Utang teknis yang sudah terpasang di kode — baca sebelum menganggap perilaku aneh sebagai bug baru |

**Kenapa dokumen ini ada.** [PDD.md](PDD.md) §3.2 sudah memuat katalog use case, tetapi
tidak lengkap dalam dua arah: dari 23 barisnya hanya **tiga** yang punya spesifikasi penuh
(UC-14, UC-15, UC-17), dan katalognya melewatkan ±40 kapabilitas yang sudah dirancang di
PRD §10 dan API_CONTRACT — manajemen pengguna & izin peran, golongan harga, permintaan
top-up, titip barang, tukar barang, checkout + FOC, piutang, audit log, pengaturan sistem,
ekspor laporan, bulk import, notifikasi, dan sinkronisasi luring. Selain itu OWNER_FLOW
membahas Owner sampai ke layar, sementara **Warehouse dan Sales tidak punya dokumen alur
sama sekali** — dua peran yang justru memegang seluruh pergerakan barang dan uang.

**Di luar cakupan berkas ini:** rancangan layar (OWNER_FLOW & kode), skema tabel
(DB_SCHEMA), bentuk payload JSON (API_CONTRACT), dan keputusan arsitektur (PDD §2,
`architecture.md`).

### Cara membaca kolom Status

Kolom **Status** menyatakan keadaan implementasi, **bukan prioritas**. Prioritas ada di
kolom MoSCoW milik FR di PRD §10.

| Simbol | Arti |
|---|---|
| ✅ | Endpoint backend berjalan **dan** ada layar yang memakainya |
| 🟡 | Satu sisi sudah ada — endpoint tanpa layar, atau layar tanpa endpoint |
| ⏳ | Baru spesifikasi; controller/layarnya belum ditulis |

**Rekapitulasi (2 Sep 2026):** 58 ✅ · 3 🟡 · 6 ⏳. Rinciannya di §6.A.

> **Batas ketelitian yang perlu diketahui pembaca.** Status delapan use case modul
> Kunjungan Outlet (UC-S-06 … UC-S-14) diverifikasi ulang terhadap kode pada 24 Agustus
> 2026 — controller yang benar-benar ada di `snack-sales` dan layar yang benar-benar ada di
> `apps/mobile`. Rantai kunjungan selesai antara 22 dan 29 Agu 2026, UC-S-08 (pembatalan
> kunjungan) pada 1 Sep 2026, dan UC-O-18 (monitor trip) pada 2 Sep 2026 — ketiganya
> diverifikasi ke kode saat dicatat. **Selebihnya berlaku per tanggal yang tercatat di
> masing-masing baris**, dan bila sebuah baris tidak menyebut tanggal, ia diwarisi dari
> terbitan 11 Agu 2026.
>
> **Dua use case DIHAPUS 13 Agu 2026, bukan diturunkan statusnya** — dicatat di sini supaya
> nomor yang hilang tidak dikira terlewat. **UC-W-08** (Kelola Produk & Outlet oleh gudang):
> menu gudang tak pernah memuat Produk/Kategori/Outlet, dan shell `(owner)` menuntut
> `dashboard:view_owner` yang gudang tak punya, sehingga izinnya tak bisa dipakai dari mana
> pun; izinnya **ikut dicabut** (V003 §9.2) dan PRD FR-MD-02 diamandemen jadi Owner-saja.
> **UC-O-27** (Bulk Import): di luar cakupan sejak 8 Agu 2026 — backend hanya punya entity
> `BulkImport`, tanpa controller, service, maupun endpoint.

---

## Daftar Isi

1. [Aktor](#1-aktor)
2. [Katalog Use Case](#2-katalog-use-case)
3. [Diagram Use Case](#3-diagram-use-case)
4. [Spesifikasi Use Case](#4-spesifikasi-use-case)
5. [Keterlacakan](#5-keterlacakan)
6. [Lampiran](#6-lampiran)

---

## 1. Aktor

| Aktor | Kode Peran | Platform | Jumlah Hak Akses | Tanggung Jawab |
|---|---|---|---|---|
| **Owner** | `OWNER` | Web | 64 (seluruh katalog) | Menetapkan data induk & harga, menyetujui outlet, menjadwalkan dan menutup trip, membatalkan pembayaran yang salah catat, membaca seluruh laporan |
| **Warehouse Staff** | `WAREHOUSE_STAFF` | Web | 17 | Mencatat produksi, memuat van, mengirim cargo, melakukan opname, menanggapi permintaan top-up. Data induk **baca-saja** |
| **Sales Staff** | `SALES_STAFF` | Mobile | 26 | Menjalankan trip: kunjungan outlet, penjualan, penagihan, logistik lapangan, dan biaya — seluruhnya *offline-first* |

> Ketiga jumlah hak akses dicocokkan ke seed V003 pada 14 Agu 2026 dan dijaga
> `roles.test.ts`. Owner = seluruh katalog, ditegakkan sapuan penutup di akhir V003 —
> sapuan pertamanya hanya menyentuh izin yang sudah ada saat itu, sehingga izin yang lahir
> belakangan (`trip:read_own`) sempat betul-betul luput.

**Aturan platform.** Sejak 11 Agu 2026 login menolak kombinasi peran × platform yang tidak
sesuai dengan **403 `AUTH_PLATFORM_NOT_ALLOWED`** (API_CONTRACT §2.1). Alasannya sederhana:
aplikasinya memang tidak ada. Layar owner dan gudang dirancang untuk layar lebar dan tidak
punya padanan mobile; alur sales seluruhnya *offline-first* dan web tidak punya navigasi
untuk peran itu. Sebelum aturan ini, sales yang login di web **berhasil** membuat sesi lalu
mendarat di `/403` — sesi sah, layar kosong, tanpa satu pun kalimat yang menjelaskan bahwa
ia membuka aplikasi yang salah.

**Gating antarmuka memakai hak akses granular** (`resource:action`), bukan nama peran. Nama
peran hanya menentukan platform yang boleh dipakai login.

---

## 2. Katalog Use Case

### 2.1 UC-G — Use Case Umum (5)

Dipakai ketiga aktor dengan alur yang sama — **kecuali UC-G-04**, yang sejak 2 Sep 2026
menjadi milik Owner semata (lihat spesifikasinya di §5).

| Kode | Nama | Aktor | Kelompok FR | Hak Akses | Status |
|---|---|---|---|---|---|
| UC-G-01 | Login | Semua | FR-AUTH-01, FR-RBAC-06 | — (publik) | ✅ |
| UC-G-02 | Perpanjang Sesi | Sales | FR-AUTH-02 | — (refresh token) | ✅ |
| UC-G-03 | Logout | Semua | FR-AUTH-04 | (terautentikasi) | ✅ |
| UC-G-04 | Ganti Password Sendiri | Owner | FR-AUTH-03 | (terautentikasi) | ✅ |
| UC-G-05 | Lihat Notifikasi In-App | Semua | FR-NOTIF-* | `notification:read` | ⏳ |

### 2.2 UC-O — Use Case Owner (27)

| Kode | Nama | Kelompok FR | Hak Akses | Status |
|---|---|---|---|---|
| UC-O-01 | Lihat Dashboard Owner | FR-DASH-01 | `dashboard:view_owner` | ✅ |
| UC-O-02 | Kelola Kategori Produk | FR-MD-01 | `category:create/update/delete` | ✅ |
| UC-O-03 | Kelola Produk | FR-MD-02 | `product:*` | ✅ |
| UC-O-04 | Aktifkan / Nonaktifkan Produk | FR-MD-02 | `product:update` | ✅ |
| UC-O-05 | Kelola Outlet | FR-MD-03 | `outlet:create/update/delete` | ✅ |
| UC-O-06 | ~~Approve Outlet Baru~~ | FR-MD-04 | — | 🚫 DICABUT 2 Sep 2026 |
| UC-O-07 | ~~Reject Outlet Baru~~ | FR-MD-04 | — | 🚫 DICABUT 2 Sep 2026 |
| UC-O-08 | Kelola Golongan Harga | FR-PRICE-01 | `price_code:*` | ✅ |
| UC-O-09 | Susun Isi Golongan Harga | FR-PRICE-02 | `price_code:update` | ✅ |
| UC-O-10 | Kelola Rute | FR-MD-05 | `route:*` | ✅ |
| UC-O-11 | Susun Urutan Outlet dalam Rute | FR-MD-05 | `route:update` | ✅ |
| UC-O-12 | Kelola Pengguna | FR-MD-06 | `user:manage` | ✅ |
| UC-O-13 | Reset Password Pengguna | FR-MD-06 | `user:manage` | ✅ |
| UC-O-14 | Atur Izin Role | FR-RBAC-03 | `user:manage` | ✅ |
| UC-O-15 | Lihat Detail & Riwayat Outlet | FR-AR-01 | `outlet:read` + `invoice:read` | ✅ |
| UC-O-16 | Buat Trip | FR-TRIP-01 | `trip:create` (baca: `trip:read`) | ✅ |
| UC-O-17 | Tutup Trip & Rekonsiliasi Setoran | FR-TRIP-03 | `trip:close` | ✅ |
| UC-O-18 | Monitor Trip Aktif | FR-TRIPMON-* | `activity:read` (a: lini masa kunjungan) + `trip:read` (b: peta & penyegaran) | ✅ |
| UC-O-20 | Pantau Piutang & Umur Utang | FR-AR-02…04 | `invoice:read` | ✅ |
| UC-O-21 | Lihat Forecast & Saran Reorder | FR-FCST-* | `forecast:view` | ✅ |
| UC-O-22 | Lihat Laporan FOC | FR-FOC-08 | `report:export` (halaman) + `activity:read` (data) | ✅ |
| UC-O-23 | Lihat Performance per Sales | FR-PERF-* | `performance:view` | ✅ |
| UC-O-24 | Lihat Audit Log | FR-AUDIT-* | `audit_log:view` | ✅ |
| UC-O-25 | Kelola Pengaturan Sistem | FR-SET-* | `settings:read/manage` | ✅ |
| UC-O-26 | Export Laporan | FR-EXPORT-* | `report:export` | ✅ |
| UC-O-28 | Batalkan Pembayaran (Void Receipt) | FR-PAY-09, FR-PAY-10 | `receipt:void` | ✅ |
| UC-O-29 | Catat Pembayaran Masuk Rekening Owner | FR-PAY-*, FR-AR-* | `receipt:create_office` | ✅ |

> **UC-O-19 dan UC-O-27 tidak ada.** Nomor tidak pernah diurutkan ulang karena dirujuk
> matriks keterlacakan dan berkas lain. UC-O-27 (Bulk Import) dihapus dari cakupan 8 Agu 2026.

### 2.3 UC-W — Use Case Warehouse Staff (12)

| Kode | Nama | Kelompok FR | Hak Akses | Status |
|---|---|---|---|---|
| UC-W-01 | Lihat Dashboard Gudang | FR-DASH-02 | `dashboard:view_warehouse` | ✅ |
| UC-W-02 | Catat Batch Produksi | FR-PROD-01 | `production_batch:create` | ✅ |
| UC-W-03 | Catat Pergerakan Stok Manual | FR-WH-01 | `stock:movement` | ✅ |
| UC-W-04 | Lihat Saldo Stok per Lokasi & Kondisi | FR-WH-02 | `stock:view` | ✅ |
| UC-W-05 | Pantau Produk Stok Menipis | FR-WH-04 | `stock:view` | ✅ |
| UC-W-06 | Stock Opname Gudang | FR-WH-03 | `stock:opname` | ✅ |
| UC-W-07 | Lihat Riwayat Pergerakan & Opname | FR-WH-01, FR-WH-03 | `stock:view` | ✅ |
| UC-W-09 | Muat Van H-1 (Van Loading) | FR-TRIP-02 | `van_loading:create` | ✅ |
| UC-W-10 | Opname Van Akhir Trip | FR-WH-03 | `stock:opname` | ✅ |
| UC-W-11 | Kembalikan Sisa Stok Van ke Gudang | FR-TRIP-03 | `stock:movement` | ✅ |
| UC-W-12 | Kirim Cargo ke Titik Rute | FR-CARGO-01 | `cargo:create` | ✅ |
| UC-W-13 | Tanggapi Permintaan Top-up | FR-TOPUP-02 | `topup:fulfill` | ✅ |

> **UC-W-08 dihapus 13 Agu 2026**, bukan diturunkan statusnya: gudang tidak punya layar data
> induk dan tidak akan punya. Hak akses `product/category/outlet:create/update` ikut dicabut.

### 2.4 UC-S — Use Case Sales Staff (23)

| Kode | Nama | Kelompok FR | Hak Akses | Status |
|---|---|---|---|---|
| UC-S-01 | Lihat Katalog Produk & Harga Outlet | FR-OFFLINE-01 | `product:read` | ✅ |
| UC-S-02 | Tarik Data Sinkronisasi (Pull) | FR-OFFLINE-02 | (terautentikasi) | ✅ |
| UC-S-03 | Bekerja Offline & Kirim Antrian Outbox | FR-OFFLINE-03, 04 | (per endpoint) | ✅ |
| UC-S-04 | Lihat Dashboard Sales | FR-DASH-03 | `dashboard:view_sales` | ✅ |
| UC-S-05 | Daftarkan Outlet Baru dari Lapangan | FR-MD-04 | `outlet:create` | ✅ |
| UC-S-06 | Check-in Outlet | FR-ACT-01a, 01d | `activity:create` | ✅ |
| UC-S-07 | Unggah Foto Bukti Kunjungan | FR-ACT-02 | `activity:create` + `file:upload` | ✅ |
| UC-S-08 | Batalkan Kunjungan | FR-ACT-03 | `activity:cancel` | ✅ |
| UC-S-09 | Balance Stock + Auto-Invoice | FR-BAL-* | `balance_stock:create` (baca: `balance_stock:read`) | ✅ |
| UC-S-10 | Stock In Slip | FR-SALES-01…04 | `quotation:create` | ✅ |
| UC-S-11 | Terima Pembayaran Multi-Invoice | FR-PAY-* | `receipt:create` | ✅ |
| UC-S-12 | Tukar Barang (Swap) | FR-SWAP-01 | `swap:create` | ✅ |
| UC-S-14 | Checkout Kunjungan + FOC | FR-CHK-*, FR-FOC-* | `activity:create` | ✅ |
| UC-S-15 | Walk-in Sale | FR-SALES-06 | `activity:create` + `quotation:create` + `receipt:create` | ✅ |
| UC-S-16 | Catat Biaya Trip | FR-EXP-* | `expense:create` (baca: `expense:read`) | ✅ |
| UC-S-17 | Ajukan Permintaan Top-up | FR-TOPUP-01 | `topup:create` | ✅ |
| UC-S-18 | Ambil Cargo di Loket | FR-CARGO-02 | `cargo:pickup` (baca: `cargo:read_own`) | ✅ |
| UC-S-19 | Titip Barang | FR-CARGO-03 | `titip:create` (baca: `titip:read`) | ✅ |
| UC-S-20 | Ambil Barang Titipan | FR-CARGO-04 | `titip:pickup` | ✅ |
| UC-S-21 | Cetak Struk Thermal | FR-PRINT-* | — (lokal, tanpa server) | ⏳ |
| UC-S-22 | Lihat Piutang & Invoice Outlet | FR-AR-01 | `invoice:read` | ✅ |
| UC-S-23 | Lihat Sisa Muatan Van | FR-WH-02 | `stock:view` | ✅ |
| UC-S-24 | Lihat Trip yang Sedang Dijalani | FR-TRIP-* | `trip:read_own` | ✅ |

> **UC-S-13 tidak ada** — nomornya tidak pernah dipakai.

---

## 3. Diagram Use Case

Diagram dipecah per aktor. Satu diagram berisi 67 simpul akan menjadi gambar yang tidak bisa
dipakai siapa pun.

### Gambar 3.1 — Use Case Owner

```mermaid
flowchart LR
    Owner(("Owner"))

    subgraph MD["Data Induk"]
        O02(["UC-O-02 Kelola Kategori"])
        O03(["UC-O-03 Kelola Produk"])
        O04(["UC-O-04 Aktif/Nonaktif Produk"])
        O05(["UC-O-05 Kelola Outlet"])
        O08(["UC-O-08 Kelola Golongan Harga"])
        O09(["UC-O-09 Susun Isi Golongan Harga"])
        O10(["UC-O-10 Kelola Rute"])
        O11(["UC-O-11 Susun Urutan Outlet"])
        O12(["UC-O-12 Kelola Pengguna"])
        O13(["UC-O-13 Reset Password"])
        O14(["UC-O-14 Atur Izin Role"])
    end

    subgraph OPS["Operasional"]
        O15(["UC-O-15 Detail & Riwayat Outlet"])
        O16(["UC-O-16 Buat Trip"])
        O17(["UC-O-17 Tutup Trip"])
        O18(["UC-O-18 Monitor Trip Aktif"])
        O20(["UC-O-20 Pantau Piutang"])
        O28(["UC-O-28 Void Receipt"])
        O29(["UC-O-29 Pembayaran ke Rekening Owner"])
    end

    subgraph LAP["Laporan & Sistem"]
        O01(["UC-O-01 Dashboard Owner"])
        O21(["UC-O-21 Forecast & Reorder"])
        O22(["UC-O-22 Laporan FOC"])
        O23(["UC-O-23 Performance per Sales"])
        O24(["UC-O-24 Audit Log"])
        O25(["UC-O-25 Pengaturan Sistem"])
        O26(["UC-O-26 Export Laporan"])
    end

    Owner --> MD
    Owner --> OPS
    Owner --> LAP
```

### Gambar 3.2 — Use Case Warehouse Staff

```mermaid
flowchart LR
    WH(("Warehouse Staff"))

    subgraph GD["Stok Gudang"]
        W02(["UC-W-02 Batch Produksi"])
        W03(["UC-W-03 Pergerakan Stok Manual"])
        W04(["UC-W-04 Saldo per Lokasi & Kondisi"])
        W05(["UC-W-05 Produk Stok Menipis"])
        W06(["UC-W-06 Opname Gudang"])
        W07(["UC-W-07 Riwayat Pergerakan"])
    end

    subgraph DS["Distribusi"]
        W09(["UC-W-09 Muat Van H-1"])
        W10(["UC-W-10 Opname Van Akhir Trip"])
        W11(["UC-W-11 Kembalikan Sisa Van"])
        W12(["UC-W-12 Kirim Cargo"])
        W13(["UC-W-13 Tanggapi Top-up"])
    end

    WH --> GD
    WH --> DS
    WH --> W01(["UC-W-01 Dashboard Gudang"])
```

### Gambar 3.3 — Use Case Sales Staff

```mermaid
flowchart LR
    Sales(("Sales Staff"))

    subgraph KJ["Kunjungan Outlet"]
        S06(["UC-S-06 Check-in Outlet"])
        S07(["UC-S-07 Foto Bukti Kunjungan"])
        S08(["UC-S-08 Batalkan Kunjungan"])
        S09(["UC-S-09 Balance Stock"])
        S10(["UC-S-10 Stock In Slip"])
        S11(["UC-S-11 Terima Pembayaran"])
        S12(["UC-S-12 Tukar Barang"])
        S14(["UC-S-14 Checkout + FOC"])
    end

    subgraph LG["Logistik Lapangan"]
        S16(["UC-S-16 Catat Biaya Trip"])
        S17(["UC-S-17 Ajukan Top-up"])
        S18(["UC-S-18 Ambil Cargo"])
        S19(["UC-S-19 Titip Barang"])
        S20(["UC-S-20 Ambil Titipan"])
        S23(["UC-S-23 Sisa Muatan Van"])
        S24(["UC-S-24 Trip Berjalan"])
    end

    subgraph LN["Data & Lainnya"]
        S01(["UC-S-01 Katalog & Harga"])
        S02(["UC-S-02 Tarik Sinkronisasi"])
        S03(["UC-S-03 Antrian Outbox"])
        S04(["UC-S-04 Dashboard Sales"])
        S05(["UC-S-05 Daftarkan Outlet Baru"])
        S15(["UC-S-15 Walk-in Sale"])
        S21(["UC-S-21 Cetak Struk"])
        S22(["UC-S-22 Piutang Outlet"])
    end

    Sales --> KJ
    Sales --> LG
    Sales --> LN
```

> **Trip tidak muncul sebagai use case sales.** Sales *menjalankan* trip, tetapi yang membuat
> (UC-O-16) dan menutupnya (UC-O-17) adalah Owner.

### Gambar 3.4 — Use Case Umum

```mermaid
flowchart LR
    Owner(("Owner"))
    WH(("Warehouse Staff"))
    Sales(("Sales Staff"))

    G01(["UC-G-01 Login"])
    G02(["UC-G-02 Perpanjang Sesi"])
    G03(["UC-G-03 Logout"])
    G04(["UC-G-04 Ganti Password Sendiri"])
    G05(["UC-G-05 Notifikasi In-App"])

    Owner --> G01 & G03 & G04 & G05
    WH --> G01 & G03 & G05
    Sales --> G01 & G02 & G03 & G05
```

> **UC-G-04 hanya bertaut ke Owner.** Password gudang dan sales diganti oleh Owner lewat
> UC-O-13; keduanya tidak punya jalur mengganti password sendiri.

### Gambar 3.5 — Rangkaian Kunjungan Outlet

Kunjungan outlet bukan satu use case melainkan **rangkaian** yang urutannya tetap. Diagram di
bawah menggambarkan urutan itu beserta layar yang mewujudkannya di aplikasi mobile.

```mermaid
flowchart TD
    A["Rencana Kunjungan<br/>daftar outlet pada rute trip"]
    B{"Keadaan kunjungan<br/>di outlet ini"}
    C["Layar Kunjungan<br/>detail outlet + riwayat"]
    D["UC-S-06 Check-in<br/>hasil kunjungan, foto, catatan"]
    E{"Hasil kunjungan"}
    F["UC-S-09 Balance Stock<br/>hitung sisa titipan"]
    G["UC-S-12 Swap<br/>tukar barang yang sudah tertagih"]
    H["UC-S-10 Stock In Slip<br/>serahkan barang"]
    I["UC-S-11 Pembayaran"]
    J["UC-S-14 Checkout + FOC"]

    A -->|ketuk baris outlet| B
    B -->|belum ada kunjungan| D
    B -->|sedang berjalan| K["langkah terakhir<br/>yang tercatat"]
    B -->|selesai / tutup| C
    C -->|Mulai kunjungan| D
    D --> E
    E -->|Toko tutup| C
    E -->|Toko buka| F
    F --> G
    G --> H
    H --> I
    I --> J
    J --> C
```

**Tiga aturan yang membentuk rangkaian ini:**

1. **Rangkaian, bukan papan menu.** Setelah satu langkah dikirim, layar berikutnya dibuka
   sendiri. Sales tidak memilih pekerjaan berikutnya — urutannya memang sudah pasti.
2. **Langkah yang syaratnya tak terpenuhi HILANG dari bilah langkah**, bukan dipajang mati.
   Outlet tanpa titipan sebelumnya tidak punya langkah Balance Stock.
3. **Dokumen yang sudah tercatat mengunci isiannya.** Begitu slip atau hitungan balance
   masuk antrean, layar isian berubah menjadi baca-saja; koreksi dilakukan dari kantor,
   bukan dengan mengirim ulang.

Keenam langkahnya **sudah dibangun seluruhnya** (22–29 Agu 2026): Swap menyusul terakhir, dan
dengan itu tak ada lagi langkah yang digambar putus-putus — kunjungan `NORMAL` bisa dijalankan
dari check-in sampai ditutup tanpa menyentuh REST client mana pun.

Dua di antara keenamnya OPSIONAL dan hilang bila tak punya pekerjaan: **Balance Stock** (outlet
tanpa slip terbuka) dan **Swap** (outlet yang belum pernah menerima satu pun slip). **Pembayaran**
pun hilang bila tak ada tagihan beredar. Pada rangkaian WALK-IN, Balance Stock dan Swap absen
seluruhnya — pembeli perorangan tak punya rak yang akan dihitung maupun ditukar isinya.

---

## 4. Spesifikasi Use Case

Tiap use case ditulis dalam tiga bagian: **tabel identifikasi**, **skenario utama** (aksi
aktor berpasangan dengan respons sistem), lalu **skenario alternatif** (jalur sah yang
berbeda) dan **skenario gagal** (yang ditolak, beserta kode kesalahan dari
[API_CONTRACT.md](API_CONTRACT.md) §16.2).

### 4.1 UC-G — Use Case Umum

#### UC-G-01 — Login

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-G-01 |
| **Nama** | Login |
| **Aktor Utama** | Owner, Warehouse Staff, Sales Staff |
| **Deskripsi** | Membuktikan identitas pengguna dan menerbitkan sesi yang sesuai platformnya. |
| **Pemicu** | Pengguna membuka aplikasi dan belum punya sesi aktif. |
| **Prakondisi** | 1. Akun terdaftar dan berstatus aktif.<br/>2. Pengguna memakai aplikasi yang sesuai perannya. |
| **Pascakondisi** | 1. WEB: sesi opaque tersimpan di Redis; browser menerima cookie `asnack_sid` (HttpOnly) — JWT tidak pernah sampai ke browser.<br/>2. MOBILE: access token (TTL 1 jam) dan refresh token (TTL 30 hari) diterima di badan respons.<br/>3. `lastLoginAt` tercatat. |
| **Hak Akses** | — (endpoint publik) |
| **Endpoint** | `POST /auth/login` (§2.1) |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Mengisi email dan password. | Menampilkan formulir login. |
| 2 | Menekan Masuk. | Mengirim `POST /auth/login` beserta `platform` (`WEB` atau `MOBILE`). |
| 3 | — | Mencari pengguna berdasarkan email, menyaring yang nonaktif dan terhapus. |
| 4 | — | Mencocokkan password dengan hash BCrypt. |
| 5 | — | Memeriksa apakah peran pengguna boleh memakai platform yang dikirim. |
| 6 | — | Mencatat `lastLoginAt` dan menerbitkan token. |
| 7 | — | Bila `platform = WEB`: menyimpan JWT di Redis, membalas cookie `asnack_sid`, dan menghapus field token dari badan respons. |
| 8 | — | Menyimpan sesi dan mengarahkan ke dashboard sesuai hak aksesnya. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | `rememberMe` dicentang (WEB) | Cookie dibuat persisten (`Max-Age` 30 hari) alih-alih session cookie yang hilang saat browser ditutup. |
| A2 | Aplikasi mobile dibuka tanpa sinyal | Memakai kredensial tersimpan dari sesi sebelumnya dan bekerja dari cache SQLite. Login pertama kali wajib daring. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Email/password salah, akun nonaktif, atau akun terhapus | **401 `AUTH_INVALID_CREDENTIALS`** untuk keempat sebab dengan pesan yang sama persis — pesan berbeda akan membocorkan email mana yang terdaftar. |
| E2 | Peran tidak boleh memakai platform itu | **403 `AUTH_PLATFORM_NOT_ALLOWED`**. Diperiksa sesudah password lolos: bila dibalik, beda pesan menjadi orakel yang memetakan peran tiap email. |
| E3 | `platform` tidak dikirim | **400 `VALIDATION_FAILED`** dengan pesan menempel di field `platform`. |

#### UC-G-02 — Perpanjang Sesi

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-G-02 |
| **Nama** | Perpanjang Sesi (Refresh Token) |
| **Aktor Utama** | Sales Staff (mobile) |
| **Deskripsi** | Menjaga sesi sales tetap hidup sepanjang trip tanpa login ulang tiap hari. |
| **Pemicu** | Access token kedaluwarsa saat aplikasi memanggil endpoint mana pun. |
| **Prakondisi** | Refresh token masih tersimpan dan belum dicabut. |
| **Pascakondisi** | 1. Access token baru terbit.<br/>2. Refresh token dirotasi — yang lama tidak berlaku lagi. |
| **Hak Akses** | — |
| **Endpoint** | `POST /auth/refresh` (§2.2) — MOBILE saja |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | — | Interceptor HTTP menangkap 401 dari permintaan mana pun. |
| 2 | — | Memanggil `POST /auth/refresh` dengan refresh token. |
| 3 | — | Memvalidasi hash token terhadap Redis, menerbitkan pasangan token baru, membuang yang lama. |
| 4 | — | Mengulang permintaan yang tadi gagal dengan token baru. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Beberapa permintaan gagal bersamaan | Refresh dijalankan *single-flight*: hanya satu panggilan yang berjalan, sisanya menunggu hasilnya. Tanpa ini rotasi token berlomba dan saling membatalkan. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Refresh token tidak sah atau sudah dirotasi | **401 `AUTH_REFRESH_INVALID`**. Aplikasi menghapus sesi lokal dan mengarahkan ke layar login. Data yang belum terkirim tetap di outbox. |

#### UC-G-03 — Logout

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-G-03 |
| **Nama** | Logout |
| **Aktor Utama** | Owner, Warehouse Staff, Sales Staff |
| **Deskripsi** | Mengakhiri sesi di sisi server, bukan sekadar menghapus token di klien. |
| **Pemicu** | Pengguna menekan Keluar. |
| **Prakondisi** | Pengguna sedang login. |
| **Pascakondisi** | 1. WEB: sesi dihapus dari Redis, cookie `asnack_sid` dikosongkan.<br/>2. MOBILE: refresh token dicabut.<br/>3. Token lama tidak bisa dipakai lagi meski disalin. |
| **Hak Akses** | (terautentikasi) |
| **Endpoint** | `POST /auth/logout` (§2.4) |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Menekan Keluar. | Memanggil `POST /auth/logout`. |
| 2 | — | Menghapus sesi atau mencabut refresh token. |
| 3 | — | Membersihkan state lokal dan mengarahkan ke layar login. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Logout mobile dengan outbox belum kosong | Aplikasi memperingatkan bahwa masih ada transaksi yang belum terkirim. Data outbox tidak dihapus — menghapusnya berarti menghilangkan penjualan yang sudah terjadi. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Jaringan mati saat logout | Sesi lokal tetap dibersihkan agar perangkat tidak tertinggal dalam keadaan login. Sesi server kedaluwarsa sendiri lewat TTL. |

#### UC-G-04 — Ganti Password Sendiri

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-G-04 |
| **Nama** | Ganti Password Sendiri |
| **Aktor Utama** | Owner |
| **Deskripsi** | Mengganti password milik sendiri dengan membuktikan tahu password lamanya. |
| **Pemicu** | Owner membuka `/owner/users`, menemukan barisnya sendiri, dan memilih "Ganti password saya". |
| **Prakondisi** | Owner sedang login dan tahu password lamanya. |
| **Pascakondisi** | 1. Password baru berlaku.<br/>2. Sesi lain milik pengguna itu terputus. |
| **Hak Akses** | (terautentikasi, tanpa hak akses khusus) |
| **Endpoint** | `POST /auth/change-password` (§4.1) |
| **Status** | ✅ — endpoint berjalan dan dipakai `change-my-password-dialog` di `/owner/users` |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka `/owner/users`, memilih "Ganti password saya" pada barisnya sendiri. | Menampilkan dialog tersendiri, terpisah dari panel Ubah. |
| 2 | Mengisi password lama dan password baru, diketik dua kali. | Memvalidasi kedua isian password baru sama. |
| 3 | Menekan Simpan. | Memanggil `POST /auth/change-password`. |
| 4 | — | Memverifikasi password lama, menyimpan hash baru, memutus sesi lain. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Yang diganti password orang lain | Bukan use case ini melainkan UC-O-13, wewenang Owner (`user:manage`), dan tidak menuntut password lama karena owner memang tidak tahu password stafnya. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Password lama salah | **401 `AUTH_INVALID_CREDENTIALS`** — kode yang sama dengan login gagal; keduanya berarti "yang Anda ketik tidak cocok". |
| E2 | Password baru tidak memenuhi syarat panjang | **400 `VALIDATION_FAILED`** dengan pesan menempel di field-nya. |

> **Dua hal berbeda yang mudah tertukar.** Mengganti password **orang lain** adalah wewenang
> Owner semata (`user:manage`, UC-O-13); ia tidak menuntut password lama karena owner memang
> tidak tahu password stafnya. Use case ini adalah yang **sebaliknya**: mengganti password
> sendiri, dan justru **wajib** menyertakan password lama — tanpa pemeriksaan itu, sesi yang
> dicuri bisa mengganti password lalu mengunci pemilik aslinya keluar, kebalikan dari gunanya
> fitur ini.
>
> Karena itu keduanya bukan hak akses yang sama dan tidak saling menggantikan: endpoint ini
> tetap TIDAK menuntut `user:manage`, dan pemeriksaan password lamanya tetap wajib.
>
> **Yang menyempit 2 Sep 2026 adalah AKTORNYA, bukan gerbangnya.** Keputusan pemilik proyek:
> di operasi Aneka Snack yang mengganti password adalah Owner — password gudang dan sales
> diganti Owner lewat UC-O-13 (reset, tanpa password lama). Karena itu use case ini berhenti
> menjadi "milik semua aktor" dan **tidak menunggu layar mobile maupun layar profil gudang**;
> rencana menaruhnya di tab Profil sales DICABUT. Konsekuensi yang diterima sadar: gudang &
> sales yang mencurigai passwordnya bocor tidak bisa mengamankan akunnya sendiri melainkan
> harus meminta Owner, dan Owner akan mengetahui password barunya. Itu diterima karena
> jumlah stafnya kecil dan Owner memang orang yang membagikan password awalnya.

#### UC-G-05 — Lihat Notifikasi In-App

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-G-05 |
| **Nama** | Lihat Notifikasi In-App |
| **Aktor Utama** | Owner (penuh), Warehouse Staff & Sales Staff (subset) |
| **Deskripsi** | Mendatangkan pekerjaan yang menunggu ke hadapan pengguna, alih-alih menuntutnya memeriksa tiap menu satu per satu. |
| **Pemicu** | Pengguna membuka aplikasi, atau polling berkala. |
| **Prakondisi** | Pengguna login dan punya `notification:read`. |
| **Pascakondisi** | Notifikasi yang dibaca ditandai `isRead`. |
| **Hak Akses** | `notification:read` (baca), `notification:manage` (tandai terbaca) |
| **Endpoint** | `GET /notifications`, `PATCH /notifications/{id}` — belum ada |
| **Status** | ⏳ — modul `snack-notification` baru sampai entity |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | — | Memanggil `GET /notifications`, mendukung ETag sehingga membalas 304 bila tak berubah. |
| 2 | — | Lonceng menampilkan jumlah yang belum dibaca. |
| 3 | Membuka daftar dan menekan satu baris. | Menandainya terbaca. |
| 4 | — | Mengarahkan ke layar yang bersangkutan. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Jenis notifikasi berbeda per peran | Owner menerima `OUTLET_PENDING`, `OVERDUE_RECEIVABLE`, `LOW_STOCK`. Gudang menerima `LOW_STOCK` dan `TOPUP_PENDING`. Sales menerima `TRIP_SYNC_ERROR` miliknya sendiri. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Gagal memuat | Lonceng disembunyikan, bukan menampilkan angka 0. Angka 0 yang keliru menyatakan "tidak ada pekerjaan menunggu" padahal belum tentu. |

---

### 4.2 UC-O — Use Case Owner

#### UC-O-01 — Lihat Dashboard Owner

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-O-01 |
| **Nama** | Lihat Dashboard Owner |
| **Aktor Utama** | Owner |
| **Deskripsi** | Mengetahui performa bisnis hari ini atau bulan ini dalam satu layar, tanpa menanyai staf satu per satu. |
| **Pemicu** | Owner login, atau menekan menu Dashboard. |
| **Prakondisi** | Owner punya `dashboard:view_owner`. |
| **Pascakondisi** | Tidak ada perubahan data — murni baca. |
| **Hak Akses** | `dashboard:view_owner` |
| **Endpoint** | `GET /dashboard/owner` (§14.1) |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Memilih periode: hari ini, 7 hari, 30 hari, atau bulan ini. | Menyimpan pilihan periode di URL. |
| 2 | — | Merakit satu respons berisi total penjualan beserta perbandingan periode sebelumnya, piutang beredar, kas di tangan, trip aktif, lima produk teratas, tren penjualan 30 hari, produk stok menipis, dan pesanan terbaru. |
| 3 | — | Menampilkan KPI, grafik tren, dan daftar ringkas. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Periode diganti | Periode disimpan di URL (`?period=`), bukan state komponen, sehingga layar bisa ditautkan dan disegarkan tanpa kehilangan pilihan. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Sebagian sumber gagal dimuat | Kartu yang gagal tetap dirender dengan tanda "—"; kartu tidak dihilangkan. Kartu yang hilang terbaca sebagai "angkanya nol", padahal artinya "belum diketahui". |
| E2 | Seluruh respons gagal | Layar memakai panel gagal-muat; pesan dipetakan dari katalog kode kesalahan §16.2, bukan pesan mentah server. |

#### UC-O-02 — Kelola Kategori Produk

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-O-02 |
| **Nama** | Kelola Kategori Produk |
| **Aktor Utama** | Owner |
| **Deskripsi** | Mengelompokkan produk sekaligus menetapkan `skuPrefix` yang menjadi dasar SKU otomatis. |
| **Pemicu** | Owner membuka menu Kategori. |
| **Prakondisi** | Owner punya `product:read` untuk melihat dan `product:create/update/delete` untuk mengubah. |
| **Pascakondisi** | 1. Kategori tersimpan.<br/>2. `skuPrefix`-nya dipakai produk baru (mis. `KRP` → `KRP-0019`).<br/>3. Versi cache data induk dinaikkan. |
| **Hak Akses** | `product:read` / `create` / `update` / `delete` |
| **Endpoint** | `GET\|POST /categories`, `GET\|PUT\|DELETE /categories/{id}` (§4.3) |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka Kategori, mencari atau menyaring. | Menyimpan kata kunci dan saringan di URL, lalu menampilkan daftar. |
| 2 | Menekan Tambah. | Membuka panel geser berisi isian nama dan `skuPrefix`. |
| 3 | Mengisi lalu menekan Simpan. | Menyimpan kategori dan menyegarkan daftar. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Mengubah kategori | Panel yang sama terisi nilai lama. `skuPrefix` yang berubah tidak menomori ulang produk yang sudah ada — SKU adalah identitas, bukan turunan. |
| A2 | Menghapus kategori | Penghapusan lunak, dan hanya lewat dialog konsekuensi yang menyebut berapa produk memakainya. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Nama kategori kembar | **409 `DUPLICATE_RESOURCE`**. |
| E2 | Kategori masih dipakai produk | Server menolak; dialog menyebut jumlahnya, bukan sekadar "gagal". |

#### UC-O-03 — Kelola Produk

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-O-03 |
| **Nama** | Kelola Produk |
| **Aktor Utama** | Owner |
| **Deskripsi** | Memelihara katalog produk beserta harga dasar dan ambang stok menipisnya. |
| **Pemicu** | Owner membuka menu Produk. |
| **Prakondisi** | Minimal satu kategori sudah ada, sebab SKU diturunkan dari `skuPrefix`-nya. |
| **Pascakondisi** | 1. Produk tersimpan dengan SKU otomatis.<br/>2. `basePrice` menjadi harga jatuh-balik bagi outlet yang tak punya baris di golongan harga.<br/>3. `lowStockThreshold` menjadi dasar peringatan stok menipis. |
| **Hak Akses** | `product:read` / `create` / `update` / `delete` |
| **Endpoint** | `GET\|POST /products`, `GET\|PUT\|DELETE /products/{id}` (§4.4) |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka Produk. | Menampilkan daftar padat dengan pencarian dan penyaringan di URL. |
| 2 | Menekan Tambah. | Membuka panel geser: nama, kategori, `basePrice` (rupiah bulat), satuan, `lowStockThreshold`. |
| 3 | Mengisi lalu menekan Simpan. | Membangkitkan SKU dari `skuPrefix` kategori ditambah nomor urut, menyimpan, dan menampilkan baris baru. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Membuka halaman detail | `/owner/products/[id]` menampilkan produk beserta golongan harga mana saja yang mematoknya. |
| A2 | Menghapus produk | Penghapusan lunak; produk yang pernah dipakai transaksi tetap terbaca di riwayat karena invoice menyimpan salinan harganya sendiri. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | SKU kembar | **409 `DUPLICATE_RESOURCE`**. |
| E2 | `basePrice` bukan bilangan bulat | **400 `VALIDATION_FAILED`**. Uang selalu integer rupiah — tidak ada sen di sistem ini. |

#### UC-O-04 — Aktifkan / Nonaktifkan Produk

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-O-04 |
| **Nama** | Aktifkan / Nonaktifkan Produk |
| **Aktor Utama** | Owner |
| **Deskripsi** | Menghentikan penjualan sebuah produk untuk sementara tanpa menghapusnya. |
| **Pemicu** | Owner menggeser sakelar Aktif pada baris produk. |
| **Prakondisi** | Produk ada dan owner punya `product:update`. |
| **Pascakondisi** | 1. `isActive` berubah.<br/>2. Produk nonaktif tidak lagi ikut `/sync/pull` sales, jadi tidak bisa dijual dari lapangan.<br/>3. Stok yang tersisa tetap terhitung. |
| **Hak Akses** | `product:update` |
| **Endpoint** | `PATCH /products/{id}/status` (§4.4) |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Menggeser sakelar pada baris produk. | Memanggil `PATCH /products/{id}/status`. |
| 2 | — | Memutakhirkan status dan menyegarkan baris di tempat. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Mengapa endpoint tersendiri, bukan `PUT /products/{id}` | PUT menuntut seluruh badan produk, sehingga satu ketukan sakelar akan mengirim ulang nama, harga, dan ambang stok — lalu menimpanya dengan nilai yang kebetulan sedang ada di layar. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Produk tidak ditemukan | **404 `RESOURCE_NOT_FOUND`**; sakelar dikembalikan ke posisi semula. |

#### UC-O-05 — Kelola Outlet

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-O-05 |
| **Nama** | Kelola Outlet |
| **Aktor Utama** | Owner |
| **Aktor Sekunder** | Warehouse Staff & Sales Staff (keduanya boleh `outlet:create`) |
| **Deskripsi** | Memelihara daftar pelanggan toko beserta lokasi dan golongan harganya. |
| **Pemicu** | Owner membuka menu Outlet. |
| **Prakondisi** | Referensi 38 provinsi tersedia (hanya-baca). |
| **Pascakondisi** | 1. Outlet buatan owner lahir `ACTIVE`; buatan sales lahir `PENDING_APPROVAL`.<br/>2. `provinceId` menunjuk referensi, bukan teks bebas, sehingga penyaringan tepat. |
| **Hak Akses** | `outlet:read` / `create` / `update` / `delete` |
| **Endpoint** | `GET\|POST /outlets`, `GET\|PUT\|DELETE /outlets/{id}` (§4.5) |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka Outlet, menyaring menurut status, provinsi, atau kata kunci. | Menyimpan seluruh saringan di URL dan menampilkan daftar. |
| 2 | Menekan Tambah. | Membuka panel geser: nama, kode, alamat, provinsi (kotak-cari dengan pencarian di server), koordinat, golongan harga. |
| 3 | Mengisi lalu menekan Simpan. | Menetapkan status `ACTIVE` dan menyimpan. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Mengubah dari halaman detail | Tombol "Ubah data" di `/owner/outlets/[id]` menuju panel di halaman daftar — satu formulir melayani dua tempat, jadi aturan validasinya tidak bercabang. |
| A2 | Menghapus outlet | Penghapusan lunak lewat dialog konsekuensi, ditahan oleh dua penjaga terpisah (E3 dan E4) yang diperiksa berurutan: uang dulu, baru jadwal. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Kode outlet kembar | **409 `DUPLICATE_RESOURCE`**. Peta field ada di `errors.fields`, bukan `errors.code` — outlet punya field bernama `code`, dan bila keduanya berbagi ruang pesan validasi akan menimpa kode kesalahan. |
| E2 | Status diisi dari formulir | Tidak mungkin: status ditentukan server dan sengaja tidak dipajang sebagai isian. Memajang field yang akan diabaikan server adalah janji palsu. |
| E3 | Outlet masih punya piutang | **422 `OUTLET_HAS_OUTSTANDING_RECEIVABLE`**. Hanya invoice `UNPAID`/`PARTIAL` yang menahan; `PAID`/`VOID` adalah riwayat. |
| E4 | Outlet masih jadi perhentian trip berjalan | **422 `OUTLET_HAS_ACTIVE_TRIP`**. Kode terpisah dari E3 karena pemulihannya berbeda: yang satu menuntut pengguna melunasi tagihan, yang ini hilang sendiri begitu tripnya ditutup. |

#### UC-O-06 & UC-O-07 — Approve / Reject Outlet Baru · **DICABUT (2 Sep 2026)**

Keduanya dicabut bersama seluruh alur persetujuan outlet — bukan ditunda. UC-O-06 sudah
rilis dan dibongkar; UC-O-07 tidak pernah dibangun.

**Alasannya, dan ini yang paling layak diwariskan.** Outlet yang didaftarkan sales adalah
kedai di daerah **tanpa jaringan** — itu sebabnya ia belum terdaftar — dan koordinasinya
sudah terjadi **di luar sistem** (telepon/WA ke owner) *sebelum* sales membuka formnya. Data
masternya sudah disepakati saat outlet dibuat. Gerbang persetujuan karena itu tidak menambah
kendali apa pun: ia hanya menahan sales yang sedang berdiri di depan toko, di tempat yang
justru tak punya sinyal untuk meminta persetujuan itu. Outlet kini lahir **`ACTIVE`** dan
langsung bisa dikunjungi maupun ditransaksikan (UC-S-05).

**Yang ikut hilang:** status `PENDING_APPROVAL` (enum Java, TS, dan CHECK constraint),
`POST /outlets/{id}/approve`, `GET /outlets/pending-approval`, izin `outlet:approve`,
kolom `approved_by_user_id` / `approved_at` / `approval_notes`, kode error
`OUTLET_PENDING_APPROVAL` & `OUTLET_NOT_PENDING`, serta spanduk antrean, tab "Menunggu", dan
dialog Setujui di `/owner/outlets`. Membongkarnya SELURUHNYA disengaja: yang tersisa setengah
jalan lebih buruk daripada yang tidak ada — spanduk yang antreannya selamanya kosong, dan
status yang tak pernah lagi diterbitkan siapa pun tetapi tetap mengundang penyaring baru
ditulis untuknya.

**Yang TETAP:** `outlets.created_by_user_id` — jejak siapa yang mendaftarkan tidak ikut
hilang, sebab ia satu-satunya cara menelusuri outlet yang datanya keliru kembali ke orang
yang mengetiknya. Owner tetap dikabari lewat notifikasi `OUTLET_CREATED` (pemberitahuan,
bukan pekerjaan: tak ada tombol yang menunggu ditekan).

**Koreksi outlet yang keliru** memakai yang sudah ada: **Ubah data / Nonaktifkan / Hapus**
di `/owner/outlets`, lengkap dengan pagar piutang (`OUTLET_HAS_OUTSTANDING_RECEIVABLE`) dan
trip aktif (`OUTLET_HAS_ACTIVE_TRIP`).


#### UC-O-08 — Kelola Golongan Harga

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-O-08 |
| **Nama** | Kelola Golongan Harga (Price Code) |
| **Aktor Utama** | Owner |
| **Deskripsi** | Menetapkan harga per golongan pelanggan, bukan per pasangan outlet × produk, agar ongkos kirim ke outlet jauh tertutupi tanpa memelihara ribuan baris harga. |
| **Pemicu** | Owner membuka menu Harga Outlet. |
| **Prakondisi** | Owner punya `price_code:*`. Gudang tidak — penetapan harga adalah wewenang owner. |
| **Pascakondisi** | 1. Golongan harga tersimpan.<br/>2. Outlet menunjuk satu golongan; produk tanpa baris di sana memakai `product.basePrice`. |
| **Hak Akses** | `price_code:read` / `create` / `update` / `delete` |
| **Endpoint** | `GET\|POST /price-codes`, `GET\|PUT\|DELETE /price-codes/{id}` (§4.6) |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka Harga Outlet. | Menampilkan daftar golongan beserta `itemCount` dan `outletCount`. |
| 2 | Menekan Tambah, mengisi nama dan keterangan. | Membuka panel dan memvalidasi isian. |
| 3 | Menekan Simpan. | Menyimpan golongan harga. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Menghapus golongan harga | Hanya aman bila `outletCount` bernilai nol; angka itu dipajang di daftar supaya owner tahu sebelum mencoba. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Golongan masih dipakai outlet | Server menolak; dialog menyebut berapa outlet terdampak. |

#### UC-O-09 — Susun Isi Golongan Harga

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-O-09 |
| **Nama** | Susun Isi Golongan Harga |
| **Aktor Utama** | Owner |
| **Deskripsi** | Menetapkan harga tiap produk dalam satu golongan, sebagai satu kesatuan yang dikirim sekali. |
| **Pemicu** | Owner membuka `/owner/pricing/[id]`. |
| **Prakondisi** | Golongan harga sudah ada. |
| **Pascakondisi** | Isi golongan diganti seluruhnya oleh yang dikirim — produk yang barisnya dihapus kembali memakai `basePrice`. |
| **Hak Akses** | `price_code:update` |
| **Endpoint** | `PUT /price-codes/{id}/items` (§4.6) — ganti seluruh isi |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka halaman golongan harga. | Menampilkan seluruh produk, bukan hanya yang sudah punya harga; isian kosong berarti "pakai harga dasar". |
| 2 | Mengubah beberapa isian. | Menahan perubahan sebagai draf di layar dan menyebutkan berapa perubahan tertahan pada bar aksi lengket. |
| 3 | Menekan Simpan. | Mengirim seluruh isi sekali jalan lewat `PUT /price-codes/{id}/items`. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Membatalkan draf | Draf dibuang dan layar kembali ke keadaan server. Tidak ada yang terkirim sebagian. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Harga bukan bilangan bulat atau negatif | **400 `VALIDATION_FAILED`**, pesan menempel di baris produknya. |
| E2 | Sebagian tersimpan | Tidak mungkin: endpoint mengganti seluruh isi dalam satu transaksi. Bila gagal, tidak ada yang berubah. |

#### UC-O-10 — Kelola Rute

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-O-10 |
| **Nama** | Kelola Rute |
| **Aktor Utama** | Owner |
| **Deskripsi** | Menetapkan jalur kunjungan yang akan ditempuh sales dalam satu trip. |
| **Pemicu** | Owner membuka menu Rute. |
| **Prakondisi** | Owner punya `route:*`. |
| **Pascakondisi** | Rute tersimpan dan menjadi pilihan saat membuat trip (UC-O-16). |
| **Hak Akses** | `route:read` / `create` / `update` / `delete` |
| **Endpoint** | `GET\|POST /routes`, `GET\|PUT\|DELETE /routes/{id}` (§4.7) |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka Rute. | Menampilkan daftar rute beserta `tripCount`. |
| 2 | Menekan Tambah, mengisi nama dan keterangan. | Membuka panel dan memvalidasi isian. |
| 3 | Menekan Simpan. | Menyimpan rute; susunan outletnya diatur di UC-O-11. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Menghapus rute | Ditolak bila rute masih punya trip berstatus `PLANNED` atau `IN_PROGRESS`; jumlahnya dipajang sebagai `tripCount` di daftar. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Masih ada trip berjalan | Server menolak; dialog menyebut jumlah tripnya. |

#### UC-O-11 — Susun Urutan Outlet dalam Rute

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-O-11 |
| **Nama** | Susun Urutan Outlet dalam Rute |
| **Aktor Utama** | Owner |
| **Deskripsi** | Menetapkan urutan kunjungan, bukan sekadar keanggotaan — urutan itulah yang menentukan jalur tempuh sales. |
| **Pemicu** | Owner membuka `/owner/routes/[id]`. |
| **Prakondisi** | Rute sudah ada. |
| **Pascakondisi** | Susunan tersimpan beserta `sequenceOrder` tiap outlet. |
| **Hak Akses** | `route:read` (baca), `route:update` (ubah susunan) |
| **Endpoint** | `POST /routes/{id}/outlets` (§4.7) |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka halaman detail rute. | Menampilkan susunan sekarang, berurutan. |
| 2 | Menambah atau membuang outlet dan menggeser urutannya. | Menahan perubahan di layar. |
| 3 | Menekan Simpan. | Mengirim seluruh susunan lewat `POST /routes/{id}/outlets`. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Pengguna tanpa `route:update` | Tombol geser-urutan tidak dirender; halaman detail tetap bisa dibaca dengan `route:read`. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Outlet kembar dalam satu rute | **400 `VALIDATION_FAILED`**. |

#### UC-O-12 — Kelola Pengguna

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-O-12 |
| **Nama** | Kelola Pengguna |
| **Aktor Utama** | Owner |
| **Deskripsi** | Membuat, mengubah, menonaktifkan, dan menghapus akun staf. |
| **Pemicu** | Owner membuka menu Pengguna. |
| **Prakondisi** | Owner punya `user:manage`. |
| **Pascakondisi** | 1. Akun tersimpan dengan perannya.<br/>2. Peran menentukan hak akses dan platform yang boleh dipakainya login. |
| **Hak Akses** | `user:manage` |
| **Endpoint** | `GET\|POST /users`, `PUT\|DELETE /users/{id}` (§4.1) |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka Pengguna. | Menampilkan daftar akun; baris milik pengguna yang sedang login diberi penanda "Anda". |
| 2 | Menekan Tambah. | Membuka panel geser: nama, email, telepon, peran, password awal (diketik dua kali). |
| 3 | Mengisi lalu menekan Simpan. | Menyimpan akun beserta perannya. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Baris milik diri sendiri | Aksinya berbeda, bukan sekadar hilang: Hapus tidak ditawarkan, sakelar Aktif dimatikan, Reset password diganti "Ganti password saya" (UC-G-04). |
| A2 | Menonaktifkan akun | Akun tetap ada beserta riwayatnya; ia hanya tidak bisa login lagi. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Email sudah dipakai | **409 `DUPLICATE_RESOURCE`** — termasuk bila pemiliknya sudah terhapus lunak; pengecekan menembus filter penghapusan lunak. |
| E2 | Menghapus atau menonaktifkan diri sendiri | **400** dari server. Layar sudah mencegahnya lebih dulu, tetapi penjaga server tetap ada karena gate antarmuka bukan keamanan. |

#### UC-O-13 — Reset Password Pengguna

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-O-13 |
| **Nama** | Reset Password Pengguna |
| **Aktor Utama** | Owner |
| **Deskripsi** | Memulihkan akses staf yang lupa passwordnya. |
| **Pemicu** | Staf melaporkan tidak bisa masuk. |
| **Prakondisi** | Owner punya `user:manage`; target bukan dirinya sendiri. |
| **Pascakondisi** | 1. Password baru berlaku.<br/>2. Seluruh sesi staf itu terputus. |
| **Hak Akses** | `user:manage` |
| **Endpoint** | `POST /users/{id}/reset-password` (§4.1) |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Menekan Reset password pada baris staf. | Membuka dialog tersendiri — bukan menumpang panel Ubah. |
| 2 | Mengetik password baru dua kali. | Memvalidasi kedua isian sama. |
| 3 | Menekan Simpan. | Memanggil `POST /users/{id}/reset-password`, menyimpan hash baru, memutus sesi staf itu. |
| 4 | Membacakan password baru kepada staf yang bersangkutan. | — |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Mengapa dialog tersendiri | Aksinya berkonsekuensi berbeda dari menyunting nama atau telepon: ia memutus sesi orang lain. Menggabungkannya ke formulir Ubah membuat satu tombol Simpan mengerjakan dua hal dengan akibat yang tidak setara. |
| A2 | Mengapa diketik dua kali | Nilainya akan dibacakan ke orang lain. Salah ketik yang tak ketahuan mengunci staf itu keluar. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Dua isian tidak sama | Divalidasi di layar sebelum dikirim. |
| E2 | Target adalah diri sendiri | Tombolnya diganti "Ganti password saya" (UC-G-04) — alurnya menuntut password lama. |

#### UC-O-14 — Atur Izin Role

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-O-14 |
| **Nama** | Atur Izin Role |
| **Aktor Utama** | Owner |
| **Deskripsi** | Mengubah kumpulan hak akses sebuah peran tanpa menyentuh kode atau seed. |
| **Pemicu** | Owner perlu menambah atau mencabut kewenangan sebuah peran. |
| **Prakondisi** | Owner punya `user:manage`. |
| **Pascakondisi** | 1. Hak akses peran tergantikan seluruhnya.<br/>2. Cache hak akses langsung berlaku — pengguna yang sedang login ikut terdampak tanpa perlu login ulang. |
| **Hak Akses** | `user:manage` |
| **Endpoint** | `GET /roles`, `GET /permissions`, `PUT /roles/{id}/permissions` (§4.2) |
| **Layar** | `/owner/roles` (daftar peran) → `/owner/roles/{id}` (matriks izin, pola draf `owner/pricing/[id]`) |
| **Status** | 🟢 — layar terpasang 9 Sep 2026, melunasi TECH_DEBT T-8 |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka daftar peran. | Memanggil `GET /roles` dan `GET /permissions`. |
| 2 | Mencentang atau mengosongkan hak akses. | Menahan perubahan sebagai draf. |
| 3 | Menekan Simpan. | Mengirim seluruh kumpulan lewat `PUT /roles/{id}/permissions`, membatalkan cache hak akses, dan mencatat perubahannya ke `audit_logs` (`entity_type` = `role_permissions`). |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Ganti-seluruhnya, bukan tambah/kurang | Endpoint mengganti seluruh kumpulan agar tidak ada keadaan setengah jadi bila satu permintaan gagal di tengah. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Hak akses di luar katalog | **404 `RESOURCE_NOT_FOUND`**, tidak ada yang diubah. (Dokumen ini sempat menulis 400 `VALIDATION_FAILED`; yang benar 404 — sejalan §4.2 dan `RoleServiceImpl`. Diperbaiki 9 Sep 2026.) |
| E2 | `user:manage` dicabut dari peran TERAKHIR yang memilikinya | **422 `ROLE_LOCKOUT_FORBIDDEN`** (dijaga server sejak 9 Sep 2026 — sebelumnya tidak dijaga sama sekali). Pagarnya digambar pada "pemegang terakhir", BUKAN pada nama `OWNER`: izin itu bisa didelegasikan ke peran lain lewat data, jadi mengunci pada satu nama akan menolak pencabutan yang sah sekaligus meloloskan yang mematikan. Layar tetap memperingatkan lebih dulu, dan MENGUNCI centangnya bila peran itu adalah peran pengguna yang sedang login. |


#### UC-O-15 — Lihat Detail & Riwayat Outlet

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-O-15 |
| **Nama** | Lihat Detail & Riwayat Outlet |
| **Aktor Utama** | Owner |
| **Deskripsi** | Melihat satu outlet secara utuh: identitasnya, penjualannya, piutangnya, dan riwayat kunjungannya. |
| **Pemicu** | Owner menekan sebuah baris di daftar Outlet. |
| **Prakondisi** | Owner punya `outlet:read`; kartu penjualan/piutang menuntut `invoice:read`, kartu kunjungan menuntut `activity:read`. |
| **Pascakondisi** | Murni baca. |
| **Hak Akses** | `outlet:read` (halaman); `invoice:read` dan `activity:read` (kartu masing-masing) |
| **Endpoint** | `GET /outlets/{id}`, `GET /invoices?outletId=`, `GET /invoices/summary`, `GET /receivables?outletId=`, `GET /activities?outletId=` |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Menekan baris outlet. | Membuka `/owner/outlets/[id]`. |
| 2 | — | Merakit enam sumber dalam Suspense terpisah, sehingga kartu yang lambat tidak menahan yang lain. |
| 3 | — | Menampilkan identitas outlet, ringkasan penjualan N hari, piutang beredar, daftar invoice, riwayat kunjungan berfoto, dan golongan harga yang berlaku. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Sebuah kartu gagal dimuat | Tetap dirender dengan tanda "—". Kartu permanen kosong terbaca sebagai rusak. |
| A2 | Kartu yang tak boleh dilihat pengguna itu | Dihilangkan sama sekali, bukan dikosongkan. Kartu kosong yang bertahan mengiklankan keberadaan angka yang bukan haknya. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Outlet tidak ditemukan | **404 `RESOURCE_NOT_FOUND`** → halaman 404. |

#### UC-O-16 — Buat Trip

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-O-16 |
| **Nama** | Buat Trip |
| **Aktor Utama** | Owner |
| **Aktor Sekunder** | Sales Staff (yang akan menjalankan), Warehouse Staff (yang akan memuat van) |
| **Deskripsi** | Menjadwalkan perjalanan sales: rute mana, siapa yang berangkat, van mana yang dipakai. |
| **Pemicu** | Owner merencanakan jadwal, biasanya H-1. |
| **Prakondisi** | 1. Owner punya `trip:create`.<br/>2. Rute sudah punya susunan outlet (UC-O-11).<br/>3. Ada lokasi stok bertipe `VAN`. |
| **Pascakondisi** | 1. Trip tercatat berstatus `PLANNED`.<br/>2. Trip menjadi sasaran van loading gudang (UC-W-09). |
| **Hak Akses** | Tulis `trip:create` (Owner saja); baca `trip:read` (Owner + Warehouse Staff) |
| **Endpoint** | `POST /trips`, `GET /trips`, `GET /trips/{id}` (§6.1) |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka Trip lalu menekan Tambah. | Membuka formulir dan memuat daftar rute, sales, serta lokasi van. |
| 2 | Memilih rute, sales, lokasi van, rencana tanggal berangkat dan pulang. | Memvalidasi isian. |
| 3 | Menekan Simpan. | Memanggil `POST /trips` dan membuat trip berstatus `PLANNED`. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Trip mulai berjalan | Status menjadi `IN_PROGRESS` bukan oleh owner, melainkan sebagai akibat van loading gudang. Trip yang "berjalan" tanpa muatan tidak berarti apa-apa. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Sales sudah punya trip `IN_PROGRESS` | Ditolak: satu sales satu trip aktif. Van dimuat dari nol tiap trip, jadi dua trip aktif membuat isi van tak bisa ditelusuri ke salah satunya. |
| E2 | Rute tanpa outlet | **400 `VALIDATION_FAILED`**. |

#### UC-O-17 — Tutup Trip & Rekonsiliasi Setoran

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-O-17 |
| **Nama** | Tutup Trip & Rekonsiliasi Setoran |
| **Aktor Utama** | Owner |
| **Aktor Sekunder** | Warehouse Staff (opname van lebih dulu), Sales Staff (menyetorkan uang) |
| **Deskripsi** | Mencocokkan uang yang disetor sales dengan yang seharusnya, lalu menutup trip. |
| **Pemicu** | Sales kembali; van sudah dikosongkan dan uang sudah disetorkan. |
| **Prakondisi** | 1. Owner punya `trip:close`.<br/>2. Opname van sudah dilakukan gudang (UC-W-10).<br/>3. Saldo van sudah nol (UC-W-11). |
| **Pascakondisi** | 1. `TripClosure` tercatat dengan nomor `TR-MMyy-NNNNNN`.<br/>2. Trip berstatus `CLOSED`.<br/>3. Selisih setoran terdokumentasi. |
| **Hak Akses** | `trip:close` — Owner saja |
| **Endpoint** | `POST /trips/{id}/close` (§6.1) |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka trip yang hendak ditutup. | Menghitung setoran seharusnya = Σ penjualan tunai − Σ biaya trip. |
| 2 | Memasukkan `cashDeposited` — uang fisik yang benar-benar diterima. | Menampilkan selisihnya dalam dialog konsekuensi, sebelum dikirim. |
| 3 | Menegaskan penutupan. | Memanggil `POST /trips/{id}/close`, menerbitkan `TripClosure`, dan mengubah status menjadi `CLOSED`. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Masih ada titip barang terbuka | Titip yang belum diambil bertahan melewati penutupan trip; ia bukan penghalang. Titip memang lintas-trip (UC-S-19). |
| A2 | Masih ada piutang | Bukan penghalang: piutang melekat pada outlet, bukan pada trip. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Saldo van belum nol | Ditolak. Trip yang ditutup dengan van berisi membuat stok itu tak terhitung di mana pun. |
| E2 | Trip sudah `CLOSED` | **422 `TRIP_NOT_ACTIVE`**. |

#### UC-O-18 — Monitor Trip Aktif

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-O-18 |
| **Nama** | Monitor Trip Aktif |
| **Aktor Utama** | Owner |
| **Deskripsi** | Mengetahui sejauh mana sales berjalan hari ini tanpa harus meneleponnya. |
| **Pemicu** | Owner membuka trip yang sedang berjalan. |
| **Prakondisi** | Ada trip. **Bukan hanya `IN_PROGRESS`** — baris lama menuntut itu, implementasinya melayani KETIGA status (2 Sep 2026). |
| **Pascakondisi** | Murni baca. |
| **Hak Akses** | **DUA, dan pembagiannya disengaja.** (a) lini masa & detail kunjungan: `activity:read`. (b) peta posisi & penyegaran: `trip:read` |
| **Endpoint** | (a) `GET /activities?tripId=`, `GET /activities/{id}`, `GET /quotations?activityId=`, `GET /invoices?activityId=`, `GET /receipts?invoiceId=`, `GET /foc-transactions?activityId=` · (b) **`GET /api/monitoring/trips/{id}`** (API_CONTRACT §14.7) |
| **Status** | ✅ — (a) 14 Agu 2026, (b) 2 Sep 2026 |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka Trip lalu memilih sebuah trip. | Menampilkan kartu ringkas lini masa kunjungan beserta tautan ke daftar lengkapnya, dan tautan ke layar pemantauan. |
| 2 | Membuka satu kunjungan. | Menampilkan halaman detail yang dipecah per DOKUMEN, berurutan mengikuti urutan kejadiannya: serah-terima barang, tagihan, pembayaran diterima, dan barang gratis. Tiap kartu dalam Suspense terpisah, sehingga kegagalan satu kartu tidak menjatuhkan yang lain. |
| 3 | Membuka layar pemantauan trip. | Merakit SATU permintaan (`GET /monitoring/trips/{id}`) berisi rencana rute, jejak kunjungan, lini masa dokumen, dan rekap uang — lalu menggambar peta: titik outlet rute (sudah/belum disinggahi) dan titik posisi sales terakhir. |
| 4 | Membiarkan layar terbuka. | Menyegarkan dirinya sendiri tiap 30 detik selama trip `IN_PROGRESS` dan tab masih terlihat, sambil menyebut umur data yang terpajang. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Sales sedang luring | Yang dipajang adalah UMUR data, dihitung terhadap `serverTime` SERVER — bukan jam browser owner. Data lapangan selalu berumur; layar harus mengatakan berapa umurnya. |
| A2 | Check-in terakhir tanpa koordinat | Peta memakai check-in berkoordinat TERAKHIR yang ada, dan **mengatakan** bahwa titik itu bukan posisi terbaru (`lastCheckIn.checkInAt` ≠ `summary.lastActivityAt`). Memakai kunjungan terbaru apa adanya membuat peta kosong justru pada sales yang paling aktif; memakai titik lama tanpa label membuat peta berbohong. |
| A3 | Trip masih `PLANNED` | 200 dengan larik kosong: rutenya tetap digambar, dan layar MENJELASKAN bahwa trip belum berangkat alih-alih memajang deretan nol. Penyegaran otomatis mati dan menyebut sebabnya. |
| A4 | Trip sudah `CLOSED` | 200 berisi potret terakhirnya — pertanyaannya sekadar berubah dari "di mana sales sekarang" menjadi "apa yang terjadi kemarin". Penyegaran mati dan berkata "data di halaman ini tidak berubah lagi". |
| A5 | Merakit kartu kuitansi (bagian a) | Tautannya tidak langsung — `activity → quotation → invoice → alokasi → receipt` — sebab satu kuitansi boleh menutup invoice dari beberapa kunjungan. Kuitansi kembar dibuang, dan seluruh alokasinya dirender, bukan baris pertama saja. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Trip tidak ada | **404**. Trip `PLANNED` BUKAN kasus ini (lihat A3) — 422 pada halaman yang tautannya berdiri di daftar trip terbaca sebagai layar rusak. |
| E2 | Foto bukti kunjungan | Hanya **DICACAH**, tidak dirender (`activities[].photoCount`). Sejak 21 Agu 2026 sebabnya bukan lagi ketiadaan penyimpanan berkas: fotonya dibuka di halaman detail kunjungan, tempat ia memang dicari saat ada sanggahan, dan mengirim URL-nya berarti setiap penyegaran mengangkut alamat berkas yang tak satu pun dilihat. |

> **Terbelah dua, dan sebabnya layak diwariskan.** Use case ini menggabungkan dua hal yang
> kesiapannya dulu jauh berbeda — menyatukannya membuat keduanya sama-sama tertunda — jadi
> pembelahannya dipertahankan di sini sebagai catatan urutan pengerjaan.
>
> **(a) Lini masa & detail KUNJUNGAN per trip — selesai 14 Agu 2026.** Tiga permukaan: kartu
> ringkas di `/owner/trips/[id]` (5 baris + tautan), daftar `/owner/trips/[id]/activities`,
> dan detail `/owner/trips/[id]/activities/[activityId]`. Detailnya dipecah per DOKUMEN
> mengikuti urutan kejadiannya — serah-terima barang (`GET /quotations?activityId=`), tagihan
> (`/invoices?activityId=`), pembayaran diterima (`/receipts?invoiceId=`), barang gratis
> (`/foc-transactions?activityId=`) — sehingga membacanya dari atas ke bawah adalah membaca
> riwayat kunjungan itu. **Kartu kuitansi yang paling mudah salah dirakit**, dan sebabnya
> struktural: `sales.receipts` sengaja TIDAK punya `activity_id`, sebab satu kuitansi boleh
> menutup invoice dari beberapa kunjungan sehingga ia tak punya satu kunjungan pun untuk
> ditunjuk (skenario A5).
>
> **(b) Posisi GPS di peta + penyegaran berkala — selesai 2 Sep 2026 (UC-O-18b).** Dulu ⏳
> karena menunggu endpoint yang belum ada di API_CONTRACT mana pun (TECH_DEBT T-12), dan
> karena sisi TULIS dokumennya (T-2) belum ada — peta yang dijawabnya saat itu akan kosong,
> dan yang terbaca di layar hanya data seed. Keduanya lunas: T-2 pada 1 Sep 2026, T-12 pada
> 2 Sep 2026. Layarnya `/owner/trips/{id}/live-monitor`.
>
> **Path-nya BUKAN `GET /trips/{id}/live-monitor`** yang dijanjikan PRD FR-TRIPMON-03 dan
> OWNER_FLOW §F-22 — path itu tidak pernah dibuat, jadi jangan mencarinya. Endpointnya
> bacaan LINTAS MODUL milik **`snack-reporting`** (bukan `snack-trip`, sebagaimana dokumen
> lama menduga): kunjungan milik `snack-sales`, koordinat outlet milik `snack-master`, sisa
> van milik `snack-stock`, biaya milik `snack-trip`. Prefiks `/monitoring` mengikuti modul
> pemiliknya persis seperti `/dashboard/*` dan `/performance/*`; menggantungkannya di bawah
> `/api/trips` akan menaruh endpoint milik reporting di ruang URL milik modul trip, dan
> pembaca berikutnya akan mencari kodenya di tempat yang salah.
>
> **Kenapa DUA hak akses, dan kenapa keduanya JANGAN diseragamkan.** Bagian (a) memuat
> lokasi GPS per kunjungan, catatan lapangan, dan foto bukti; hak melihatnya harus bisa
> dicabut tanpa mencabut hak membaca daftar trip — karena itu `activity:read`. Bagian (b)
> menjawab pertanyaan tentang TRIP ("sudah sampai mana") dan tidak memperlihatkan satu pun
> hal yang belum boleh dilihat pemegang `trip:read`: rute, kemajuan, dan dokumen trip
> semuanya sudah terbuka lewat halaman detail trip. Hak akses ketiga atas data yang sama
> hanya akan menghasilkan menu yang pasti ditolak, dan dua izin yang harus selalu diberikan
> bersamaan cepat atau lambat diberikan sendiri-sendiri. Di kedua bagian, nilai UANG digating
> `invoice:read` lagi, terpisah, DI DALAM halaman.
>
> **Empat hal yang membentuk layar (b), semuanya sebab — bukan fitur.**
> (i) **Umur data dihitung terhadap `serverTime` SERVER**: jam browser owner bisa meleset
> berjam-jam, dan yang dilaporkannya bukan "jam saya salah" melainkan "sales baru saja
> check-in" pada trip yang diam sejak pagi. (ii) **Titik yang bukan posisi terbaru WAJIB
> berlabel** (skenario A2). (iii) **Penyegaran berhenti saat tab tersembunyi**, dan mati sama
> sekali pada `PLANNED`/`CLOSED` dengan menyebut sebabnya — layar yang tetap menjanjikan
> pembaruan pada data yang tak akan berubah lagi membuat pengamat menunggu sampai ia
> menyimpulkan layarnya rusak. (iv) **BUKAN entri menu**, melainkan rute tak-terdaftar
> ber-`trip:read`: pemantauan selalu tentang SATU trip, jadi ia tak punya arti sebagai butir
> menu yang bisa dibuka tanpa memilih trip lebih dulu.
>
> Ia juga **layar PERTAMA di repo yang menyegar dirinya sendiri** — sebelumnya tak ada satu
> pun penjadwal berkala di aplikasi web. Mekanismenya karena itu ditulis di lapisan bersama
> sejak awal, bukan di dalam layar ini, supaya layar berikutnya yang butuh data hidup
> memakainya apa adanya alih-alih menyalin penjadwalnya — salinan yang lupa berhenti saat tab
> tersembunyi tidak terlihat di layar mana pun, ia hanya terlihat sebagai beban di backend.
>
> **Satu perubahan di MOBILE menyertainya (1 Sep 2026): penjualan walk-in kini merekam GPS.**
> Kartu GPS dulu sengaja disembunyikan di sana dengan alasan yang saat itu masuk akal —
> koordinat check-in gunanya mengisi `master.outlets`, dan walk-in tak punya baris untuk
> diisi. Alasan itu GUGUR begitu koordinat yang sama menjadi titik posisi sales di peta ini,
> dan justru pada walk-in ia SATU-SATUNYA sumber: kunjungan outlet masih bisa jatuh ke
> lat/lng outletnya, penjualan di depan van tidak menempel pada apa pun.
>
> **Yang TIDAK ikut lini masa dokumen:** tagihan `VOID` dan kuitansi yang dibatalkan (potret
> "apa yang sedang terjadi", bukan ledger audit — riwayat pembatalannya tetap terbaca di
> halaman detail kunjungan), serta dokumen **BALANCE**, yang tak punya id maupun nomor
> dokumen dan barisnya cacah barang bukan uang. Sebaliknya, tagihan yang sudah **LUNAS tetap
> ikut**: dokumen yang menghilang dari lini masa tepat saat dibayar menghapus kejadian yang
> paling ingin dilihat pembacanya.

#### UC-O-20 — Pantau Piutang & Umur Utang

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-O-20 |
| **Nama** | Pantau Piutang & Umur Utang |
| **Aktor Utama** | Owner |
| **Deskripsi** | Mengetahui siapa berutang berapa dan sejak kapan, agar penagihan bisa diarahkan. |
| **Pemicu** | Owner membuka menu Piutang. |
| **Prakondisi** | Owner punya `invoice:read`. |
| **Pascakondisi** | Murni baca. |
| **Hak Akses** | `invoice:read` |
| **Endpoint** | `GET /receivables/aging` (§13.1a), `GET /receivables?outletId=` (§13.1), `GET /invoices?outletId=&status=` (§8.4) |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka Piutang. | Menghitung per outlet: jumlah invoice beredar, nilai beredar, jatuh tempo terlama, hari lewat jatuh tempo, status, dan sebaran umur utang dalam empat bucket. |
| 2 | — | Mengurutkan daftar menurut yang paling mendesak: jatuh tempo terlama di puncak. |
| 3 | Membuka satu baris. | Menampilkan daftar invoice yang masih beredar di outlet itu. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Menentukan ambang `OVERDUE` | 30 hari sejak jatuh tempo, dihitung server — termasuk `daysOverdue`. Jam browser bisa berbeda dari jam server, dan yang memutuskan sebuah baris `OVERDUE` adalah server. |
| A2 | Membaca umur utang | Bucket 0–30 / 31–60 / 61–90 / >90 dihitung sejak tanggal terbit invoice, bukan sejak jatuh tempo. Rekapnya datang bersama daftarnya dalam satu amplop dan mengikuti saringan yang aktif — layar dilarang menjumlahkan ulang baris halaman berjalan. |
| A3 | Menyaring | Status, outlet, bucket umur, dan `dueBefore` — seluruhnya di URL. Pencarian berdasarkan nama outlet tidak tersedia: nama outlet hidup di skema `master`, bukan kolom yang bisa disaring di skema `sales`. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Outlet tanpa piutang | Tidak ditampilkan sebagai baris bernilai nol; daftar ini adalah daftar pekerjaan. Layar kosong wajib menjelaskan bahwa kosong berarti tidak ada piutang, bukan gagal memuat. |
| E2 | Penjualan walk-in | Tidak pernah menjadi baris. Walk-in berjalan quotation → invoice → receipt sekali jalan sehingga tak berutang; baris tanpa outlet adalah baris yang tak bisa ditagih siapa pun. |

#### UC-O-21 — Lihat Forecast & Saran Reorder

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-O-21 |
| **Nama** | Lihat Forecast & Saran Reorder |
| **Aktor Utama** | Owner |
| **Deskripsi** | Memutuskan berapa banyak harus diproduksi, berdasarkan penjualan nyata alih-alih perasaan. |
| **Pemicu** | Owner membuka menu Forecast. |
| **Prakondisi** | Owner punya `forecast:view`; ada riwayat penjualan yang cukup. |
| **Pascakondisi** | Murni baca. |
| **Hak Akses** | `forecast:view` |
| **Endpoint** | `GET /forecast/products` (§14.4) |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka Forecast dan memilih periode 30 / 60 / 90 hari. | Menyimpan pilihan di URL. |
| 2 | — | Menghitung rata-rata bergerak per produk, hari-tersisa (`daysOfCover`), dan tingkat urgensi reorder (`LOW`/`MEDIUM`/`HIGH`). |
| 3 | — | Mengurutkan daftar menurut urgensi. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Produk baru tanpa riwayat | Ditandai "data belum cukup", bukan diberi ramalan nol yang terbaca sebagai "tidak perlu diproduksi". Sentinel `estimatedDaysCover: 999` diterjemahkan menjadi "belum ada penjualan". |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Gagal dimuat | Panel gagal-muat dengan pesan dari katalog kode kesalahan §16.2. |

#### UC-O-22 — Lihat Laporan FOC

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-O-22 |
| **Nama** | Lihat Laporan FOC |
| **Aktor Utama** | Owner |
| **Deskripsi** | Mengendalikan barang yang diberikan cuma-cuma (sampel, promo, bonus, kompensasi keluhan) agar tidak berlebihan. |
| **Pemicu** | Owner membuka Laporan lalu bagian FOC. |
| **Prakondisi** | Owner punya `report:export` untuk membuka halaman dan `activity:read` untuk membaca datanya. |
| **Pascakondisi** | Murni baca. |
| **Hak Akses** | Halaman `report:export`; data `activity:read` |
| **Endpoint** | `GET /foc-transactions` (§10.A.2) |
| **Status** | ✅ — sisi baca berjalan; datanya baru lahir setelah `POST /checkout` ada |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka Laporan lalu bagian FOC. | Memuat data 30 hari terakhir sebagai periode bawaan. |
| 2 | Menyaring periode dan alasan. | Menyimpan saringan di URL dan memuat ulang. |
| 3 | — | Menampilkan baris KPI (total nilai, jumlah transaksi, rincian per alasan) seluruhnya dari `summary` server, bukan dijumlahkan layar. |
| 4 | — | Menampilkan tiap baris berisi dokumen, outlet, pemberi, barang, nilai, alasan, dan jumlah foto bukti. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | FOC walk-in | `outletId` kosong, `recipientName` terisi. Barisnya dilabeli "walk-in", bukan ditampilkan sebagai outlet kosong. |
| A2 | Alasan yang tak terpakai | `summary.byReason` bersifat parsial. Alasan yang tak muncul tidak dirender sebagai "Rp 0" — itu memberi kesan pernah ada padahal tidak. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | FOC tanpa foto | Tidak mungkin ada: server menolaknya di sisi pembuatan dengan **400 `FOC_PHOTO_REQUIRED`**. |
| E2 | Pengguna tanpa `activity:read` | Bagian FOC dihilangkan dari halaman, bukan dikosongkan — bagian permanen kosong terbaca rusak sekaligus mengiklankan angka yang bukan haknya. |

> **Dua hal yang membedakannya dari laporan lain, dan keduanya disengaja.**
>
> **(a) Endpointnya boleh dipanggil TANPA lingkup.** `/invoices`, `/activities`, dan
> `/quotations` semuanya mewajibkan `outletId` ATAU `tripId`; `/foc-transactions` tidak.
> Ketiganya lensa per-outlet/per-trip, sedangkan ini laporan — "berapa banyak barang gratis
> keluar bulan ini" memang pertanyaan se-perusahaan, dan mewajibkan lingkup membuatnya
> mustahil tanpa menyebut trip satu per satu.
>
> **(b) Hak akses halaman ≠ hak akses data.** Halaman `/owner/reports` dijaga `report:export`
> sementara datanya `activity:read`. Yang TIDAK dilakukan: melonggarkan gate halaman agar
> cocok. Gate menu yang lebih longgar daripada gate endpoint hanya memindahkan penolakan dari
> tempat yang bisa dijelaskan (menu tersembunyi / `/403`) ke tempat yang tidak (panel
> gagal-muat di dalam layar).
>
> **Catatan sejarah — kenapa dulu tertahan, dan apa yang sudah berubah.** Sampai 13 Agu 2026
> use case ini ⏳ dengan alasan "datanya belum bisa lahir": FOC terbit lewat checkout
> kunjungan, sisi TULIS modul penjualan yang saat itu belum ada (TECH_DEBT T-2), sehingga
> `sales.foc_transactions` berisi nol baris. Sisi BACA dibuka 14 Agu 2026
> (`GET /foc-transactions`) dengan seed V012 sebagai isinya, lalu seed itu **dihapus 23 Agu
> 2026** sehingga tabelnya kembali kosong. Yang mengisinya sekarang adalah dokumen sungguhan:
> `POST /checkout` mendarat 24 Agu 2026 (UC-S-14) dan T-2 tutup 1 Sep 2026. Foto buktinya
> tetap **dicacah, tidak dirender** — bukan lagi karena penyimpanan berkas belum ada (T-13
> lunas 21 Agu 2026), melainkan karena laporan menjawab "berapa banyak", dan fotonya dibuka
> di tempat ia memang dicari.

#### UC-O-23 — Lihat Performance per Sales

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-O-23 |
| **Nama** | Lihat Performance per Sales |
| **Aktor Utama** | Owner |
| **Deskripsi** | Menilai sales secara berkala dengan beberapa KPI sekaligus, sebagai dasar insentif. |
| **Pemicu** | Owner membuka menu Performance. |
| **Prakondisi** | Owner punya `performance:view`. |
| **Pascakondisi** | Murni baca. |
| **Hak Akses** | `performance:view` |
| **Endpoint** | `GET /performance/sales` (§14.5), `GET /performance/sales/{userId}` (§14.6) |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Memilih periode: hari ini, minggu ini, bulan ini, atau rentang sendiri. | Menyimpan pilihan di URL. |
| 2 | — | Merakit per sales: nilai penjualan, jumlah invoice, outlet dikunjungi, nilai FOC, biaya trip, margin, rata-rata durasi kunjungan, dan piutang beredar. |
| 3 | — | Menampilkan peringkat beserta grafik lima teratas; urutan ditetapkan server lewat `?sortBy=&order=`. |
| 4 | Membuka satu baris. | Menampilkan halaman rincian per sales. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Sales tanpa satu pun trip | Tetap muncul sebagai baris bernilai nol, bukan dihilangkan. Ini daftar ORANG, bukan daftar pekerjaan: yang dicari owner saat menilai justru siapa yang tidak bergerak. |
| A2 | Daftar tidak berpaginasi | Satu-satunya daftar di sistem ini yang begitu. Peringkat yang terpotong halaman bukan peringkat — arti "peringkat 1" akan bergantung pada halaman mana yang dibuka. |
| A3 | Kolom yang tidak ikut berubah saat periode diganti | `outstandingReceivable` adalah SALDO, bukan angka periode, dan kepala kolomnya mengatakan itu. Kolom yang diam saat periode berganti terbaca persis seperti kolom yang rusak. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Angka yang masih nol | `expenseTotal` dan karenanya `marginTrip` bernilai nol sampai pencatatan biaya perjalanan terisi. Layar menyebutkan sebabnya, dan keterangan itu hilang sendiri begitu salah satu angka terisi. |
| E2 | Angka DISTINCT dilipat dari hasil per-trip | Tidak dilakukan: outlet yang disinggahi dua trip akan tercacah dua kali. Backend menghitung `outletVisited` per sales, bukan per trip lalu dijumlah. |

> **Sebuah dokumen milik sales PEMILIK TRIP-nya**, bukan milik pembuatnya. `invoices` punya
> `created_by_user_id` dan `foc_transactions` punya `given_by_user_id`, tetapi memakai keduanya
> berarti dua definisi "sales" hidup berdampingan di satu layar penilaian — sementara biaya
> perjalanan tidak punya pilihan lain sama sekali (`trip_expenses` hanya tahu `trip_id`). Satu
> definisi untuk seluruh kolom, dan definisi itu `trip.trips.sales_user_id`.
>
> **Foto outlet (FR-PERF-03) sengaja tidak ada di respons.** Alasan aslinya adalah ketiadaan
> jalur penyimpanan berkas (TECH_DEBT T-13), sehingga setiap field foto dijamin kosong; T-13
> lunas 21 Agu 2026, tetapi API_CONTRACT §14.6 tetap tidak membawa satu pun field foto dan
> halaman rinciannya MENYEBUTKAN itu alih-alih memajang galeri kosong yang terbaca sebagai
> gagal muat. Bila kelak digarap, jalurnya sudah ada (`POST /files/presign`) dan yang kurang
> tinggal fieldnya.
>
> **Ekspor (tombol di wireframe OWNER_FLOW §F-18) tidak dibuat**: ia milik UC-O-26 yang belum
> ada, dan tombol yang tidak melakukan apa-apa lebih buruk daripada tombol yang belum muncul.

#### UC-O-24 — Lihat Audit Log

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-O-24 |
| **Nama** | Lihat Audit Log |
| **Aktor Utama** | Owner |
| **Deskripsi** | Menelusuri siapa mengubah apa dan kapan, untuk akuntabilitas dan penyelesaian sengketa. |
| **Pemicu** | Owner membuka menu Audit Log. |
| **Prakondisi** | Owner punya `audit_log:view`. |
| **Pascakondisi** | Murni baca. |
| **Hak Akses** | `audit_log:view` |
| **Endpoint** | `GET /audit-logs` (daftar), `GET /audit-logs/{id}` (detail before/after) — API_CONTRACT §20 |
| **Status** | ✅ (8 Sep 2026) |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka Audit Log. | Memuat catatan perubahan terbaru. |
| 2 | Menyaring per entitas, pengguna, dan rentang tanggal. | Memuat ulang sesuai saringan. |
| 3 | — | Menampilkan tiap baris beserta nilai sebelum dan sesudah. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Menentukan cakupan yang dicatat | Hanya data sensitif: outlet, harga, receipt, dan pengguna. Mencatat segalanya membuat log ini tak terbaca dan berat. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Log sudah dipangkas pembersihan berkala | Rentang yang sudah lewat retensi dinyatakan eksplisit, bukan tampil kosong seolah tak pernah ada perubahan. |

**Catatan implementasi (8 Sep 2026).** Empat keputusan yang tak terbaca dari spesifikasi
di atas. **(a) Dua endpoint, bukan satu** — daftar sengaja tidak membawa `before`/`after`
(dua kolom JSONB tanpa batas panjang pada setiap baris setiap halaman, padahal hanya
dibaca bila ada yang membuka salah satunya); detailnya diambil saat dialog dibuka.
**(b) E1 dijawab SERVER, bukan dihitung layar**: setiap balasan daftar membawa
`retention: { retentionMonths, oldestRetainedAt }`, dan aturan fallback-nya wajib PERSIS
sama dengan `fn_cleanup_audit_logs()` (V016) — layar yang menghitung sendiri jadi sumber
kebenaran kedua, dan jam browser ikut menentukan batas yang sebenarnya ditetapkan jam
server. `oldestRetainedAt` adalah BATAS retensi, bukan baris tertua yang benar-benar ada,
sebab penyapunya bulanan; karena itu kalimatnya "mungkin sudah dihapus", bukan "tidak
ada". **(c) VOID kuitansi dipetakan ke `DELETE`** — CHECK constraint V014 tak mengenal
`VOID`, dan `DELETE` paling dekat maknanya bagi pembaca. **(d) Produk hanya dicatat saat
`base_price` berubah**, sesuai bunyi FR-AUDIT-01 dan skenario A1 di atas.

**Yang paling mudah salah bila ditiru: penulis lintas modul memakai EVENT, dan jaminannya
lebih lemah.** `AuditLogRecorder` tinggal di `snack-reporting`, yang dilarang diimpor
modul lain (ArchUnit), jadi outlet/harga/produk/pengguna/kuitansi memancarkan
`AuditLogEvent` (`snack-common`) yang disimpan `@TransactionalEventListener(AFTER_COMMIT)`.
Baris audit karena itu BISA hilang bila penyimpanannya gagal sementara perubahannya sudah
commit — harga yang dibayar supaya jejak audit tak pernah membatalkan perubahan yang sah.
Listener biasa merusak arah sebaliknya: ia mencatat perubahan yang ternyata di-rollback,
yakni jejak atas sesuatu yang tidak pernah terjadi. Jalur `system_settings` (UC-O-25)
sengaja TIDAK dipindah ke event dan tetap sinkron di dalam transaksi.

#### UC-O-25 — Kelola Pengaturan Sistem

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-O-25 |
| **Nama** | Kelola Pengaturan Sistem |
| **Aktor Utama** | Owner |
| **Deskripsi** | Mengubah kebijakan global (identitas UMKM, ambang bawaan, format cetak) tanpa menyentuh kode. |
| **Pemicu** | Owner membuka menu Pengaturan. |
| **Prakondisi** | Owner punya `settings:manage`. |
| **Pascakondisi** | 1. Nilai tersimpan.<br/>2. Cache pengaturan dibatalkan setelah commit agar langsung berlaku.<br/>3. Setiap kunci yang benar-benar BERUBAH melahirkan satu baris `audit_logs` (FR-SET-09). |
| **Hak Akses** | `settings:read` (baca), `settings:manage` (ubah) |
| **Endpoint** | `GET /system-settings?category=`, `PUT /system-settings/{key}`, `PUT /system-settings` (bulk) |
| **Status** | ✅ (3 Sep 2026) |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka Pengaturan. | Memuat 12 pengaturan yang ter-seed, terurut per kategori (urutan ditetapkan server). |
| 2 | Mengubah nilai. | Perubahan tertahan sebagai DRAF di layar; bar aksi menyebut berapa yang belum tersimpan. |
| 3 | Menekan Simpan. | Memanggil bulk `PUT /system-settings` berisi HANYA yang berubah, memvalidasi rentangnya, mencatat audit, lalu membatalkan cache. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Nilai di luar rentang yang sah | **400 `VALIDATION_FAILED`** dengan penjelasan rentangnya. Pada bulk, SELURUH kunci bermasalah disebut dalam satu pesan dan **tak satu pun** nilai tersimpan — layar punya satu tombol Simpan, jadi simpanan separuh adalah keadaan yang tak pernah dilihat siapa pun. |
| E2 | Kunci tidak dikenal | **404 `RESOURCE_NOT_FOUND`** menyebut kuncinya. |
| E3 | Baris dikunci sistem (`is_editable = false`) | **422 `SETTING_NOT_EDITABLE`**. Bukan 403: pemanggilnya PUNYA `settings:manage` — yang menolak barisnya, bukan haknya. |
| E4 | Satu kunci dikirim dua kali dalam satu bulk | **400 `VALIDATION_FAILED`** — dua nilai untuk satu kunci tak punya jawaban benar, dan memenangkan yang terakhir menyimpan diam-diam nilai yang tak dilihat pengguna. |

**Catatan implementasi.** Nilai yang dikirim SAMA dengan yang tersimpan tidak ditulis dan
tidak melahirkan baris audit (no-op guard) — tanpa itu satu tekan Simpan atas seluruh form
menumpuk 12 baris audit yang tak menjelaskan apa pun.

**Logo UMKM (FR-SET-10) terpasang** lewat presign yang sudah ada (`kind: "BRANDING"` tanpa
`tripId`), bukan endpoint multipart tersendiri — `POST /system-settings/logo` tidak dibuat.
Nilai `umkm_logo_url` divalidasi sebagai berkas milik bucket kita sendiri: alamat dari server
lain ditolak, sebab logo TERCETAK di kepala struk dan alamat asing bisa berubah isinya setelah
dokumennya diserahkan.

**FR-SET-04..08 belum terpasang** — nilai di grup Nilai Bawaan tersimpan tetapi belum dibaca
modul mana pun, dan layar MENGATAKAN itu. Setelan yang bisa diubah tapi tak berefek adalah
setelan yang berbohong; keterangannya dihapus begitu konsumennya dipasang.

#### UC-O-26 — Export Laporan

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-O-26 |
| **Nama** | Export Laporan |
| **Aktor Utama** | Owner |
| **Deskripsi** | Menyerahkan laporan ke akuntan atau pemeriksa pajak dalam bentuk yang bisa mereka olah. |
| **Pemicu** | Owner memerlukan berkas laporan. |
| **Prakondisi** | Owner punya `report:export`. |
| **Pascakondisi** | Berkas laporan tersedia untuk diunduh dari riwayat ekspor. |
| **Hak Akses** | `report:export` |
| **Endpoint** | `POST /report-exports`, `GET /report-exports`, `GET /report-exports/{id}`, `GET /report-exports/{id}/download` (§19) |
| **Status** | ✅ 5 Sep 2026 |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Memilih jenis laporan (penjualan, umur piutang, stok, aktivitas operasional, FOC, performa sales, penutupan trip) dan periodenya. | Memvalidasi rentangnya; menolak yang terbalik (`VALIDATION_FAILED`) atau lebih panjang dari 366 hari (`REPORT_EXPORT_PERIOD_TOO_LONG`) SEBELUM job lahir. |
| 2 | Memilih format Excel `.xlsx` atau PDF. | — |
| 3 | Menekan Buat berkas. | Menuliskan JOB berstatus `PENDING` lalu langsung membalas — perakitannya di latar. |
| 4 | Menunggu di daftar riwayat. | Poller `@Scheduled` mengambil job, merakit berkasnya, lalu menandainya `SUCCEEDED`. Daftar riwayat menyegar dirinya sendiri tiap 10 detik selama masih ada job berjalan. |
| 5 | Menekan Unduh. | Mengalirkan berkasnya ber-`Content-Disposition: attachment`. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Periode sangat panjang | **SELURUH ekspor** dijalankan sebagai pekerjaan latar, bukan hanya yang panjang — dua jalur (sinkronus untuk yang pendek, latar untuk yang panjang) berarti dua bentuk kegagalan yang harus ditangani layar, dan ambang pemisahnya tak pernah bisa ditebak dari periode saja. Pemberitahuannya lewat **daftar riwayat yang menyegar diri**, bukan notifikasi: modul notifikasi masih kosong, dan owner memang sedang berada di layar itu. |
| A2 | Server dimulai ulang saat job sedang dirakit | Poller menandai job yang tertinggal `RUNNING` melewati 10 menit sebagai `FAILED` ber-`REPORT_EXPORT_INTERRUPTED`. Sengaja BUKAN diulang otomatis: kegagalan yang sebabnya tak diketahui akan mengulang dirinya tanpa henti. Owner yang membuat ulang. |
| A3 | Berkas sudah lewat masa simpan (7 hari) | Byte-nya disapu, tetapi BARIS riwayatnya tetap berdiri sampai 90 hari. Tombol unduh mati dan barisnya berbunyi "Berkas sudah dibersihkan" — riwayat yang lenyap bersama berkasnya membuat owner mengira ekspornya tak pernah terjadi. Memanggil unduhannya langsung dibalas 410 `REPORT_EXPORT_FILE_EXPIRED`, bukan 404. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Tidak ada data pada periode itu | Berkas tetap dibuat, berisi keterangan yang MENYEBUT periodenya ("Tidak ada data pada periode 1 Agu 2026 – 31 Agu 2026"). Job tetap `SUCCEEDED` ber-`rowCount` 0, dan layar memajangnya "Siap · tidak ada data" — bukan "Gagal". Berkas kosong tanpa keterangan tak bisa dibedakan dari kegagalan. Aturannya hidup di WRITER, satu tempat untuk ketujuh laporan. |
| E2 | Hasilnya melebihi 50.000 baris | Ditolak `REPORT_EXPORT_TOO_LARGE`; berkasnya TIDAK dipotong diam-diam, sebab berkas terpotong tanpa keterangan adalah berkas yang totalnya salah dan penerimanya tak punya cara tahu. |
| E3 | Job milik pengguna lain | Dibalas **404, bukan 403** — 403 mengonfirmasi bahwa id itu ada, dan id ekspor laporan keuangan tidak perlu bisa dikonfirmasi keberadaannya oleh yang tak berhak. |

**Catatan implementasi yang layak diwariskan**

- **Berkasnya disimpan sebagai BYTEA di baris job, bukan di MinIO.** Bucket berkas bukti
  sengaja *public-read* dengan URL permanen (`ObjectStorageSigner`) — bentuk yang benar
  untuk foto kunjungan, tapi laporan piutang tidak boleh punya alamat yang bisa dibuka
  tanpa sesi. Konsekuensinya backend tak perlu bisa menulis objek sendiri (yang ada hanya
  `S3Presigner`), sehingga `snack-common` tak tersentuh sama sekali.
- **Builder menghasilkan DATA, writer menghasilkan BYTE.** Itulah yang membuat 7 laporan ×
  2 format bukan 14 kelas — dan yang membuat laporan kedelapan cukup menambah satu builder
  tanpa menyentuh satu baris pun kode format berkas.
- **Umur piutang berlingkup POSISI, bukan periode — dan posisinya boleh tanggal LAMPAU.**
  Sisanya direkonstruksi dari `sales.receipt_invoice_allocations`: hanya alokasi dari
  kuitansi yang sudah diterima pada tanggal itu dan belum dibatalkan pada tanggal itu
  (`voided_at > asOf` berarti saat itu uangnya memang sudah ada). **`invoices.paid_amount`
  sengaja TIDAK dipakai** — ia kolom denormalisasi yang selalu berisi keadaan hari ini, dan
  memakainya bersama tanggal lampau menerbitkan laporan yang BERBOHONG dengan rapi: ember
  umurnya bergeser mengikuti tanggal, tapi sisa tagihannya tetap angka hari ini. Formnya
  tetap SATU pemilih tanggal, sebab saldo punya posisi, bukan rentang.
- **Pembatalan pun berlingkup waktu.** `sales.invoices` dan `sales.quotations` mendapat
  `voided_at` / `voided_by_user_id` / `void_reason` (5 Sep 2026) justru untuk ini: tagihan
  yang dibatalkan Oktober MEMANG piutang pada Agustus, dan menyaringnya lewat `status`
  akan menghapus utang yang saat itu benar-benar ada. **CHECK constraint membuat `VOID`
  tanpa `voided_at` mustahil** — tanpa itu kolomnya akan kosong tepat pada baris yang
  membuatnya dibutuhkan. Diisi `ActivityCancelServiceImpl`, satu-satunya jalur yang
  menerbitkan `VOID`, memakai `canceledAt` yang SAMA dengan kelima dokumen lain: pembatalan
  adalah satu kejadian, dan lima stempel waktu yang berbeda beberapa milidetik membuat
  urutan pembalikan terlihat seolah bertahap.
- **Invoice `VOID` dan FOC batal IKUT**, dikendalikan saringan status dan ditandai
  kolomnya sendiri. Penyimpangan SADAR dari aturan modul penjualan, yang di seluruh
  kontrak agregat lain selalu membuangnya: berkas ini dibaca pemeriksa pajak, dan nomor
  dokumen yang bolong justru yang paling perlu bisa dijelaskan.

#### UC-O-28 — Batalkan Pembayaran (Void Receipt)

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-O-28 |
| **Nama** | Batalkan Pembayaran |
| **Aktor Utama** | Owner |
| **Aktor Sekunder** | Sales Staff (yang melaporkan kekeliruannya) |
| **Deskripsi** | Membatalkan penerimaan uang yang salah dicatat, dan mengembalikan invoice-invoice yang terlanjur dilunasinya ke keadaan semula. |
| **Pemicu** | Sales melaporkan salah ketik nominal, atau pembayaran yang ternyata tidak pernah terjadi. |
| **Prakondisi** | 1. Owner punya `receipt:void`.<br/>2. Receipt berstatus `ACTIVE`. |
| **Pascakondisi** | 1. Receipt berstatus `VOID` beserta `voidedAt`, `voidedByUserId`, dan `voidReason`.<br/>2. Seluruh alokasinya dibalik: tiap `invoices.paidAmount` dikurangi `allocatedAmount`.<br/>3. Status tiap invoice dihitung ulang dari nilai barunya.<br/>4. Baris receipt dan alokasinya tidak dihapus. |
| **Hak Akses** | `receipt:void` — Owner saja, sengaja terpisah dari `receipt:create` milik sales |
| **Endpoint** | `POST /receipts/{id}/void` (§8.8) |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka kartu Riwayat pembayaran pada halaman piutang outlet. | Menampilkan daftar kuitansi; baris `VOID` tetap dipajang dan ditandai. |
| 2 | Menekan Batalkan Pembayaran. | Membuka dialog yang meminta alasan — wajib. |
| 3 | Mengisi alasan lalu menegaskan. | Memanggil `POST /receipts/{id}/void`. |
| 4 | — | Membalik seluruh alokasi dan menghitung ulang status tiap invoice dalam satu transaksi. |
| 5 | Meminta sales mencatat receipt baru yang benar. | — |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Mengapa seluruhnya, bukan sepotong | Satu receipt bisa melunasi invoice dari beberapa kunjungan dan trip. Membalik seluruhnya membuat `totalAmount` terurai penuh sehingga tidak ada uang mengambang; membalik sepotong menyisakan selisih antara uang yang fisiknya diterima dan yang tercatat teralokasi. |
| A2 | Membuka jalan pembatalan kunjungan | Sesudah receipt dibatalkan, penjaga `RECEIPT_SPANS_OTHER_INVOICES` di UC-S-08 tidak lagi menyala. |
| A3 | Receipt tanpa kunjungan | Pelunasan piutang lama dan walk-in yang sudah lewat tetap bisa dibatalkan lewat jalur ini. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Sudah pernah dibatalkan | **422 `RECEIPT_ALREADY_VOID`**. |
| E2 | Alasan kosong | **400 `VALIDATION_FAILED`**. Pembatalan uang masuk tanpa sebab tidak bisa dipertanggungjawabkan; ditegakkan sampai ke CHECK di DDL, bukan hanya di service. |

#### UC-O-29 — Catat Pembayaran Masuk Rekening Owner

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-O-29 |
| **Nama** | Catat Pembayaran Masuk Rekening Owner |
| **Aktor Utama** | Owner |
| **Deskripsi** | Menutup piutang outlet yang melunasi langsung ke owner — tanpa sales, tanpa trip. |
| **Pemicu** | Outlet melunasi tagihannya lewat transfer ke rekening owner, mis. saat tidak ada trip berjalan sama sekali. |
| **Prakondisi** | 1. Owner punya `receipt:create_office`.<br/>2. Outlet punya invoice `UNPAID` atau `PARTIAL`. |
| **Pascakondisi** | 1. Kuitansi lahir dengan `tripId` kosong.<br/>2. Uangnya dialokasikan FIFO terlama-dulu ke invoice terpilih.<br/>3. `invoices.paidAmount` naik dan statusnya diperbarui.<br/>4. Piutang outlet menyusut seketika. |
| **Hak Akses** | `receipt:create_office` — Owner saja |
| **Endpoint** | `POST /receipts/office` (§8.5a) |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka `/owner/receivables/[outletId]`. | Menampilkan daftar tagihan beredar. |
| 2 | Mencentang invoice yang hendak dilunasi. | Menghitung Σ sisa tagihan terpilih. |
| 3 | Menekan Catat pembayaran, memilih metode (tunai / transfer / keduanya), mengisi nominal, nomor referensi, dan catatan. | Menampilkan Σ sisa tagihan terpilih dan perkiraan invoice mana yang akan tertutup, sebelum dikirim. |
| 4 | Menegaskan. | Memanggil `POST /receipts/office`, mengalokasikan, dan memperbarui status invoice dalam satu transaksi. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Mengapa `tripId` kosong, bukan trip semu | Uang ini tak pernah lewat tangan sales. Menempelkannya ke trip mana pun membuat sales itu tampak kurang setor sebesar uang yang tidak pernah ia pegang. |
| A2 | Mengapa endpoint tersendiri | `POST /receipts` (jalur sales lapangan) tetap mewajibkan `tripId`. Menjadikannya opsional berarti entri outbox sales yang kehilangan `tripId` diterima diam-diam sebagai kuitansi kantor — uangnya hilang dari rekonsiliasi setoran trip tanpa satu pun galat. |
| A3 | Tanpa unggahan bukti | Jalur ini menuntut `transferRef` dan layarnya tidak menampilkan tombol unggah — menawarkannya membuat owner mengira sudah menyimpan bukti yang tak pernah terkirim. |
| A4 | Tunai kantor tidak masuk KPI kas | KPI "Kas Belum Disetor" menyaring kuitansi yang punya trip. Kas yang diterima owner di kantor sudah di tangan owner; menghitungnya sebagai "belum disetor" membuat owner menagih setoran pada dirinya sendiri. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Kelebihan bayar | **400 `VALIDATION_FAILED`**. Kelebihannya tidak disimpan sebagai saldo; sistem ini tak mengenal deposit. |
| E2 | Transfer tanpa nomor referensi | **400 `VALIDATION_FAILED`**. Ditolak berlapis: skema di klien, service di server, dan CHECK di DDL. |
| E3 | Invoice bukan milik outlet, atau sudah lunas/batal | **400 `VALIDATION_FAILED`** atau **422 `INVOICE_ALREADY_PAID`**. |
| E4 | Invoice walk-in | Tidak terjangkau jalur ini: walk-in tak punya outlet. Memang bukan kasusnya — walk-in dibayar tunai di tempat dan tak pernah menjadi piutang. |
| E5 | Salah catat | Dikoreksi lewat UC-O-28, bukan dengan menghapus baris. |

---

> **Kenapa use case ini ada.** Sebelumnya tabel `receipts` tidak punya status sama sekali:
> sekali tertulis ia permanen, sehingga kuitansi yang salah input **tidak punya jalan koreksi
> mana pun**. Memakai refund sebagai gantinya keliru — ia mengarang kejadian "pelanggan bayar
> lalu kami kembalikan" yang tak pernah terjadi. Refund sendiri dicabut seluruhnya 14 Agu
> 2026, jadi void kuitansi kini SATU-SATUNYA jalan koreksi uang masuk.
>
> **Kenapa Owner.** Pemisahan yang sama seperti top-up: sales mengajukan, owner memutuskan.
> Yang menentukan bukan sekadar simetri — void kuitansi **tidak menggerakkan stok**, jadi
> penyalahgunaannya tak tertangkap opname van, dan rekonsiliasi setoran pun buta terhadapnya
> sebab setoran-seharusnya ikut turun sebesar kuitansi yang di-void. Bandingkan dengan
> pembatalan kunjungan (UC-S-08), yang mengembalikan barang ke van sehingga selisihnya
> **tertangkap** opname — itulah sebabnya yang satu boleh dilakukan sales sendiri dan yang
> lain tidak.

### 4.3 UC-W — Use Case Warehouse Staff

#### UC-W-01 — Lihat Dashboard Gudang

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-W-01 |
| **Nama** | Lihat Dashboard Gudang |
| **Aktor Utama** | Warehouse Staff |
| **Deskripsi** | Mengetahui keadaan gudang hari ini dalam satu layar. |
| **Pemicu** | Staf login, atau menekan menu Dashboard. |
| **Prakondisi** | Punya `dashboard:view_warehouse`. |
| **Pascakondisi** | Murni baca. |
| **Hak Akses** | `dashboard:view_warehouse` |
| **Endpoint** | `GET /dashboard/warehouse` (§14.2) |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka dashboard. | Merakit jumlah produk, nilai stok, mutasi masuk/keluar/penyesuaian hari ini, jumlah produk stok menipis, dan pergerakan terakhir. |
| 2 | — | Menampilkan KPI dan daftar ringkas. |
| 3 | — | Menampilkan banner antrean di atas ringkasan: top-up berstatus `PENDING` dan trip `PLANNED` yang menunggu vannya dimuat. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Sengaja tanpa angka uang penjualan | Gudang tidak memegang `invoice:read`; dashboard-nya berbicara dalam satuan barang, bukan rupiah penjualan. |
| A2 | Baris antrean bernilai nol | Tidak dirender sama sekali. Baris yang tak berhak dilihat pengguna itu dihilangkan, sedangkan baris yang gagal dimuat tetap tampil dan mengaku tidak tahu. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Sebagian sumber gagal | Kartu tetap dirender dengan tanda "—". Banner yang diam saat gagal berbunyi persis seperti banner yang diam karena tak ada pekerjaan. |

#### UC-W-02 — Catat Batch Produksi

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-W-02 |
| **Nama** | Catat Batch Produksi |
| **Aktor Utama** | Warehouse Staff |
| **Deskripsi** | Mencatat barang jadi yang masuk gudang — satu-satunya pintu masuk stok baru ke sistem. |
| **Pemicu** | Produksi selesai; barang jadi tiba di gudang. |
| **Prakondisi** | 1. Punya `stock:movement`.<br/>2. Produk sudah terdaftar. |
| **Pascakondisi** | 1. `ProductionBatch` tercatat dengan nomor `PB-MMyy-NNNNNN`.<br/>2. Movement `IN` ke lokasi gudang, `refType = PRODUCTION`.<br/>3. Saldo bertambah per (produk, lokasi, kondisi). |
| **Hak Akses** | `stock:movement` (tulis), `stock:view` (baca riwayat) |
| **Endpoint** | `POST /production-batches`, `GET /production-batches` (§5.1) |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka Batch Produksi lalu menekan Tambah. | Membuka formulir dan mengusulkan kode batch (mis. `SNJ-0813`), tidak memaksakannya. |
| 2 | Memilih produk dan jumlah per kondisi (`GOOD`/`OBBF`/`SPOILED`). | Menyebutkan efek sampingnya sebelum disimpan: "menambah stok baik sebanyak … di Gudang Utama". |
| 3 | Menekan Simpan. | Memanggil `POST /production-batches`, membangkitkan nomor dokumen, menulis movement, dan memutakhirkan saldo dalam satu transaksi. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Barang berkondisi `OBBF` | Tetap dicatat dan tetap terhitung sebagai layak jual. Memisahkannya penting untuk penentuan harga dan penelusuran, bukan untuk mengeluarkannya dari stok. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Jumlah nol atau negatif | **400 `VALIDATION_FAILED`**. |
| E2 | Gagal membangkitkan nomor dokumen | **500 `DOC_NO_GENERATION_FAILED`**; seluruh transaksi dibatalkan sehingga tidak ada batch tanpa nomor. |

#### UC-W-03 — Catat Pergerakan Stok Manual

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-W-03 |
| **Nama** | Catat Pergerakan Stok Manual |
| **Aktor Utama** | Warehouse Staff |
| **Deskripsi** | Mencatat perpindahan atau penyesuaian yang tidak punya dokumen sumber sendiri. |
| **Pemicu** | Ada perpindahan fisik atau koreksi yang tidak diterbitkan dokumen lain. |
| **Prakondisi** | Punya `stock:movement`. |
| **Pascakondisi** | 1. Movement tercatat dengan `refType = MANUAL` dan nomor dokumen kosong — ia memang tidak punya dokumen induk.<br/>2. Saldo termutakhirkan. |
| **Hak Akses** | `stock:movement` |
| **Endpoint** | `POST /stock/movements`, `GET /stock/movements` (§5.2) |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Memilih MAKSUD pergerakan: "Pindah lokasi", "Barang masuk", "Penyesuaian tambah", atau "Penyesuaian kurang". | Menampilkan hanya isian lokasi yang relevan, sehingga kombinasi bertentangan tak bisa diketik. |
| 2 | Memilih produk, kondisi, jumlah, lokasi asal/tujuan, dan keterangan. | Mengunci `refType` ke `MANUAL` tanpa menanyakannya. |
| 3 | Menekan Simpan. | Memanggil `POST /stock/movements` dan memutakhirkan saldo. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Maksud "Pindah lokasi" (`TRANSFER`) | Menuntut lokasi asal dan tujuan; menghasilkan pasangan keluar-masuk sehingga jumlah total tetap. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Stok asal tidak cukup | **422 `STOCK_INSUFFICIENT`**. |
| E2 | Sales mencoba memakai jalur ini | Hak aksesnya sengaja tidak diberikan ke sales. Sales memindahkan stok hanya lewat dokumen yang punya jejak — bukan lewat pintu bebas yang bisa dipakai mengarang mutasi. |

#### UC-W-04 — Lihat Saldo Stok per Lokasi & Kondisi

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-W-04 |
| **Nama** | Lihat Saldo Stok per Lokasi & Kondisi |
| **Aktor Utama** | Warehouse Staff |
| **Aktor Sekunder** | Owner, Sales Staff (sales hanya untuk vannya — UC-S-23) |
| **Deskripsi** | Mengetahui berapa banyak barang ada, di mana, dan dalam kondisi apa. |
| **Pemicu** | Staf membuka menu Saldo Stok. |
| **Prakondisi** | Punya `stock:view`. |
| **Pascakondisi** | Murni baca. |
| **Hak Akses** | `stock:view` |
| **Endpoint** | `GET /stock/balances`, `GET /stock/balances/summary` (§5.3) |
| **Status** | ✅ — layar baca-saja tanpa satu pun aksi tulis |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka Saldo Stok. | Menampilkan saldo per produk, lokasi, dan kondisi. |
| 2 | Menyaring menurut produk, lokasi, atau kondisi. | Memuat ulang sesuai saringan. |
| 3 | — | Menampilkan ringkasan per produk yang memisahkan layak jual (`GOOD` + `OBBF`) dari rusak (`SPOILED`). |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Lokasi bukan hanya gudang | Lokasi bertipe `VAN`, `CARGO_IN_TRANSIT`, dan `CARGO_TITIP` ikut terlihat. Van adalah lokasi stok kelas satu — itulah yang membuat seluruh alur trip bisa dinyatakan sebagai pergerakan stok biasa. |
| A2 | Mengapa tidak ada tombol ubah saldo | Saldo adalah AKIBAT dari batch, muat van, penjualan, opname, dan mutasi. Tombol "ubah saldo" akan menjadi jalur mutasi kedua. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Produk tanpa saldo | Ditampilkan sebagai 0, bukan disembunyikan: "nol" adalah jawaban yang berguna di layar stok. |

#### UC-W-05 — Pantau Produk Stok Menipis

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-W-05 |
| **Nama** | Pantau Produk Stok Menipis |
| **Aktor Utama** | Warehouse Staff |
| **Deskripsi** | Mengetahui produk mana yang perlu segera diproduksi, agar bisa berkoordinasi lebih awal. |
| **Pemicu** | Staf membuka Saldo Stok, atau menerima notifikasi `LOW_STOCK`. |
| **Prakondisi** | Produk punya `lowStockThreshold`. |
| **Pascakondisi** | Murni baca. |
| **Hak Akses** | `stock:view` |
| **Endpoint** | `GET /stock/balances/low-stock` (§5.3) |
| **Status** | ✅ — bukan layar tersendiri; bannernya didatangkan ke atas layar Saldo Stok |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka Saldo Stok. | Menampilkan banner produk yang saldonya di bawah ambang, di ATAS daftar. |
| 2 | Membaca daftar itu. | — |
| 3 | Berkoordinasi dengan produksi. | — |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Notifikasi mendatanginya | Notifikasi `LOW_STOCK` mendatangkan daftar ini sehingga tidak harus diingat sendiri (UC-G-05). |
| A2 | Mengapa banner, bukan halaman | Daftar saldo diurut backend, bukan menurut kegentingan, jadi produk yang hampir habis bisa terkubur di halaman ketiga justru saat ia paling perlu dilihat. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Ambang belum diisi | Produk itu tidak pernah muncul di daftar. Layar produk perlu menandai produk tanpa ambang, karena diam bukan berarti aman. |
| E2 | Banner gagal dimuat | Tetap tampil dan mengaku tidak tahu; kosong berarti semua di atas ambang. Ketiga keadaan itu dibedakan. |

#### UC-W-06 — Stock Opname Gudang

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-W-06 |
| **Nama** | Stock Opname Gudang |
| **Aktor Utama** | Warehouse Staff |
| **Deskripsi** | Menyamakan stok sistem dengan stok fisik, dan mencatat selisihnya alih-alih menimpanya diam-diam. |
| **Pemicu** | Jadwal opname berkala. |
| **Prakondisi** | Punya `stock:opname`. |
| **Pascakondisi** | 1. `StockOpname` tercatat dengan nomor `OP-MMyy-NNNNNN`.<br/>2. Tiap baris menyimpan `systemQty`, `actualQty`, dan `discrepancy`.<br/>3. Movement `ADJUSTMENT` terbit dengan `refType = OPNAME_ADJUSTMENT`. |
| **Hak Akses** | `stock:opname` (tulis), `stock:view` (baca riwayat) |
| **Endpoint** | `POST /stock/opnames`, `GET /stock/opnames` (§5.4) |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka Opname lalu menekan Tambah, memilih lokasi. | Memuat `systemQty` tiap pasangan (produk, kondisi). |
| 2 | Memasukkan `actualQty` hasil hitung fisik. | Menghitung selisih tiap baris lewat `computeOpnameDiscrepancies`, bukan menghitung ulang di layar. |
| 3 | Menekan Simpan. | Menolak selama masih ada baris kosong, lalu menerbitkan penyesuaian dan menetapkan status `COMPLETED`. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Menyimpan sebagai `DRAFT` | Hitungan besar bisa dijeda dan dilanjutkan. Penyesuaian baru terbit saat statusnya `COMPLETED`. |
| A2 | Isian kosong bukan nol | Baris yang terlewat dihitung akan MENGHAPUS seluruh saldonya, jadi Simpan menolak selama masih ada baris kosong. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Selisih sangat besar | Tidak diblokir, tetapi tercatat apa adanya dan terlihat owner. Opname yang menolak angka mengejutkan akan mendorong orang membulatkan angkanya. |

#### UC-W-07 — Lihat Riwayat Pergerakan & Opname

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-W-07 |
| **Nama** | Lihat Riwayat Pergerakan & Opname |
| **Aktor Utama** | Warehouse Staff |
| **Deskripsi** | Menelusuri asal-usul sebuah angka stok — kenapa ia menjadi sebesar itu. |
| **Pemicu** | Staf mempertanyakan sebuah saldo. |
| **Prakondisi** | Punya `stock:view`. |
| **Pascakondisi** | Murni baca. |
| **Hak Akses** | `stock:view` |
| **Endpoint** | `GET /stock/movements`, `GET /stock/opnames` (§5.2, §5.4) |
| **Status** | ✅ — riwayatnya hidup di layar yang sama dengan pencatatannya, bukan di layar "riwayat" tersendiri |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka Pergerakan Stok. | Menampilkan riwayat di layar yang sama dengan tempat mencatatnya. |
| 2 | Menyaring menurut produk, lokasi, jenis, `refType`, dan tanggal. | Memuat ulang sesuai saringan. |
| 3 | — | Menampilkan nomor dokumen sumber tiap baris, sehingga bisa ditelusuri ke batch, quotation, atau opname yang menerbitkannya. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Baris ber-`refType` `MANUAL` | Nomor dokumennya kosong; yang terbaca adalah keterangan yang diketik pencatatnya. Karena itulah keterangan pada UC-W-03 penting. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Gagal dimuat | Panel gagal-muat dengan pesan dari katalog kode kesalahan §16.2. |

#### UC-W-09 — Muat Van H-1 (Van Loading)

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-W-09 |
| **Nama** | Muat Van H-1 |
| **Aktor Utama** | Warehouse Staff |
| **Aktor Sekunder** | Sales Staff (menyaksikan dan menerima muatan) |
| **Deskripsi** | Memindahkan stok dari gudang ke van sebelum trip berangkat, dengan daftar muat yang bisa dicocokkan. |
| **Pemicu** | Ada trip berstatus `PLANNED`, biasanya H-1. |
| **Prakondisi** | 1. Punya `van_loading:create` dan `trip:read`.<br/>2. Trip `PLANNED` sudah dibuat owner (UC-O-16).<br/>3. Van kosong — van dimuat dari nol tiap trip. |
| **Pascakondisi** | 1. `TripVanLoading` beserta itemnya tercatat.<br/>2. Movement `TRANSFER` gudang → van, `refType = VAN_LOADING`, diagregasi per (produk, kondisi).<br/>3. Trip berubah menjadi `IN_PROGRESS`. |
| **Hak Akses** | `van_loading:create` — keluarga hak akses sendiri, bukan `stock:movement` yang juga membuka mutasi manual |
| **Endpoint** | `POST /trips/{id}/van-loadings` (§6.1) |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka trip `PLANNED` lalu menekan Muat Van. | Membuka layar draf ber-baris. |
| 2 | Menyusun daftar muat per bungkus: `packageLabel`, `packageType` (`KARDUS`/`PLASTIK`/`LOOSE`), produk, kondisi, jumlah, berat. | Menahan baris sebagai draf di klien dan menyebutkan berapa kemasan serta pcs yang belum tersimpan pada bar aksi lengket. |
| 3 | Sales memeriksa fisiknya terhadap daftar. | — |
| 4 | Menekan Simpan. | Mengirim seluruh baris sekali jalan, memindahkan stok, dan menjalankan trip. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Mengapa per bungkus | Yang dibongkar di lapangan adalah kardus dan plastik, bukan angka jumlah. Daftar muat yang berbicara dalam satuan bungkus bisa dicocokkan tanpa membuka semuanya. |
| A2 | Beberapa baris untuk produk yang sama | Bentuk yang BENAR — dua kardus. Penggabungannya menjadi movement per (produk, kondisi) adalah urusan backend; menggabungkan di layar menghapus label kardus yang justru jadi alasan packing list ada. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Stok gudang tidak cukup | **422 `STOCK_INSUFFICIENT`**; tidak ada yang berpindah sebagian. |
| E2 | Trip sudah `IN_PROGRESS` | Ditolak. Penambahan stok di tengah trip adalah top-up (UC-W-13 / UC-S-17), bukan muat van. |

#### UC-W-10 — Opname Van Akhir Trip

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-W-10 |
| **Nama** | Opname Van Akhir Trip |
| **Aktor Utama** | Warehouse Staff |
| **Deskripsi** | Menghitung fisik sisa muatan van saat sales kembali, sebelum trip ditutup. |
| **Pemicu** | Sales kembali ke gudang. |
| **Prakondisi** | Trip masih `IN_PROGRESS`. |
| **Pascakondisi** | 1. `StockOpname` dengan lokasi van dan `tripId` terisi.<br/>2. Selisih antara catatan sistem dan barang fisik tercatat. |
| **Hak Akses** | `stock:opname` |
| **Endpoint** | `POST /stock/opnames` dengan `tripId` (§5.4) |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka Opname lalu memilih lokasi bertipe `VAN`. | Memunculkan isian trip HANYA bila lokasinya bertipe `VAN`, dan menyaring pilihannya ke trip yang memakai van itu. |
| 2 | Memasukkan hitungan fisik per produk dan kondisi. | Menghitung selisih tiap baris. |
| 3 | Menekan Simpan. | Memanggil `POST /stock/opnames` dengan `tripId` dan menerbitkan penyesuaian. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Mengapa gudang, bukan sales | Sales adalah pihak yang selisihnya akan dipertanggungjawabkan. Yang menghitung dan yang dihitung sebaiknya bukan orang yang sama. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Trip sudah `CLOSED` | **422 `TRIP_NOT_ACTIVE`**. Opname van harus mendahului penutupan (UC-O-17). |

#### UC-W-11 — Kembalikan Sisa Stok Van ke Gudang

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-W-11 |
| **Nama** | Kembalikan Sisa Stok Van ke Gudang |
| **Aktor Utama** | Warehouse Staff |
| **Deskripsi** | Mengosongkan van sampai saldonya nol, agar trip berikutnya dimuat dari keadaan yang pasti. |
| **Pemicu** | Opname van (UC-W-10) sudah selesai. |
| **Prakondisi** | Opname van sudah selesai. |
| **Pascakondisi** | 1. Barang layak jual dipindah van → gudang.<br/>2. Barang `SPOILED` dihapusbukukan.<br/>3. Saldo van menjadi nol. |
| **Hak Akses** | `stock:movement` |
| **Endpoint** | `POST /stock/movements` (§5.2) |
| **Status** | ✅ — dilayani layar mutasi yang sama dengan UC-W-03 |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membaca hasil opname van. | Menampilkan saldo van terkini. |
| 2 | Memindahkan `GOOD` dan `OBBF` kembali ke gudang lewat maksud "Pindah lokasi". | Menerbitkan movement `TRANSFER`. |
| 3 | Menghapusbukukan `SPOILED` lewat maksud "Penyesuaian kurang". | Menerbitkan movement `ADJUSTMENT`. |
| 4 | Memastikan saldo van nol. | Menampilkan saldo nol; barulah trip boleh ditutup. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Masih ada barang tertitip | Titip yang belum diambil tidak ada di van — ia berada di lokasi `CARGO_TITIP` sendiri dan boleh bertahan melewati trip. Saldo van tetap bisa nol. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Saldo van belum nol saat penutupan | Penutupan trip ditolak (UC-O-17 E1). |

#### UC-W-12 — Kirim Cargo ke Titik Rute

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-W-12 |
| **Nama** | Kirim Cargo ke Titik Rute |
| **Aktor Utama** | Warehouse Staff |
| **Aktor Sekunder** | Sales Staff (yang akan mengambil), ekspedisi (di luar sistem) |
| **Deskripsi** | Mengirim tambahan stok lewat ekspedisi ke titik di tengah rute, agar sales tidak perlu kembali ke gudang. |
| **Pemicu** | Ada permintaan top-up dari sales, atau inisiatif gudang. |
| **Prakondisi** | Punya `cargo:create`; stok gudang mencukupi. |
| **Pascakondisi** | 1. `CargoShipment` tercatat dengan nomor `CG-MMyy-NNNNNN`, status `IN_TRANSIT`.<br/>2. Movement gudang → `CARGO_IN_TRANSIT`.<br/>3. Bila menyebut `topupRequestId`, permintaan itu menjadi `FULFILLED` atau `PARTIALLY_FULFILLED`. |
| **Hak Akses** | `cargo:create` (kirim), `cargo:read` (lihat semua) |
| **Endpoint** | `POST /cargo/shipments`, `GET /cargo/shipments`, `GET /cargo/shipments/{id}` (§6.2) |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka Cargo lalu menekan Tambah. | Bila datang dari kotak masuk top-up, menurunkan packing list dari permintaan itu — tetap dapat disunting. |
| 2 | Mengisi ekspedisi, nomor resi, loket tujuan, berat total, dan daftar muat per bungkus. | Memvalidasi isian. |
| 3 | Menekan Simpan. | Memanggil `POST /cargo/shipments` dan memindahkan stok ke lokasi transit — tidak lagi terhitung sebagai stok gudang, dan belum terhitung sebagai stok van. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Memenuhi permintaan sebagian | Jumlah yang dikirim boleh kurang dari yang diminta; permintaannya menjadi `PARTIALLY_FULFILLED`. Gudang yang menetapkan tujuan sebenarnya, karena gudang yang tahu loket mana yang dilayani ekspedisinya. |
| A2 | Memeriksa apa yang benar-benar diterima | Halaman rincian memajang packing list bersanding dengan jumlah terima per (produk, kondisi) berikut selisihnya. **Empat keadaan dipisah:** belum diambil · terima tak tercatat · terima cocok · N selisih. Yang kedua dan ketiga sama-sama berarti "tak ada selisih yang terlihat", tetapi yang satu karena sudah dihitung dan yang satu karena tak pernah dihitung. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Stok tidak cukup | **422 `STOCK_INSUFFICIENT`**. |
| E2 | Menandai kiriman sudah tiba | Tidak ada status `ARRIVED`. Gudang tidak punya cara mengetahui kapan barang tiba; statusnya langsung `PICKED_UP` saat sales mengambilnya (UC-S-18). |

#### UC-W-13 — Tanggapi Permintaan Top-up

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-W-13 |
| **Nama** | Tanggapi Permintaan Top-up |
| **Aktor Utama** | Warehouse Staff |
| **Aktor Sekunder** | Sales Staff (pengaju) |
| **Deskripsi** | Memutuskan permintaan tambahan stok dari lapangan: dipenuhi lewat cargo, atau ditolak dengan alasan. |
| **Pemicu** | Notifikasi `TOPUP_PENDING`. |
| **Prakondisi** | Punya `topup:fulfill`; ada permintaan berstatus `PENDING`. |
| **Pascakondisi** | Permintaan menjadi `FULFILLED`, `PARTIALLY_FULFILLED`, atau `REJECTED`. |
| **Hak Akses** | `topup:fulfill` (putuskan), `topup:read` (lihat) |
| **Endpoint** | `POST /topup-requests/{id}/reject`, `GET /topup-requests` (§6.3) |
| **Status** | ✅ — layar berbentuk KOTAK MASUK ber-banner antrean, hanya dua aksi |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka Kotak Masuk Top-up. | Menampilkan permintaan `PENDING` beserta banner antrean. |
| 2 | Membaca permintaan: trip, tujuan usulan, catatan, dan daftar barangnya. | — |
| 3 | Menekan Buat cargo. | Membuka panel cargo dengan `topupRequestId` terisi dan packing list yang diturunkan dari permintaan (UC-W-12); statusnya bergerak sendiri. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Menolak permintaan | Menekan Tolak lalu mengisi alasan; memanggil `POST /topup-requests/{id}/reject`. |
| A2 | Mengapa tidak ada tombol "Penuhi" tersendiri | Pemenuhan ADALAH pengiriman cargo. Tombol "Penuhi" yang tidak menerbitkan cargo hanya akan mengubah status tanpa memindahkan barang — status yang berbohong. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Alasan penolakan kosong | **400 `VALIDATION_FAILED`**. Sales perlu tahu apakah harus mengajukan ulang. |
| E2 | Permintaan sudah diproses | Ditolak; layar menyegarkan barisnya. |

---

### 4.4 UC-S — Use Case Sales Staff

Seluruh use case di bab ini harus bisa dijalankan **tanpa sinyal**, lalu terkirim sendiri
saat sinyal kembali — tanpa menggandakan data. Itulah sebabnya hampir semua mutasi di sini
bersifat idempoten.

#### UC-S-01 — Lihat Katalog Produk & Harga Outlet

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-S-01 |
| **Nama** | Lihat Katalog Produk & Harga Outlet |
| **Aktor Utama** | Sales Staff |
| **Deskripsi** | Mengetahui produk apa yang dibawa dan berapa harganya untuk outlet ini, agar tidak salah harga di depan pelanggan. |
| **Pemicu** | Sales membuka tab Produk. |
| **Prakondisi** | Sinkronisasi awal sudah pernah berjalan (UC-S-02). |
| **Pascakondisi** | Murni baca, seluruhnya dari SQLite lokal. |
| **Hak Akses** | `product:read` |
| **Endpoint** | (lokal; sumbernya `GET /sync/pull` §15.1) |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka tab Produk. | Membaca daftar dari cache lokal, bukan jaringan. |
| 2 | Memilih outlet. | Menghitung harga efektif untuk outlet itu lewat `@anekasnack/calc`, memakai item price code yang tersimpan. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Outlet tanpa golongan harga | Harga jatuh balik ke `product.basePrice`. |
| A2 | Mengapa sales tidak memegang `price_code:read` | Sinkronisasi mengirim item price code ber-id anonim beserta `priceCodeId` pada tiap outlet — tanpa kode, nama, maupun keterangan golongan harganya. Sales tidak perlu melihat daftar golongan harga beserta aturannya; yang dibutuhkan aplikasi hanya kunci untuk memasangkan outlet dengan angkanya. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Cache kosong karena belum pernah sinkron | Layar mengarahkan ke tab Sinkron, bukan menampilkan daftar kosong yang terbaca sebagai "tidak ada produk". |

#### UC-S-02 — Tarik Data Sinkronisasi (Pull)

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-S-02 |
| **Nama** | Tarik Data Sinkronisasi |
| **Aktor Utama** | Sales Staff |
| **Deskripsi** | Mengisi cache lokal dengan bekal kerja satu trip dalam satu perjalanan jaringan. |
| **Pemicu** | Aplikasi dibuka, sinkronisasi otomatis, atau tombol Sinkron ditekan. |
| **Prakondisi** | Ada sinyal dan sesi masih sah. |
| **Pascakondisi** | Cache SQLite berisi produk aktif, outlet yang ditugaskan, item price code, trip aktif beserta susunan rutenya, invoice beredar beserta baris dan nama outletnya, serta piutang — semuanya pada satu `syncedAt` yang sama. |
| **Hak Akses** | (terautentikasi) |
| **Endpoint** | `GET /sync/pull` (§15.1) |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka aplikasi atau menekan Sinkron. | Memanggil `GET /sync/pull?since=<syncedAt terakhir>`. |
| 2 | — | Mengembalikan potret yang konsisten pada satu titik waktu. |
| 3 | — | Menuliskannya ke SQLite dan menyimpan `syncedAt` baru. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Mengapa satu agregat, bukan tujuh endpoint | Bekal kerja satu trip terbatas dan saling terkait; tujuh panggilan berarti tujuh titik gagal dan tujuh potret berwaktu berbeda — invoice bisa merujuk outlet yang belum ikut terunduh. |
| A2 | Sinkronisasi pertama kali | Tanpa `since`, seluruh potret ditarik. |
| A3 | `since` diterima tetapi tidak menyaring | Server selalu mengirim potret penuh. Keputusan sadar: delta menuntut `updated_at` terawat di setiap tabel PLUS tombstone untuk baris yang dihapus, dan tanpa keduanya perubahan yang luput tidak pernah sampai sementara produk yang dinonaktifkan menetap selamanya di ponsel — keduanya tanpa satu pun tanda di layar. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Jaringan mati | Aplikasi tetap bekerja dari cache yang ada. Layar Sinkron menampilkan kapan terakhir berhasil — data lapangan selalu berumur, dan umurnya harus terlihat. |
| E2 | Sesi kedaluwarsa | Ditangani UC-G-02 (refresh *single-flight*), bukan dengan memaksa login ulang. |

#### UC-S-03 — Bekerja Offline & Kirim Antrian Outbox

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-S-03 |
| **Nama** | Bekerja Offline & Kirim Antrian Outbox |
| **Aktor Utama** | Sales Staff |
| **Deskripsi** | Mencatat transaksi tanpa sinyal dan mengirimkannya kemudian tanpa menggandakan apa pun. |
| **Pemicu** | Sales mencatat mutasi apa pun; atau sinyal kembali tersedia. |
| **Prakondisi** | — (justru dirancang untuk keadaan tanpa jaringan). |
| **Pascakondisi** | 1. Tiap mutasi masuk outbox lokal beserta `X-Idempotency-Key` (UUID v4) yang dibangkitkan saat DICATAT, bukan saat dikirim.<br/>2. Saat sinyal kembali, antrean dikuras berurutan menurut ketergantungan. |
| **Hak Akses** | (mengikuti hak akses tiap endpoint tujuannya) |
| **Endpoint** | §15.2, §15.3 — endpoint mutasi biasa ditambah `X-Idempotency-Key` |
| **Status** | 🟡 — mesin outbox lengkap dan ber-test; entity dokumen penjualan yang tersisa (`RECEIPT`, `CHECKOUT`) menunggu modulnya |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Mencatat transaksi. | Menulis data ke SQLite dan ke antrean, beserta kunci idempotensi. |
| 2 | — | Menampilkan hasilnya seketika — sales tidak menunggu jaringan. |
| 3 | — | Saat sinyal ada, mengirim antrean berurutan menurut ketergantungan: outlet → top-up → ambil cargo → kunjungan → quotation → receipt → biaya → foto → titip → ambil titipan → checkout terakhir. |
| 4 | — | Memakai endpoint mutasi biasa; tidak ada endpoint `/sync/push` tersendiri. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Kunci idempotensi dibangkitkan di awal | Itulah yang membuat pengiriman ulang aman: server mengenali kunci yang sama dan mengembalikan jawaban yang dulu, bukan membuat dokumen kedua. |
| A2 | Urutan mengikuti ALIRAN STOK | Stok masuk van mendahului dokumen penjualan yang memakainya; titip menyusul sesudahnya. Terbalik, penjualan yang sah di lapangan ditolak `STOCK_INSUFFICIENT` hanya karena urutan pengirimannya. |
| A3 | Sales salah mencatat | Entri antrean bisa DIBATALKAN lalu dicatat ulang lewat layar asalnya. Bentuknya batal-lalu-catat-ulang, BUKAN pengeditan payload: mengubah isi sambil mempertahankan kuncinya membuat server mengembalikan respons percobaan pertama untuk badan yang berbeda. |
| A4 | Tombol "Coba lagi" | Hanya pada entri MACET. Entri yang menunggu memang akan dicoba sendiri; tombol yang menjanjikan sesuatu yang toh terjadi membuat sales mengira antreannya macet. Percobaan ulang tidak mengganti kunci idempotensi. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Server menolak 4xx (mis. stok kurang) | Ditandai perlu ditinjau, bukan dicoba ulang lima kali. Penolakan 4xx tidak akan membaik dengan diulang. |
| E2 | Muatan antrean rusak | Dilempar sebagai `PermanentDispatchError` → langsung `needs_review`, tanpa menghabiskan jatah percobaan yang pasti gagal. |
| E3 | Terkirim dua kali karena jaringan putus di tengah | Server mengembalikan jawaban yang tersimpan. Aplikasi tidak menggandakan data lokal. |

#### UC-S-04 — Lihat Dashboard Sales

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-S-04 |
| **Nama** | Lihat Dashboard Sales |
| **Aktor Utama** | Sales Staff |
| **Deskripsi** | Mengetahui keadaan trip yang sedang dijalani: sudah berapa outlet didatangi, berapa keluar dari van, berapa tertagih, berapa kas di tangan, dan apa yang masih menunggu dikerjakan. |
| **Pemicu** | Sales membuka aplikasi; Beranda adalah tab pertama. |
| **Prakondisi** | Punya `dashboard:view_sales`. |
| **Pascakondisi** | Murni baca; responsnya di-cache ke SQLite. |
| **Hak Akses** | `dashboard:view_sales`; muatan van memakai `stock:view` |
| **Endpoint** | `GET /dashboard/sales` (§14.3); muatan van lewat `GET /stock/balances?locationId=` (§5.3) |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka aplikasi. | Memanggil `GET /dashboard/sales` tanpa parameter apa pun; identitas salesnya diambil dari token. |
| 2 | — | Menampilkan trip yang sedang dijalani, uang trip ini, tagihan, kunjungan, dan sisa outlet. |
| 3 | — | Membaca muatan van TERPISAH dari modul stok lalu men-cache-nya; memajang ringkasannya per kondisi beserta peringatan produk yang hampir habis. |
| 4 | — | Mendatangkan pekerjaan yang menunggu — cargo siap diambil, top-up belum ditanggapi, titipan masih di loket — sebagai baris yang menuju layarnya masing-masing. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Sales sedang luring | Respons terakhir di-cache ke SQLite, jadi angka yang tampil adalah angka terakhir yang diketahui, berlabel "belum tersinkron" — bukan layar kosong. |
| A2 | Hanya SATU pecahan di layar | Kunjungan dipajang `outletsVisited/routeOutletCount`, keduanya se-trip; angka hari ini ditulis POLOS tanpa penyebut. Pecahan yang pembilangnya harian dan penyebutnya se-trip bukan sekadar membingungkan — ia salah. |
| A3 | Kunjungan ke outlet di luar rute | Sisa outlet dihitung sebagai selisih himpunan, dan `outletsVisited` adalah IRISAN dengan rute — bukan pengurangan dua angka. Invarian yang dijaga: `outletsVisited + outletsToVisit == routeOutletCount`. |
| A4 | Angka yang saling MEMUAT | `cashOnHand` adalah bagian tunai dari `totalCollected`; `newDebt` bagian dari piutang yang lahir di trip ini. Kartunya menyebut hubungan itu — dua angka bersebelahan yang saling memuat akan dijumlahkan pembacanya bila tidak dikatakan. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Tidak ada trip aktif | Angka-angka trip bernilai nol dan layar menampilkan keadaan kosong yang MENJELASKAN trip belum dimulai, bukan deretan nol polos. Piutang tetap ditampilkan — ia saldo lintas trip. |
| E2 | Angka yang masih nol | Layar mengatakan sebabnya, dan keterangan itu hilang sendiri begitu salah satu angkanya terisi. |

> **Jumlah antrean outbox sengaja TIDAK ada di dashboard ini** — baris "jumlah antrean yang
> belum terkirim" pada alur versi lama dibuang 15 Agu 2026. Angka itu murni lokal di perangkat
> dan mustahil diketahui server, jadi menaruhnya di respons dashboard hanya melahirkan angka
> kedua yang bisa berselisih dengan tab Sinkron di aplikasi yang sama. Yang berhak menjawabnya
> satu tempat: SQLite, lewat tab Sinkron (UC-S-03).
>
> **Owner juga berhak memanggil endpoint ini** (ia memegang seluruh hak akses) dan menerima
> dashboard atas dirinya sendiri — nol, tanpa trip. Bukan lubang: menolaknya menuntut gating
> lewat NAMA PERAN, sedangkan seluruh sistem ini menggating lewat hak akses granular.

#### UC-S-05 — Daftarkan Outlet Baru dari Lapangan

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-S-05 |
| **Nama** | Daftarkan Outlet Baru dari Lapangan |
| **Aktor Utama** | Sales Staff |
| **Aktor Sekunder** | Owner (dikabari, tidak menyetujui) |
| **Deskripsi** | Menangkap calon pelanggan saat ditemukan, dan langsung bisa berjualan di sana. |
| **Pemicu** | Sales menemukan toko yang belum terdaftar. |
| **Prakondisi** | Punya `outlet:create`. |
| **Pascakondisi** | 1. Outlet tercatat berstatus **`ACTIVE`**, tanpa kode.<br/>2. Bila ada trip `IN_PROGRESS`, outlet disisipkan sebagai perhentian TERAKHIR pada rutenya — permanen.<br/>3. Notifikasi `OUTLET_CREATED` dikirim ke owner (pemberitahuan, bukan pekerjaan).<br/>4. Outlet itu **langsung boleh bertransaksi**. |
| **Hak Akses** | `outlet:create` |
| **Endpoint** | `POST /outlets` (§4.5) |
| **Status** | ✅ (2 Sep 2026) |

> **Tanpa persetujuan owner — UC-O-06 & UC-O-07 DICABUT.** Kedai yang belum terdaftar ada di
> daerah tanpa jaringan, dan koordinasinya sudah terjadi lewat telepon SEBELUM formnya
> dibuka. Alasan lengkapnya di blok pencabutan UC-O-06/07 di atas.

> **Id outlet datang dari KLIEN** (pola J8), dan itu inti fiturnya. Tanpa itu sales harus
> MENUNGGU sinyal sebelum bisa check-in ke kedai yang baru didaftarkannya: dokumen kunjungan
> menunjuk sebuah id, dan id yang lahir di server belum ada di perangkat. Bentrok dibalas
> **409 `DUPLICATE_RESOURCE`**; pemeriksaannya menembus soft-delete, sebab `@SQLRestriction`
> membuat `existsById` buta terhadap baris terhapus yang masih memegang PK itu.

> **Golongan harga boleh DIUSULKAN sales** — menyimpang dari rancangan awal ("tanpa golongan
> harga"), keputusan pemilik proyek. Isiannya OPSIONAL (kosong = harga dasar, dan itu bentuk
> yang paling lazim) dan keterangannya menyebut bahwa pilihannya BERLAKU SEGERA. Sebabnya
> perlu diingat: tanpa gerbang persetujuan tak ada lagi mata kedua yang melihat pilihan itu,
> dan golongan yang salah tidak memunculkan galat apa pun — ia diam-diam salah harga di
> setiap transaksi berikutnya. Izin `price_code:read` TETAP tercabut dari sales; daftar
> namanya ikut muatan `/sync/pull`, bukan lewat `GET /price-codes`.

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka Outlet Baru dari hub Trip. | Menampilkan formulir; provinsi & golongan harga dilayani dari cache `/sync/pull`. |
| 2 | Mengisi nama, alamat, kota, provinsi; koordinat diambil GPS bila tersedia. | Memvalidasi isian lewat `createOutletPayloadSchema` sebelum apa pun mengantre. |
| 3 | Menekan Simpan. | Mengantre `POST /outlets` (entitas `OUTLET`) dengan kunci idempotensi, menulis baris optimistic `synced = false`, dan menyisipkan idnya ke rencana kunjungan trip berjalan. |
| 4 | — | Membawa sales langsung ke hub kunjungan outlet itu. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Dicatat saat luring | Masuk antrean dan terkirim PALING AWAL dalam urutan pengurasan (`OUTBOX_PUSH_ORDER`), karena kunjungan dan penjualan bisa merujuknya. |
| A2 | Tak ada trip yang berjalan | Outlet tetap tercatat, tetapi TIDAK menempel ke rencana kunjungan mana pun sampai owner memasukkannya ke rute — dan layar MENGATAKAN itu. Diam di sini terbaca sebagai pendaftaran yang gagal. |
| A3 | Entri antreannya dibatalkan | Baris lokalnya dibuang beserta keanggotaannya di rencana kunjungan. Outlet yang barisnya hilang tapi tetap berdiri di rencana akan dibuka sales lalu memajang layar tanpa nama. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Provinsi belum ada di perangkat | Layar mengatakannya dan menyarankan sinkron sekali saat ada sinyal. `provinceId` NOT NULL di kedua sisi, jadi tanpa daftarnya form memang tak bisa dikirim. |
| E2 | GPS gagal mengunci | **Bukan galat.** Outlet tetap bisa didaftarkan tanpa titik; check-in pertama di sana akan mengisinya (D13–D16). |
| E3 | Id bentrok | **409 `DUPLICATE_RESOURCE`**. |

#### UC-S-06 — Check-in Outlet

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-S-06 |
| **Nama** | Check-in Outlet (Mulai Kunjungan) |
| **Aktor Utama** | Sales Staff |
| **Deskripsi** | Membuktikan sales benar-benar berada di outlet, dan mencatat hasil kunjungannya — berjalan normal atau outlet tertutup. |
| **Pemicu** | Sales tiba di outlet dan mengetuk barisnya di Rencana kunjungan. |
| **Prakondisi** | 1. Punya `activity:create`.<br/>2. Trip berstatus `IN_PROGRESS`.<br/>3. Outlet berstatus `ACTIVE`. |
| **Pascakondisi** | 1. Activity tercatat beserta koordinat GPS, waktu, dan `serviceType`.<br/>2. `NORMAL` → status `STARTED`; seluruh transaksi berikutnya menempel padanya.<br/>3. `CLOSED` → status langsung `COMPLETED`, dan activity itu tidak boleh punya transaksi apa pun. |
| **Hak Akses** | `activity:create` |
| **Endpoint** | `POST /activities` (§7.1) |
| **Status** | ✅ — layar `check-in` di aplikasi mobile; diverifikasi 24 Agu 2026 |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Mengetuk baris outlet di Rencana kunjungan. | Membuka layar Kunjungan, lalu memutuskan sendiri tujuan berikutnya menurut KEADAAN kunjungan di outlet itu. |
| 2 | — | Outlet yang belum punya kunjungan sama sekali: langsung membuka layar Check-in. |
| 3 | — | Mengambil koordinat GPS di latar. |
| 4 | Memilih hasil kunjungan: Toko buka (`NORMAL`) atau Toko tutup (`CLOSED`). | Menampilkan keterangan akibat tiap pilihan. |
| 5 | Memotret bukti kedatangan dan mengisi catatan (keduanya opsional). | Menyimpan foto di perangkat. |
| 6 | Menekan Mulai kunjungan. | Menyimpan activity ke SQLite dan mengantrekan `POST /activities` beserta kunci idempotensi. |
| 7 | — | `NORMAL`: membuka sendiri langkah berikutnya dalam rangkaian. `CLOSED`: kembali ke layar Kunjungan, tempat barisnya sudah muncul di riwayat. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Outlet tutup (`serviceType = CLOSED`) | Check-in TETAP dilakukan: GPS dan foto itulah bukti sales benar-benar mendatanginya. Tanpa activity, yang terlihat owner hanya outlet di rute yang tak dikunjungi — tak bisa dibedakan dari yang sengaja dilewati. |
| A2 | Tutup saat pergi, buka saat pulang | Sales check-in LAGI, kali ini `NORMAL`, dan mendapat activity KEDUA untuk outlet yang sama dalam trip yang sama. Dua baris memang gambaran yang benar tentang hari itu. |
| A3 | Kunjungan sedang berjalan saat outletnya diketuk lagi | Layar Kunjungan melempar sales langsung ke langkah TERAKHIR yang tercatat, sehingga kunjungan yang terputus karena aplikasi mati bisa dilanjutkan dari tempatnya berhenti. |
| A4 | Membuka kembali kunjungan yang sudah selesai | Barisnya di daftar "Kunjungan pada trip ini" mengantar ke rincian check-in BACA-SAJA, dan bilah langkah hanya memajang langkah yang meninggalkan dokumen. Kunjungan bertanda Toko tutup karena itu hanya punya satu pil. |
| A5 | Dicatat saat luring | Kunjungan tercatat lokal dan langsung bisa dipakai; foto ikut di dalam payload yang sama. |
| A6 | Outlet di luar susunan rute | Tetap boleh — rute adalah rencana, bukan pagar. Yang di luar rencana ditandai supaya terlihat owner. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Trip tidak aktif | **422 `TRIP_NOT_ACTIVE`**; layar menolak sebelum entri mengantre. |
| E2 | Outlet belum disetujui | **422 `OUTLET_PENDING_APPROVAL`**. Layar tetap memajang spanduk peringatan sebelum sales mencatat. |
| E3 | GPS atau foto tidak tersedia | Kunjungan tetap boleh dibuat dan ditandai demikian. Mewajibkan keduanya berarti menghalangi penjualan di tempat bersinyal buruk — persis tempat yang paling sering dikunjungi. |
| E4 | Mencatat transaksi pada activity `CLOSED` | Ditolak. Outlet yang tertutup tidak menerima barang maupun membayar; mengizinkannya membuat `CLOSED` kehilangan arti. |

> **Metrik yang harus hati-hati.** Karena satu outlet bisa punya beberapa activity dalam satu
> trip, "berapa outlet dikunjungi hari ini" dihitung sebagai outlet BERBEDA yang punya minimal
> satu activity `NORMAL` + `COMPLETED` — bukan jumlah baris activity, yang akan menghitung
> outlet tutup-lalu-buka sebanyak dua kali.

> **Metrik yang harus hati-hati.** Karena satu outlet bisa punya beberapa kunjungan dalam satu
> trip, *"berapa outlet dikunjungi hari ini"* dihitung sebagai outlet **berbeda** yang punya
> minimal satu kunjungan `NORMAL` + `COMPLETED` — bukan jumlah baris kunjungan, yang akan
> menghitung outlet tutup-lalu-buka sebanyak dua kali.

#### UC-S-07 — Unggah Foto Bukti Kunjungan

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-S-07 |
| **Nama** | Unggah Foto Bukti Kunjungan |
| **Aktor Utama** | Sales Staff |
| **Deskripsi** | Melengkapi kunjungan dengan bukti visual yang bisa diperiksa owner. |
| **Pemicu** | Sales memotret saat check-in. |
| **Prakondisi** | Kunjungan sudah ada atau sedang dicatat. |
| **Pascakondisi** | Foto tertaut pada kunjungan dan terbaca di riwayat outlet (UC-O-15). |
| **Hak Akses** | `activity:create` |
| **Endpoint** | `POST /activities/{id}/photos` (§7.2) — tersedia di backend, belum dipakai aplikasi |
| **Status** | 🟡 — foto hanya bisa dilampirkan SAAT check-in; menambah foto sesudahnya belum punya layar |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Memotret lewat kamera aplikasi pada layar Check-in. | Menyimpan berkas foto di perangkat. |
| 2 | Menekan Mulai kunjungan. | Menyertakan daftar foto di dalam payload `POST /activities` yang sama, bukan sebagai entri antrean terpisah. |
| 3 | — | Saat sinyal ada, mengirimnya bersama kunjungan induknya. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Menambah foto sesudah check-in | Endpoint `POST /activities/{id}/photos` sudah ada di backend, tetapi aplikasi belum menyediakan layarnya. Inilah yang membuat status use case ini 🟡. |
| A2 | Memeriksa foto yang sudah dicatat | Rincian check-in memajang lempeng foto dari berkas lokal selama entrinya masih mengantre, lalu dari alamat server sesudah terkirim. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Kunjungan belum tersinkron | Tidak menjadi masalah pada jalur sekarang: foto ikut dalam payload kunjungan itu sendiri, jadi keduanya sampai bersamaan atau tidak sama sekali. |
| E2 | Menambahkan foto pada kunjungan `CANCELED` | Ditolak server. |

#### UC-S-08 — Batalkan Kunjungan

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-S-08 |
| **Nama** | Batalkan Kunjungan |
| **Aktor Utama** | Sales Staff |
| **Deskripsi** | Meniadakan activity yang CATATANNYA KELIRU, beserta seluruh isinya. |
| **Pemicu** | Sales salah pilih outlet, atau menyadari salah input pada transaksi yang sudah tercatat. |
| **Prakondisi** | 1. Punya `activity:cancel`.<br/>2. Activity berstatus `STARTED`. |
| **Pascakondisi** | 1. Activity berstatus `CANCELED` — status akhir, tidak bisa dihidupkan lagi.<br/>2. Rollback penuh: quotation dibatalkan, invoice direct menjadi `VOID`, movement penjualan dibalik sehingga stok kembali masuk van, retur stok ikut dibalik, dan FOC yang menempel ikut batal. |
| **Hak Akses** | `activity:cancel` |
| **Endpoint** | `POST /activities/{id}/cancel` (§7.4), `X-Idempotency-Key` wajib |
| **Status** | ✅ (1 Sep 2026) |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Menekan Batalkan pada kunjungan yang keliru. | Membuka dialog yang meminta alasan. |
| 2 | Mengisi alasan lalu menegaskan. | Memanggil `POST /activities/{id}/cancel`. |
| 3 | — | Membalik seluruh isi activity dalam satu transaksi. |
| 4 | Melanjutkan pekerjaan. | — |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Perlakuan terhadap kuitansi | Pembatalan mem-void kuitansi yang alokasinya HANYA menyentuh invoice milik activity ini. Untuk walk-in syarat itu selalu terpenuhi; untuk kunjungan outlet lazimnya tertahan, sebab pembayaran berdiri di luar kunjungan. |
| A2 | Sales kembali ke outlet yang sama | Ia check-in ulang (UC-S-06) dan mendapat activity BARU yang independen. Yang dibatalkan tidak pernah dipakai lagi. |
| A3 | Dipakai memperbaiki salah input | Sah, dan satu-satunya cara mem-`VOID` invoice. Tetapi bukan "undo" yang murah: check-in ikut terbuang. Ia membuang seluruh activity, bukan satu baris yang keliru. |
| A4 | Swap yang menempel | Ikut dibatalkan dan stoknya dibalik (1 Sep 2026) — §7.4 ditulis sebelum tukar barang ada. Hanya swap ber-`activity_id` kunjungan ini. |
| A5 | Balance yang menutup slip kunjungan LAIN | Slipnya DIBUKA kembali, dan `PENDING` lagi hanya bila tagihannya lahir dari balance itu. Ini bentuk terlazimnya. |
| A6 | Outlet tutup | BUKAN kasus use case ini. Ia dicatat saat check-in lewat `serviceType = CLOSED`, sebab outlet tutup adalah hasil kunjungan yang SAH dan benar-benar terjadi, sedangkan `CANCELED` bermakna "catatan ini keliru, tiadakan". |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Ada kuitansi yang juga melunasi invoice lain | **422 `RECEIPT_SPANS_OTHER_INVOICES`** beserta nomor kuitansi penghalangnya. Owner harus mem-void kuitansi itu dulu (UC-O-28). |
| E2 | Activity sudah di-checkout | **422 `ACTIVITY_ALREADY_COMPLETED`**. Yang sudah tuntas dikoreksi lewat swap (barang) atau void kuitansi (uang), bukan dibatalkan. Kunjungan yang sudah dibatalkan dijawab kode yang sama. |
| E3 | Barangnya sudah berpindah lagi | **422 `ACTIVITY_CANCEL_STOCK_MOVED`** beserta NAMA produk penghalangnya. Seluruh pembatalan gagal dan tak ada satu pun baris yang berubah; jalan keluarnya sama dengan E2. |

> **Cancel ≠ kembali ke keadaan sesudah check-in.** Yang direset adalah *datanya*, bukan
> *kunjungannya*: seluruh transaksi dibalik, tetapi kunjungan itu sendiri berakhir di
> `CANCELED` dan sales harus mulai dari awal. Aturan lengkapnya di
> [DB_SCHEMA.md](DB_SCHEMA.md) §3.12.7.1.
>
> **Outlet tutup BUKAN kasus use case ini.** Ia dicatat saat check-in lewat
> `serviceType = CLOSED` (UC-S-06), bukan dengan check-in lalu membatalkan. Alasannya: outlet
> tutup adalah **hasil kunjungan yang sah dan benar-benar terjadi**, sedangkan `CANCELED`
> bermakna "catatan ini keliru, tiadakan". Memakai cancel untuk keduanya membuat satu status
> memikul dua arti, sehingga owner tak bisa membedakan sales yang mendatangi outlet tertutup —
> kerja yang patut dihargai — dari sales yang salah input lalu membatalkan.
>
> **Salah hitung balance stock dikoreksi lewat sini, dan angkanya mendarat benar.** Cancel
> membalik yang TERCATAT, bukan yang aktual; yang aktual masuk saat sales check-in ulang dan
> balance ulang. Baik retur yang tercatat kelebihan maupun kekurangan, stok DAN tagihannya ikut
> lurus — tagihan lama `VOID`, tagihan baru terbit dari `laku = dikirim − diretur` yang baru.
> Tidak ada cabang terpisah untuk "kurang" dan "lebih".
>
> **Layarnya di hub outlet**, bukan di dalam salah satu langkah rantai: yang dibatalkan
> kunjungannya, bukan langkah tempat sales kebetulan berhenti. Pembatalan **ONLINE-ONLY** dan
> DITAHAN selama kunjungan itu masih punya entri antrean yang belum terkirim — entri yang
> menyusul akan menempel pada kunjungan yang sudah `CANCELED` lalu ditolak, dan berdiri di tab
> Sinkron sebagai entri macet yang sales tak bisa jelaskan.

#### UC-S-09 — Balance Stock + Auto-Invoice

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-S-09 |
| **Nama** | Balance Stock |
| **Aktor Utama** | Sales Staff |
| **Deskripsi** | Menghitung barang titipan kunjungan SEBELUMNYA: berapa laku, berapa kembali — dan menerbitkan invoice untuk yang laku. Inilah titik pendapatan diakui pada model konsinyasi. |
| **Pemicu** | Rangkaian kunjungan membukanya sendiri sesudah check-in `NORMAL`, bila outlet ini punya slip terbuka dari kunjungan LAIN. |
| **Prakondisi** | 1. Punya `balance_stock:create`.<br/>2. Outlet punya quotation terbuka dari kunjungan lain. |
| **Pascakondisi** | 1. Retur tercatat sebagai movement `IN` ke van per kondisi.<br/>2. Bila quotation `PENDING`: invoice terbit untuk jumlah yang laku, quotation menjadi `SUCCESS` dan bertanda diretur.<br/>3. Bila quotation sudah `SUCCESS`: murni retur stok, tanpa perubahan uang. |
| **Hak Akses** | `balance_stock:create` |
| **Endpoint** | `POST /balance-stock` (§9.1) |
| **Status** | ✅ — layar `balance` di aplikasi mobile; diverifikasi 24 Agu 2026 |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | — | Menampilkan quotation terbuka outlet ini beserta itemnya sebagai daftar produk. |
| 2 | Membuka sheet hitung untuk satu produk, memasukkan `qtyGood`, `qtyObbf`, dan `qtySpoiled`. | Menandai baris itu sudah dihitung; baris yang belum disentuh tetap bertanda BELUM DIHITUNG. |
| 3 | Menekan Lanjut. | Menahan langkah selama masih ada baris yang belum dihitung, dan MENYEBUTKAN sebabnya. |
| 4 | — | Membuka langkah RINGKASAN: seluruh hitungan pada satu layar, beserta laku = jumlah quotation − total retur dan nilai yang akan ditagihkan. |
| 5 | Mengisi catatan lalu menekan Simpan hitungan. | Mengantrekan `POST /balance-stock` beserta kunci idempotensi, mencatat retur, menerbitkan movement per kondisi, membuat invoice beserta salinan harga itemnya, dan memutakhirkan status quotation. |
| 6 | — | BERTAHAN di langkah ringkasan yang kini memajang hitungan sebagaimana terkirim; tombolnya berganti menjadi "Lanjut". |
| 7 | Menekan Lanjut. | Membuka langkah berikutnya dalam rangkaian. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Melintasi batas trip | Quotation dari trip sebelumnya sah untuk di-balance pada trip ini. Konsinyasi memang diselesaikan pada kunjungan berikutnya. |
| A2 | Quotation sudah `SUCCESS` | Hanya mencatat retur dan movement. Tidak ada invoice baru, dan tidak ada jalur uang sama sekali — barang yang sudah dibayar dan diretur diselesaikan lewat swap (UC-S-12). |
| A3 | Slip yang lahir di KUNJUNGAN INI | Bukan pekerjaan hari ini. Sisa titipannya dihitung pada kunjungan BERIKUTNYA; layar menyatakan tidak ada yang perlu dihitung, bukan menolak. |
| A4 | Membuka kembali sesudah hitungannya dikirim | Langkah isian memajang bentuk daftar produk yang sama, BACA-SAJA; langkah ringkasan memajang rekap beserta nilai tertagih dan ikon cetak. Keduanya tetap dua layar berbeda. |
| A5 | Isian kosong BUKAN nol | Yang tak dihitung dianggap LAKU oleh server, jadi satu produk terlewat menagih outlet penuh untuk barang yang masih di raknya. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Total retur melebihi jumlah quotation | **422 `VALIDATION_FAILED`**. Layar menyebut jalan keluarnya (menu Swap) alih-alih sekadar menolak angkanya: kelebihan itu barang yang sudah tertagih. |
| E2 | Quotation sudah pernah di-balance | **422 `QUOTATION_ALREADY_RETURNED`**. |

#### UC-S-10 — Stock In Slip

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-S-10 |
| **Nama** | Stock In Slip (Konsinyasi / Penjualan Langsung) |
| **Aktor Utama** | Sales Staff |
| **Deskripsi** | Memasukkan barang ke outlet, baik sebagai titipan (quotation `PENDING`) maupun penjualan langsung (quotation `SUCCESS` + invoice). Satu alur untuk dua model. |
| **Pemicu** | Rangkaian kunjungan membukanya sendiri sesudah check-in atau sesudah balance stock. |
| **Prakondisi** | 1. Punya `quotation:create`.<br/>2. Kunjungan `STARTED`.<br/>3. Trip `IN_PROGRESS`.<br/>4. Stok van mencukupi. |
| **Pascakondisi** | 1. Quotation tercatat dengan nomor `SI-MMyy-NNNNNN`.<br/>2. Movement `OUT` dari van, `refType = QUOTATION`.<br/>3. Bila penjualan langsung: invoice terbit dengan nomor `IN-MMyy-NNNNNN` beserta salinan harganya.<br/>4. Kunci idempotensi tersimpan. |
| **Hak Akses** | `quotation:create` |
| **Endpoint** | `POST /quotations` (§8.1) |
| **Status** | ✅ — layar `slip` di aplikasi mobile; diverifikasi 24 Agu 2026 |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | — | Menampilkan katalog van beserta harga efektif outlet ini dan sisa van tiap produk. |
| 2 | Memilih produk dan jumlah per produk. | Menyimpan isian sebagai draf di SQLite sambil diketik, dan memajang total nilai serta jumlah pcs pada bar aksi lengket. |
| 3 | Menekan Periksa sebelum kirim. | Membuka langkah RINGKASAN: hanya baris yang benar-benar diisi, beserta totalnya. |
| 4 | Menekan Kirim slip. | Menampilkan pilihan penyerahan: konsinyasi atau jual langsung. |
| 5 | Memilih salah satunya. | Mengantrekan `POST /quotations` beserta kunci idempotensi, mengurangi muatan van, dan menyisipkan baris quotation ke SQLite. |
| 6 | — | BERTAHAN di langkah ringkasan yang kini memajang DOKUMENNYA — nomor, jenis penyerahan, total, dan ikon cetak. Tombolnya berganti menjadi "Lanjut". |
| 7 | Menekan Lanjut. | Membuka langkah berikutnya, atau kembali ke layar Kunjungan bila rangkaiannya habis. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Konsinyasi | Tidak ada invoice. Quotation berstatus `PENDING`; uang diakui nanti lewat UC-S-09 pada kunjungan berikutnya. |
| A2 | Tidak ada titipan | Tombolnya berbunyi "Lewati, tidak ada titipan" dan rangkaian berlanjut tanpa menerbitkan dokumen apa pun. Titipan memang langkah opsional. |
| A3 | Dicatat saat luring | Pengiriman ditunda; sales tetap melanjutkan kunjungan, dan pekerja sinkron mengirimkannya kemudian. |
| A4 | Membuka kembali sesudah slipnya tercatat | Langkah isian memajang bentuk kartu produk yang sama, BACA-SAJA dengan jumlah sebagai angka — bukan stepper yang dimatikan; langkah ringkasan memajang dokumennya. Isiannya mati sebab `POST /quotations` tak punya pasangan `PUT`: kiriman kedua melahirkan slip KEDUA. |
| A5 | Outlet masih punya slip terbuka dari kunjungan LAIN | Layar menutup isian dan MENYEDIAKAN jalannya: satu tombol menuju Balance stock, bukan sekadar menyuruh membuka menu lain. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Stok van tidak cukup | **422 `STOCK_INSUFFICIENT`**. Layar sudah menahannya sebelum mengantre, dan menyebut jalan keluarnya adalah top-up. |
| E2 | Kunci idempotensi terkirim ulang | Server mengembalikan jawaban tersimpan. Tidak ada dokumen kedua. |
| E3 | Muatan van tercatat kosong | Layar menyebut sebabnya dan menyediakan tarik-untuk-segarkan di layar itu juga — bukan menyuruh sales pergi ke layar lain lebih dulu. |


#### UC-S-11 — Terima Pembayaran Multi-Invoice

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-S-11 |
| **Nama** | Terima Pembayaran Multi-Invoice |
| **Aktor Utama** | Sales Staff |
| **Deskripsi** | Menerima satu pembayaran yang melunasi beberapa invoice sekaligus, dengan alokasi otomatis. |
| **Pemicu** | Outlet membayar. |
| **Prakondisi** | 1. Punya `receipt:create`.<br/>2. Outlet punya invoice beredar. |
| **Pascakondisi** | 1. Kuitansi tercatat beserta alokasinya ke tiap invoice.<br/>2. Status invoice bergerak `UNPAID` → `PARTIAL` → `PAID`.<br/>3. Bila ada transfer, foto buktinya tersimpan. |
| **Hak Akses** | `receipt:create` |
| **Endpoint** | `POST /receipts` (§8.5) — belum ada |
| **Status** | ⏳ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka Pembayaran, memilih outlet. | Menampilkan invoice beredar, terlama di atas. |
| 2 | Memasukkan jumlah tunai dan/atau transfer. | Menghitung sisa tagihan terpilih. |
| 3 | Bila transfer lebih dari nol: memasukkan nomor referensi dan memotret bukti. | Menyimpan berkas bukti di perangkat. |
| 4 | Menekan Simpan. | Mengantrekan `POST /receipts` beserta kunci idempotensi. |
| 5 | — | Mengalokasikan pembayaran ke invoice TERLAMA lebih dulu dan memutakhirkan statusnya. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Berdiri di luar urutan kunjungan | Pembayaran boleh terjadi sebelum atau sesudah checkout, bahkan tanpa kunjungan sama sekali. Uang datang menurut jadwal pelanggan, bukan jadwal kunjungan. Langkahnya tetap ada di bilah rangkaian; yang bebas adalah DOKUMENNYA. |
| A2 | Bayar sebagian | Diperbolehkan; invoice menjadi `PARTIAL`. Berbeda dari walk-in (UC-S-15) yang wajib lunas. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Invoice sudah lunas | **422 `INVOICE_ALREADY_PAID`**. |
| E2 | Transfer tanpa bukti | **400 `RECEIPT_EVIDENCE_REQUIRED`**. |

#### UC-S-12 — Tukar Barang (Swap)

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-S-12 |
| **Nama** | Tukar Barang |
| **Aktor Utama** | Sales Staff |
| **Deskripsi** | Mengganti barang rusak dengan barang baik, tanpa menyentuh uang maupun invoice. |
| **Pemicu** | Outlet mengembalikan barang rusak yang sudah dibayar. |
| **Prakondisi** | Punya `swap:create`; kunjungan terbuka di outlet; outlet pernah menerima setidaknya satu slip. |
| **Pascakondisi** | 1. Swap tercatat beserta foto, menunjuk **slip** asalnya.<br/>2. Movement berpasangan: barang lama masuk van (kondisi retur), barang pengganti keluar van (`GOOD`) — lokasi ledger outlet tidak tersentuh.<br/>3. Tagihan dan uang tidak berubah sama sekali.<br/>4. Penukarannya TUNTAS SEKETIKA — tak ada dokumen menggantung. |
| **Hak Akses** | `swap:create` (tulis), `swap:read` (baca) |
| **Endpoint** | `POST /swaps`, `GET /swaps` (§11.5); ikut `GET /sync/pull` |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka Tukar Barang dari langkah ke-3 rantai kunjungan. | Menampilkan slip-slip yang pernah diserahkan ke outlet ini, termasuk yang perhitungannya sudah selesai. |
| 2 | Memilih slip asal barangnya. | Menampilkan produk yang ada di slip itu beserta sisa muatan van. |
| 3 | Memilih produk, jumlah, dan kondisi barang yang dikembalikan. | Memvalidasi produknya ada di slip; jumlahnya tidak dibatasi isi slip, tetapi dibatasi sisa van untuk penggantinya. |
| 4 | Memotret barangnya — wajib. | Menyimpan berkas foto di perangkat; diunggah lebih dulu saat antreannya dikirim. |
| 5 | Menekan Catat. | Mengantrekan `POST /swaps` beserta kunci idempotensi dan id dokumen dari klien; server menerbitkan movement berpasangan. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Mengapa nol uang | Tukar barang tidak mengubah uang. Menyatukannya dengan jalur uang akan membuat penukaran barang rusak tampak sebagai pengurangan penjualan. Ia SATU-SATUNYA jalan menyelesaikan retur penjualan langsung. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Tanpa foto | Ditolak 400 `SWAP_PHOTO_REQUIRED`. Swap tak menggerakkan uang sama sekali, jadi fotonya satu-satunya bukti bahwa barangnya memang ada. |

#### UC-S-14 — Checkout Kunjungan + FOC

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-S-14 |
| **Nama** | Checkout Kunjungan + FOC |
| **Aktor Utama** | Sales Staff |
| **Deskripsi** | Menuntaskan kunjungan dengan ringkasan yang bisa ditinjau, sekaligus tempat mencatat barang yang diberikan cuma-cuma. |
| **Pemicu** | Sales selesai bertransaksi di outlet. |
| **Prakondisi** | Ada kunjungan `STARTED` — kunjungan outlet maupun penjualan walk-in. |
| **Pascakondisi** | 1. Kunjungan berstatus `COMPLETED`.<br/>2. Bila ada FOC: transaksi FOC tercatat beserta alasan dan foto, dan stok keluar dari van dengan `refType = FOC`. |
| **Hak Akses** | `activity:create` — TUNGGAL sejak 26 Agu 2026, bersama pencabutan field `context` |
| **Endpoint** | `POST /checkout` (§10.A.1) |
| **Status** | ✅ TERSEDIA (24 Agu 2026). Field `context`/`walkInTripId`/`walkInReceiptId` **dicabut 26 Agu 2026** — walk-in kini kunjungan biasa, jadi `activityId` cukup. Satu pagar tambahan berlaku di sana: **422 `WALK_IN_NOT_SETTLED`** bila tagihannya belum lunas |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka Checkout. | Merangkum seluruh transaksi kunjungan ini. |
| 2 | Menambahkan FOC bila ada: produk, jumlah, alasan (`SAMPLE`/`PROMO`/`BONUS`/`COMPLAINT_COMPENSATION`/`OTHER`), dan foto. | Memvalidasi kelengkapannya. |
| 3 | Menekan Selesaikan kunjungan. | Mengantrekan `POST /checkout` beserta kunci idempotensi. |
| 4 | — | Menuntaskan kunjungan; sales melanjutkan ke outlet berikutnya. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Tanpa FOC | Checkout tetap dilakukan; ia yang menuntaskan kunjungan. |
| A2 | Urutan pengiriman antrean | Checkout SELALU paling belakang: ia menutup kunjungan, jadi mengirimnya lebih dulu akan menutup kunjungan yang isinya belum sampai. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | FOC berisi barang tanpa foto | **400 `FOC_PHOTO_REQUIRED`**. |
| E2 | Konteks tidak sah | **400 `CHECKOUT_INVALID_CONTEXT`**. |
| E3 | Kunjungan sudah di-checkout | **422 `ACTIVITY_ALREADY_COMPLETED`**. |

> **Layarnya SATU, tanpa pasangan ringkasan** — berbeda dari balance stock, stock in slip, dan
> pembayaran (keputusan pemilik proyek, 24 Agu 2026). Langkah ringkasan ada supaya isian bisa
> diperiksa sebelum dikirim lalu dibuka lagi sesudahnya; di sini tak ada "sesudahnya": begitu
> terkirim kunjungannya tertutup dan sales kembali ke hub. Pemeriksaan terakhirnya cukup lewat
> dialog konfirmasi, yang menyebut isi FOC-nya apa adanya.
>
> **Tak ada satu pun angka rupiah di layar ini.** Nilai FOC (`totalValue`) adalah angka
> INFORMASI yang tak pernah masuk hitungan penjualan mana pun dan ditetapkan SERVER; angka
> yang dipajang klien tapi ditetapkan server hanya bisa berselisih — dan yang berselisih di
> sini akan dibacakan ke pemilik toko.

#### UC-S-15 — Walk-in Sale

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-S-15 |
| **Nama** | Walk-in Sale |
| **Aktor Utama** | Sales Staff |
| **Deskripsi** | Melayani pembeli perorangan yang datang ke van, wajib bayar lunas. **Ia KUNJUNGAN biasa** yang kebetulan tak beroutlet, dan memakai rantai dokumen yang sama. |
| **Pemicu** | Pembeli perorangan mendatangi van. |
| **Prakondisi** | Trip `IN_PROGRESS`. |
| **Pascakondisi** | 1. Activity ber-`kind = WALK_IN` — tanpa outlet, `serviceType` dipaksa `NORMAL`.<br/>2. Quotation `SUCCESS` (lahir `is_returned = true`) + invoice ber-`dueDate` null, keduanya menunjuk activity itu.<br/>3. Movement **`OUT` dari van, keluar ledger**.<br/>4. Kuitansi melunasi seluruhnya.<br/>5. Kunjungannya `COMPLETED` lewat checkout.<br/>6. Struk tercetak. |
| **Hak Akses** | `activity:create` + `quotation:create` + `receipt:create` — sama dengan kunjungan outlet. `walk_in_sale:create` dihapus 26 Agu 2026. |
| **Endpoint** | `POST /activities` → `/quotations` → `/receipts` → `/checkout`. `POST /walk-in-sales` (§10.1) **DICABUT** |
| **Status** | ✅ SELESAI (26 Agu 2026) |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Menekan "Jual ke pembeli di van" pada layar Rencana kunjungan, lalu "Mulai penjualan baru". | `POST /activities` ber-`kind = WALK_IN`; membuka langkah Penjualan. |
| 2 | Memilih produk dan jumlah; mengisi nama & telepon pembeli (opsional). | Harga dari price code ber-`code` `Walk-In` (fallback harga dasar). Pilihan "titip dulu" tidak ditawarkan. |
| 3 | Menekan "Jual & terbitkan tagihan". | `POST /quotations` (`confirmWithInvoice` = `true`); barang keluar van, tagihan terbit; membuka langkah Pembayaran. |
| 4 | Memilih cara bayar: tunai, transfer, atau gabungan. | Tagihannya sudah terpilih sendiri; jumlahnya wajib PERSIS sisa tagihan — kurang ditolak beserta sebabnya. |
| 5 | Bila transfer lebih dari nol: memasukkan referensi dan memotret bukti. | Menyimpan berkas bukti; `POST /receipts`. |
| 6 | Menutup penjualan (FOC opsional). | `POST /checkout`; ditolak bila tagihannya masih bersisa. |
| 7 | — | Menawarkan cetak struk (UC-S-21). |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Mengapa wajib lunas | Tidak ada outlet yang bisa ditagih kemudian. Piutang melekat pada outlet; pembeli walk-in tidak meninggalkan alamat untuk didatangi lagi. Ditegakkan dua kali: kuitansi tak boleh mencicil, dan penjualan tak boleh ditutup selagi bersisa. |
| A2 | Membatalkan walk-in yang salah | Lewat UC-S-08 atas activity `WALK_IN`-nya — bukan endpoint tersendiri. Ketiga dokumen batal sekaligus dan stok kembali ke van. |
| A3 | Dua pembeli berturut-turut | Boleh: setiap pembeli berdiri sebagai penjualan sendiri, dan beberapa bisa terbuka sekaligus. Tagihan masing-masing ditemukan lewat rantai `activity → slip → tagihan`, bukan lewat "tagihan tanpa outlet" yang akan menggabungkan keduanya. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Bayar sebagian | Ditolak layar, usecase, DAN server — **400 `WALK_IN_PAYMENT_MISMATCH`**. |
| E2 | Transfer tanpa bukti | **400 `RECEIPT_EVIDENCE_REQUIRED`**. |
| E3 | Dikirim sebagai konsinyasi | **422 `WALK_IN_REQUIRES_INVOICE`**. |
| E4 | Ditutup sebelum lunas | **422 `WALK_IN_NOT_SETTLED`**, pesannya menyebut sisanya. |

> **Kenapa endpoint 1-kliknya dicabut** (26 Agu 2026, keputusan pemilik proyek). Bentuk 1-klik
> berarti rantai KEDUA yang menerbitkan quotation, tagihan, dan kuitansi dengan aturannya
> sendiri. Rantai kedua yang mirip akan menyimpang dari yang pertama tepat pada aturan yang
> paling jarang disentuh — alokasi FIFO, pewarisan `createdTz`, penolakan harga, id dari klien
> — dan yang menyimpang di sana adalah UANG. Yang hilang cuma satu ketukan; yang didapat
> adalah satu jalur yang diperbaiki sekali untuk kedua bentuk.
>
> **Kenapa walk-in tetap perlu kunjungan.** Dua alasan yang saling menguatkan. **Pemantauan**:
> tanpanya owner tak punya satu lini masa per trip — kunjungan outlet ada di `/activities`,
> walk-in hanya tersirat dari dokumen ber-`isWalkIn`. **Pembatalan**: walk-in yang salah input
> tak punya jalan mundur; mem-void kuitansinya saja menyisakan tagihan walk-in ber-status
> `UNPAID` — keadaan yang seharusnya tak pernah ada, sebab walk-in wajib lunas dan tak ada
> outlet yang bisa ditagih.
>
> **Dua langkah HILANG dari rantainya, bukan dipajang mati**: Balance stock (barangnya dibawa
> pulang pembeli — tak ada rak siapa pun yang akan dihitung) dan Swap (yang ditukar adalah
> barang yang masih berdiri di rak toko). Pil yang mengantar ke layar "tidak ada yang perlu
> dihitung" adalah pil yang mengantar ke jalan buntu.

#### UC-S-16 — Catat Biaya Trip

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-S-16 |
| **Nama** | Catat Biaya Trip |
| **Aktor Utama** | Sales Staff |
| **Deskripsi** | Mencatat pengeluaran saat terjadi, agar tidak terlupa dan setoran akhir trip bisa dicocokkan. |
| **Pemicu** | Sales mengeluarkan uang untuk keperluan trip. |
| **Prakondisi** | Punya `expense:create`; trip `IN_PROGRESS`. |
| **Pascakondisi** | 1. `TripExpense` tercatat dengan nomor `EX-MMyy-NNNNNN`.<br/>2. Ia MENGURANGI setoran yang seharusnya (UC-O-17). |
| **Hak Akses** | Tulis `expense:create` (sales); baca `expense:read` (owner) |
| **Endpoint** | `POST /expenses`, `GET /expenses` (§12) |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka Trip lalu Biaya trip. | Menampilkan riwayat biaya trip ini. |
| 2 | Memilih kategori (`FUEL`/`FOOD`/`TOLL`/`PARKING`/`LODGING`/`CIGARETTE`/`OTHER`), jumlah, dan keterangan. | Memvalidasi isian. |
| 3 | Menekan Simpan. | Mengantrekan `POST /expenses` beserta kunci idempotensi dan langsung menampilkan barisnya bertanda "menunggu terkirim". |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Dicatat saat luring | Masuk antrean; barisnya langsung tampil bertanda "menunggu terkirim". Sales berdiri di depan bon yang baru dibayarnya, dan daftar yang kosong sampai ada sinyal akan membuatnya mencatat dua kali. |
| A2 | Foto struk | Sengaja tidak dibuat: backend hanya menerima JSON dan alamat fotonya akan selalu kosong. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Trip sudah `CLOSED` | **422 `TRIP_NOT_ACTIVE`**. Biaya yang datang setelah penutupan akan mengubah setoran yang sudah dicocokkan. |

#### UC-S-17 — Ajukan Permintaan Top-up

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-S-17 |
| **Nama** | Ajukan Permintaan Top-up |
| **Aktor Utama** | Sales Staff |
| **Aktor Sekunder** | Warehouse Staff (yang memenuhi) |
| **Deskripsi** | Meminta tambahan stok dari gudang saat muatan van menipis di tengah rute panjang. |
| **Pemicu** | Muatan van menipis. |
| **Prakondisi** | Punya `topup:create`; trip `IN_PROGRESS`. |
| **Pascakondisi** | 1. `TopupRequest` tercatat berstatus `PENDING`.<br/>2. Notifikasi `TOPUP_PENDING` ke gudang.<br/>3. Tidak ada stok yang bergerak — ini permintaan, bukan pengiriman. |
| **Hak Akses** | `topup:create` |
| **Endpoint** | `POST /topup-requests`, `GET /topup-requests` (§6.3) |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka Trip lalu Ajukan top-up. | Menampilkan formulir dan riwayat pengajuan. |
| 2 | Mengisi usulan tujuan, catatan, dan daftar produk beserta jumlahnya. | Memvalidasi isian. |
| 3 | Menekan Ajukan. | Mengantrekan `POST /topup-requests` beserta kunci idempotensi. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Gudang menetapkan tujuan sebenarnya | Usulan sales hanya masukan; gudang yang tahu loket mana yang dilayani ekspedisinya. |
| A2 | Trip belum `IN_PROGRESS` | Layar tidak menawarkan pengajuan sama sekali dan MENJELASKAN sebabnya — aksi yang pasti ditolak server tidak boleh ditawarkan. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Ditolak gudang | Status `REJECTED` beserta alasannya; sales bisa mengajukan ulang atau mengatur ulang rutenya. |
| E2 | Dipenuhi sebagian | Status `PARTIALLY_FULFILLED`; sales tahu tidak semua yang diminta akan datang. |

#### UC-S-18 — Ambil Cargo di Loket

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-S-18 |
| **Nama** | Ambil Cargo di Loket |
| **Aktor Utama** | Sales Staff |
| **Deskripsi** | Memindahkan barang kiriman ekspedisi ke van, sehingga ia terhitung sebagai muatan yang boleh dijual. |
| **Pemicu** | Sales tiba di loket tujuan. |
| **Prakondisi** | Punya `cargo:pickup`; ada pengiriman berstatus `IN_TRANSIT`. |
| **Pascakondisi** | 1. Pengiriman berstatus `PICKED_UP`.<br/>2. Movement `CARGO_IN_TRANSIT` → van, `refType = CARGO_PICKUP`.<br/>3. Jumlah yang benar-benar diterima TERSIMPAN per (produk, kondisi) berikut jumlah kirim dan selisihnya. |
| **Hak Akses** | `cargo:pickup` (ambil), `cargo:read_own` (lihat) |
| **Endpoint** | `POST /cargo/shipments/{id}/pickup` (§6.2) |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka Cargo, memilih pengiriman yang menunggu. | Menampilkan packing list kiriman itu. |
| 2 | Mencocokkan fisik terhadap daftar muat dan mengisi jumlah yang benar-benar diterima. | Menghitung selisih per baris; baris yang belum disentuh tidak memunculkan peringatan selisih palsu. |
| 3 | Menekan Simpan. | Mengantrekan `POST /cargo/shipments/{id}/pickup` beserta kunci idempotensi. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Van sudah penuh | Sisanya dititipkan (UC-S-19), bukan dipaksakan masuk. |
| A2 | Fisik tidak sama dengan surat jalan | Yang dicatat adalah yang benar-benar naik van. Per (produk, kondisi): `TRANSFER` transit→van sebesar `min(dikirim, diterima)`, lalu `ADJUSTMENT` untuk selisihnya — kelebihan MASUK ke van, kekurangan KELUAR dari transit. Membesarkan transfernya bukan pilihan: lokasi transit hanya satu untuk seluruh sistem dan saldonya menumpuk lintas-kiriman tanpa sekat. |
| A3 | Menampilkan selisih | Pecahan "50 dari 60 pcs diterima" hanya dipajang bila KEDUA sisinya ada; kiriman tanpa data terima MENGAKU tidak tahu. Kurang dan lebih tidak pernah dijumlahkan jadi satu angka bersih. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Pengiriman sudah diambil | Ditolak; layar menyegarkan statusnya. |

#### UC-S-19 — Titip Barang

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-S-19 |
| **Nama** | Titip Barang |
| **Aktor Utama** | Sales Staff |
| **Deskripsi** | Memarkir stok di tempat perantara ketika van tidak muat, agar barang tidak perlu dikembalikan ke gudang. |
| **Pemicu** | Van penuh saat mengambil cargo, atau muatan berlebih. |
| **Prakondisi** | Punya `titip:create`; trip `IN_PROGRESS`. |
| **Pascakondisi** | 1. `StockTitip` tercatat berstatus `OPEN`.<br/>2. Server membuat atau menemukan lokasi stok bertipe `CARGO_TITIP` untuk tempat itu.<br/>3. Movement van (atau transit) → lokasi titip. |
| **Hak Akses** | `titip:create` |
| **Endpoint** | `POST /stock/titips` (§6.4) |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka Trip lalu Titipan. | Menampilkan draf ber-baris dan riwayat 5 kartu terbaru, dengan judul yang menyebut berapa yang disembunyikan. |
| 2 | Mengisi nama tempat dan jenisnya (`LOKET`/`OUTLET`/`OTHER`) serta catatan. | Memvalidasi nama tempat; tombol tetap hidup dan sebab penolakannya DIKATAKAN. |
| 3 | Menambah baris muatan per bungkus. | Baris baru MEWARISI setelan baris terakhir, dan pewarisan itu disebutkan di keterangan draf. |
| 4 | Menekan Simpan. | Mengantrekan `POST /stock/titips` beserta kunci idempotensi. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Tempatnya bebas | Loket, outlet, bahkan rumah kenalan. Realitas lapangan tidak mengenal daftar tempat resmi, dan memaksakannya akan membuat sales mencatat tempat yang salah. |
| A2 | Bukan konsinyasi | Titip adalah PARKIR, bukan penitipan untuk dijual. Tidak ada quotation, tidak ada uang, dan tidak ada invoice yang menyusul. |
| A3 | Membuang draf | Aksi yang membuang ketikan lewat dialog konfirmasi; yang hanya menimpa setelan (mis. menyetel kondisi semua baris) tidak, sebab bisa dikembalikan satu ketukan. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Stok asal tidak cukup | **422 `STOCK_INSUFFICIENT`**. |
| E2 | Payload ditolak skema | Pesannya diterjemahkan lewat `core/validation.ts` menjadi kalimat yang bisa ditindaklanjuti sales, bukan pesan mentah pustaka validasi. |

#### UC-S-20 — Ambil Barang Titipan

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-S-20 |
| **Nama** | Ambil Barang Titipan |
| **Aktor Utama** | Sales Staff |
| **Deskripsi** | Mengambil kembali barang yang dititipkan, seluruhnya atau sebagian. |
| **Pemicu** | Sales melewati tempat titipan dan van punya ruang. |
| **Prakondisi** | Punya `titip:pickup`; ada titipan berstatus `OPEN`. |
| **Pascakondisi** | 1. Movement lokasi titip → van.<br/>2. `pickedQty` bertambah.<br/>3. Status menjadi `PICKED_UP` hanya bila SELURUH item habis. |
| **Hak Akses** | `titip:pickup` (ambil), `titip:read` (lihat daftar) |
| **Endpoint** | `POST /stock/titip-pickups`, `GET /stock/titips` (§6.4) |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka daftar titipan yang masih terbuka. | Menampilkan kartu titipan; blok baris yang sudah habis dilipat dan tertutup secara bawaan. |
| 2 | Memilih item dan jumlah yang diambil. | Menghitung sisa per baris. |
| 3 | Menekan Simpan. | Mengantrekan `POST /stock/titip-pickups` beserta kunci idempotensi. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Ambil sebagian | Sah. Titipan tetap `OPEN` dengan sisa yang berkurang — van punya batas, dan memaksa ambil-semua akan membuat sales meninggalkan barangnya tanpa catatan. |
| A2 | Melintasi batas trip | Titipan yang belum diambil bertahan melewati penutupan trip dan bisa diambil pada trip berikutnya. Ia bukan penghalang penutupan. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Jumlah melebihi sisa | **400 `VALIDATION_FAILED`**. |

#### UC-S-21 — Cetak Struk Thermal

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-S-21 |
| **Nama** | Cetak Struk Thermal |
| **Aktor Utama** | Sales Staff |
| **Deskripsi** | Memberi pelanggan bukti tercetak di tempat. |
| **Pemicu** | Sebuah dokumen terbit, atau sales membukanya kembali dari riwayat. |
| **Prakondisi** | Printer sudah dipasangkan (Bluetooth, USB, atau jaringan). |
| **Pascakondisi** | Struk tercetak. Tidak ada data server yang berubah. |
| **Hak Akses** | — (sepenuhnya lokal) |
| **Endpoint** | — |
| **Status** | ⏳ — ikon cetak sudah berdiri di layar ringkasan slip dan balance stock, dan MENGAKU bahwa pencetakannya masih dalam pengembangan |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Menekan ikon cetak pada layar ringkasan dokumen. | Menawarkan daftar printer yang sudah dipasangkan. |
| 2 | Memilih printer. | Merangkai tata letak sesuai lebar kertas (58 mm atau 80 mm). |
| 3 | — | Mengirim struk ke printer. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Sepenuhnya lokal | Tidak butuh jaringan sama sekali; dokumen yang dicetak berasal dari cache. Struk yang hanya bisa dicetak saat daring tidak berguna di lapangan. |
| A2 | Profil kertas | Tata letak berbeda per lebar; salah profil menghasilkan struk terpotong. Profilnya melekat pada printer yang dipasangkan, bukan dipilih tiap kali. |
| A3 | Belum tersedia | Ikonnya tetap dipasang dan membuka dialog "masih dalam tahap pengembangan". Fitur yang absen tak bisa dibedakan dari fitur yang belum ditemukan — sales akan mencarinya di setiap layar, lalu menyimpulkan aplikasinya rusak. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Printer tak terjangkau | Cetak bisa diulang kapan saja dari riwayat dokumen. Kegagalan mencetak TIDAK membatalkan transaksinya — uang sudah diterima, kertas hanya salinan. |

#### UC-S-22 — Lihat Piutang & Invoice Outlet

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-S-22 |
| **Nama** | Lihat Piutang & Invoice Outlet |
| **Aktor Utama** | Sales Staff |
| **Deskripsi** | Mengetahui berapa utang outlet sebelum menemuinya, agar penagihan bisa disiapkan. |
| **Pemicu** | Sales membuka outlet dari susunan rute. |
| **Prakondisi** | Punya `invoice:read`. |
| **Pascakondisi** | Murni baca, dari cache lokal. |
| **Hak Akses** | `invoice:read` |
| **Endpoint** | `GET /receivables?outletId=`, `GET /invoices?outletId=` (§13.1, §8.4); sisi mobile TIDAK memanggil keduanya — ia membaca cache `/sync/pull` |
| **Status** | ✅ (2 Sep 2026) |

**Dua permukaan, peran berbeda — angkanya satu.**

| Layar | Isi |
|---|---|
| `Trip → Rencana kunjungan → [outlet] → Kunjungan` (hub outlet) | Piutang outlet ITU saja, terbaca **sebelum** Check-in. Kartunya HILANG bila tak ada tagihan beredar — bukan memajang Rp 0. **Murni baca, sengaja tidak bisa ditekan**: menekannya berarti melompat ke pembayaran sebelum kunjungan dimulai, padahal check-in belum terjadi sehingga belum ada kunjungan untuk ditempeli kuitansi. |
| `Trip → Pembayaran` | SELURUH outlet menunggak, tunggakan terbesar di atas — pintu penagihan di luar kunjungan (UC-S-11). |

Keduanya memakai satu perhitungan, `rakitPiutangOutlet` di `src/db/read/receivables.ts`.
**Letaknya di `db/`, bukan di salah satu fitur, karena `features/*` dilarang saling impor** —
hub outlet milik `features/activity` sedangkan hitungannya lahir di `features/payment`.
Preseden yang diikuti `db/read/visit-docs.ts`; operan prop lewat lapisan `app` (pola
`useRingkasanLapangan`) sengaja TIDAK dipakai, sebab pola itu ada khusus untuk keluar dari
`src/sync` yang mengimpor `features/*`, dan di sini tak ada yang membutuhkannya. Yang dibeli
oleh satu sumber itu: dua layar yang memajang angka berbeda untuk hal yang sama menjadi
mustahil.

**Angkanya dihitung dari tabel `invoices`, BUKAN dari cache `receivables`.** Keduanya ada di
perangkat dan keduanya menjawab "berapa piutang outlet ini", tetapi hanya yang pertama ikut
bergeser saat sales mencatat pembayaran tanpa sinyal — `receivables` adalah agregat SERVER
yang baru berubah pada penyegaran berikutnya, sehingga daftar akan terus menawarkan outlet
yang barusan melunasi, dengan angka yang sudah tidak benar. `receivables` hanya dipakai
sebagai cadangan NAMA outlet yang belum tersalin ke katalog perangkat.

**Tanggal hari ini datang dari `ClockPort`, bukan `new Date()`**, dan dibandingkan memakai
bagian tanggal LOKAL — bukan `toISOString()`. Tanpa itu, pagi hari di WIB akan menandai
tagihan yang jatuh tempo HARI INI sebagai sudah lewat.

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka outlet dari susunan rute. | Membaca invoice beredar dari cache lokal — hanya yang bersisa, bukan `PAID`/`VOID`. |
| 2 | — | Menampilkan cacah tagihan beredar, nilai beredar, dan jatuh tempo terlama. Yang sudah lewat tempo ditandai berbeda, sebab itulah yang menentukan urutan penagihan. |
| 3 | Menyiapkan penagihan (UC-S-11). | — |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Data berasal dari sinkronisasi | Invoice beredar dan piutang ikut dalam potret sinkronisasi, sehingga terbaca tanpa sinyal. Umurnya sama dengan umur sinkronisasi terakhir dan harus terlihat di layar. Kalimatnya menyebut apa yang berumur dan apa yang TIDAK: pembayaran yang dicatat sales tanpa sinyal sudah ikut terhitung (angkanya dari `invoices` perangkat), sedangkan tagihan baru yang terbit di kantor sesudah jam itu belum. |
| A2 | Seluruh tagihannya tanpa jatuh tempo | Berbunyi "jatuh tempo belum ditetapkan kantor", bukan tanggal karangan maupun bidang kosong — `dueDate` boleh null (tagihan tunai, dan tagihan yang lahir di perangkat). |
| A3 | Perangkat belum pernah menarik data kantor | Mengaku demikian, dan menyebut bahwa angkanya hanya berasal dari yang tercatat di perangkat ini. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Outlet baru tanpa riwayat | Keadaan kosong yang menjelaskan, bukan angka nol yang ambigu. |

#### UC-S-23 — Lihat Sisa Muatan Van

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-S-23 |
| **Nama** | Lihat Sisa Muatan Van |
| **Aktor Utama** | Sales Staff |
| **Deskripsi** | Mengetahui apa yang masih ada di van sebelum menawarkannya ke outlet berikutnya. |
| **Pemicu** | Sales membuka Muatan van. |
| **Prakondisi** | Punya `stock:view`; trip `IN_PROGRESS`. |
| **Pascakondisi** | Murni baca; responsnya ditulis tembus ke SQLite. |
| **Hak Akses** | `stock:view` |
| **Endpoint** | `GET /stock/balances?locationId=<van>` (§5.3) |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka Trip lalu Muatan van. | Menampilkan saldo per produk dan kondisi pada lokasi van tripnya. |
| 2 | — | Menulis responsnya tembus ke SQLite setiap kali berhasil ditarik. |
| 3 | — | Angka berkurang seiring penjualan dan bertambah seiring retur atau top-up. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Sales sedang luring | Dibaca dari cache lokal. **Van kosong dibedakan dari van yang belum tertarik**: keduanya menghasilkan daftar kosong, tetapi hanya yang kedua bisa diperbaiki sales sendiri lewat tarik-untuk-segarkan. |
| A2 | `GOOD` tidak pernah digabung dengan `OBBF`/`SPOILED` | Yang boleh ditawarkan ke outlet hanya `GOOD`; satu angka gabungan membuat sales menjanjikan barang yang tak boleh dijual — kesalahan yang baru ketahuan setelah kesepakatan dibuat. |
| A3 | Saldo MINUS | Dipajang apa adanya. Ia hasil sah opname selisih kurang dan justru baris yang paling perlu dilaporkan ke gudang; membulatkannya ke nol menyembunyikan selisih yang sedang dicari orang. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Tanpa `stock:view` | **403 `PERMISSION_DENIED`**. |
| E2 | `vanLocationId` kosong di cache | Layar DIAM alih-alih menebak lokasi — saldo lokasi yang salah lebih buruk daripada tidak ada saldo. |

#### UC-S-24 — Lihat Trip yang Sedang Dijalani

| Identifikasi | Keterangan |
|---|---|
| **Kode** | UC-S-24 |
| **Nama** | Lihat Trip yang Sedang Dijalani |
| **Aktor Utama** | Sales Staff |
| **Deskripsi** | Mengetahui trip mana yang sedang dijalani beserta statusnya — konteks WAJIB setiap mutasi lapangan, sebab semuanya membawa `tripId`. |
| **Pemicu** | Sales membuka tab Trip. |
| **Prakondisi** | Punya `trip:read_own`. |
| **Pascakondisi** | Layar menampilkan rute, rencana tanggal, dan status trip; keempat pintu aksi (biaya, top-up, cargo, titipan) terbuka hanya bila `IN_PROGRESS`. |
| **Hak Akses** | `trip:read_own` — sengaja BUKAN `trip:read`, yang tak menyaring per-pemilik dan detailnya membawa kas serta piutang SELURUH trip |
| **Endpoint** | `GET /trips/current` (§6.1) |
| **Status** | ✅ |

**Skenario Utama**

| No | Aksi Aktor | Respons Sistem |
|---|---|---|
| 1 | Membuka tab Trip. | Menampilkan trip dari cache SQLite — segera, tanpa menunggu jaringan. |
| 2 | Menarik layar ke bawah. | Memanggil `GET /trips/current` lalu keempat daftar dokumen lapangan. |

**Skenario Alternatif**

| Kode | Kondisi | Penanganan |
|---|---|---|
| A1 | Trip masih `PLANNED` | Layar menyebut "Menunggu muat van" dan MENUTUP keempat pintu aksinya. Status berpindah ke `IN_PROGRESS` sebagai AKIBAT gudang memuat van, bukan karena sales menekan tombol — jadi tidak ada aksi "Mulai trip". |
| A2 | Sales sedang antar-trip | Layar mengatakan "Belum ada trip", bukan menampilkan kesalahan. Itu keadaan NORMAL setiap pergantian trip. |
| A3 | Ada beberapa trip `PLANNED` | Yang dibalas adalah tanggal berangkat TERDEKAT. Aturan "satu sales satu trip" hanya berlaku untuk `IN_PROGRESS`; menjadwalkan trip berikutnya tetap boleh. |

**Skenario Gagal**

| Kode | Kondisi | Penanganan |
|---|---|---|
| E1 | Sales sedang luring | Layar tetap terisi dari cache. Kegagalan penyegaran ditampilkan sebagai keterangan, bukan layar kosong. |

---

> Bernomor 24 meski letaknya di akhir bab: penomoran use case tidak pernah diurutkan ulang,
> sebab nomornya dipakai matriks keterlacakan §5 dan dirujuk dari berkas lain. Letaknya
> sesudah keempat use case logistik lapangan, padahal ia PRASYARAT mereka.

## 5. Keterlacakan

### 5.1 Kelompok FR → Use Case

Kolom kiri adalah kelompok persyaratan fungsional di [PRD.md](PRD.md) §10.

| Kelompok FR | Use Case | Modul backend |
|---|---|---|
| FR-AUTH | UC-G-01, UC-G-02, UC-G-03, UC-G-04 | `snack-auth` |
| FR-RBAC | UC-O-14, UC-G-01 | `snack-auth` |
| FR-DASH | UC-O-01, UC-W-01, UC-S-04 | `snack-reporting` |
| FR-MD | UC-O-02 … UC-O-05, UC-O-08 … UC-O-13, UC-S-05 | `snack-master` |
| FR-PRICE | UC-O-08, UC-O-09 | `snack-master` |
| FR-PROD | UC-W-02 | `snack-stock` |
| FR-WH | UC-W-03 … UC-W-07, UC-W-10, UC-S-23 | `snack-stock` |
| FR-TRIP | UC-O-16, UC-O-17, UC-W-09, UC-W-11, UC-S-24 | `snack-trip` |
| FR-CARGO | UC-W-12, UC-S-18, UC-S-19, UC-S-20 | `snack-trip` |
| FR-TOPUP | UC-S-17, UC-W-13 | `snack-trip` |
| FR-SWAP | UC-S-12 | `snack-sales` |
| FR-PACK | UC-W-09, UC-W-12, UC-S-19 | `snack-trip` |
| FR-ACT | UC-S-06, UC-S-07, UC-S-08 | `snack-sales` |
| FR-SALES | UC-S-10, UC-S-15 | `snack-sales` |
| FR-BAL | UC-S-09 | `snack-sales` |
| FR-PAY | UC-S-11, UC-O-28, UC-O-29 | `snack-sales` |
| FR-CHK | UC-S-14 | `snack-sales` |
| FR-FOC | UC-S-14, UC-O-22 | `snack-sales` |
| FR-RET | UC-S-09 | `snack-sales` |
| FR-EXP | UC-S-16 | `snack-trip` |
| FR-AR | UC-O-20, UC-O-15, UC-S-22 | `snack-sales` |
| FR-OFFLINE | UC-S-01, UC-S-02, UC-S-03 | `snack-platform` + mobile |
| FR-PRINT | UC-S-21 | (mobile, lokal) |
| FR-FCST | UC-O-21 | `snack-reporting` |
| FR-AUDIT | UC-O-24 | `snack-reporting` |
| FR-SET | UC-O-25 | `snack-reporting` |
| FR-PERF | UC-O-23 | `snack-reporting` |
| FR-NOTIF | UC-G-05 | `snack-notification` |
| FR-EXPORT | UC-O-26 | `snack-reporting` |
| FR-TRIPMON | UC-O-18 | `snack-reporting` (**bukan `snack-trip`** — bacaan lintas modul; endpointnya `GET /monitoring/trips/{id}`, API_CONTRACT §14.7) |

> **FR-IMPORT** di luar cakupan (entity `BulkImport` ada, endpoint tidak). **FR-REFUND**
> dicabut seluruhnya 14 Agu 2026 — retur diselesaikan lewat swap (UC-S-12), konsinyasi tak
> laku lewat balance stock (UC-S-09), dan koreksi uang masuk lewat void kuitansi (UC-O-28).

Empat persyaratan sengaja **tidak** menjadi use case tersendiri karena bukan sesuatu yang
dilakukan aktor:

| FR | Alasan |
|---|---|
| FR-RBAC-04 | Penegakan hak akses di backend — sifat sistem, bukan aksi pengguna. Ia hadir sebagai baris **Hak Akses** di setiap use case. |
| FR-RBAC-05 | Pengarahan rute frontend — akibat dari hak akses, bukan tujuan yang dikejar pengguna. |
| FR-OFFLINE-05 | Penyelesaian konflik — perilaku mesin sinkronisasi, terwujud sebagai skenario gagal di UC-S-03. |
| FR-PACK-01/02 | Format daftar muat — bentuk data yang dipakai UC-W-09, UC-W-12, dan UC-S-19, bukan aksi tersendiri. |

### 5.2 Use Case → Layar

| Layar | Use Case | Keadaan |
|---|---|---|
| `/owner/dashboard` | UC-O-01 | ✅ |
| `/owner/categories` | UC-O-02 | ✅ |
| `/owner/products` (+ `[id]`) | UC-O-03, UC-O-04 | ✅ |
| `/owner/outlets` (+ `[id]`) | UC-O-05, UC-O-15 | ✅ (UC-O-06/07 dicabut 2 Sep 2026) |
| `/owner/pricing` (+ `[id]`) | UC-O-08, UC-O-09 | ✅ |
| `/owner/routes` (+ `[id]`) | UC-O-10, UC-O-11 | ✅ |
| `/owner/users` | UC-O-12, UC-O-13, UC-G-04 | ✅ |
| `/owner/trips` (+ `[id]`, `[id]/activities`, `[id]/live-monitor`) | UC-O-16, UC-O-17, UC-O-18 | ✅ (live-monitor 2 Sep 2026; BUKAN entri menu — rute tak-terdaftar ber-`trip:read`) |
| `/owner/forecast` | UC-O-21 | ✅ |
| `/owner/performance` (+ `[userId]`) | UC-O-23 | ✅ |
| `/owner/receivables` (+ `[outletId]`) | UC-O-20, UC-O-28, UC-O-29 | ✅ |
| `/owner/invoices` | — (daftar penjualan se-perusahaan, TECH_DEBT T-4) | `under-construction` |
| `/owner/reports` | UC-O-22 ✅, UC-O-26 ✅ | penuh: laporan FOC + form ekspor & riwayat job |
| `/owner/audit-logs` | UC-O-24 | ✅ |
| `/owner/settings` | UC-O-25 | `under-construction` |
| `/owner/roles` (+ `[id]`) | UC-O-14 | ✅ (9 Sep 2026, melunasi TECH_DEBT T-8) |
| `/warehouse/dashboard` | UC-W-01 | ✅ |
| `/warehouse/production-batches` | UC-W-02 | ✅ |
| `/warehouse/stock/movements` | UC-W-03, UC-W-07, UC-W-11 | ✅ |
| `/warehouse/stock/balances` | UC-W-04, UC-W-05 | ✅ |
| `/warehouse/stock/opnames` | UC-W-06, UC-W-10 | ✅ |
| `/warehouse/trips` (+ van-loadings) | UC-W-09 | ✅ |
| `/warehouse/cargo` (+ `[id]`) | UC-W-12 | ✅ (rincian + selisih terima, 21 Agu 2026) |
| `/warehouse/topup-requests` | UC-W-13 | ✅ |
| mobile — tab Beranda | UC-S-04 | ✅ |
| mobile — tab Produk | UC-S-01 | ✅ |
| mobile — tab Sinkron | UC-S-02, UC-S-03 | ✅ (Batalkan & Coba lagi, 21 Agu 2026) |
| mobile — tab Trip | UC-S-24 | ✅ |
| mobile — tab Profil + Setelan | — (identitas, keadaan perangkat, keluar; tema/ukuran teks/sinkron otomatis/hapus data lokal) | ✅ (19 Agu 2026) |
| mobile — Trip → Biaya trip | UC-S-16 | ✅ (tanpa foto struk, TECH_DEBT T-17) |
| mobile — Trip → Ajukan top-up | UC-S-17 | ✅ |
| mobile — Trip → Ambil cargo | UC-S-18 | ✅ |
| mobile — Trip → Titipan | UC-S-19, UC-S-20 | ✅ |
| mobile — Trip → Muatan van | UC-S-23 | ✅ (19–21 Agu 2026) |
| mobile — Trip → Rencana kunjungan | UC-S-06 (pintu masuk) | ✅ (22 Agu 2026) |
| mobile — Kunjungan (hub outlet) | UC-S-06 (riwayat & keadaan), UC-S-08 (pembatalan) | ✅ (pembatalan 1 Sep 2026) |
| mobile — rantai kunjungan (6 langkah) | UC-S-07, UC-S-09…UC-S-12, UC-S-14 | ✅ (22–29 Agu 2026) — check-in → balance stock → stock in slip → **swap** → pembayaran → checkout, masing-masing satu layar, plus layar RINGKASAN untuk lima di antaranya |
| mobile — Trip → Penjualan di van | UC-S-15 | ✅ (26 Agu 2026) — rantai yang SAMA ber-`kind = WALK_IN`; balance stock & swap absen dari rantainya |
| mobile — Trip → Pembayaran (di luar kunjungan) | UC-S-11 | ✅ (24 Agu 2026) — pintu kedua untuk menyapu piutang lama |
| mobile — Kunjungan → kartu piutang outlet | UC-S-22 | ✅ (2 Sep 2026) — dibaca SEBELUM check-in; hilang bila outlet tak menunggak |
| mobile — Trip → Outlet baru | UC-S-05 | ✅ (2 Sep 2026) — outlet lahir ACTIVE, id dari klien, langsung bisa dikunjungi |
| mobile — belum ada layarnya | UC-S-21 | ⏳ |

**Peran GUDANG lengkap 9/9 sejak 13 Agu 2026** — peran pertama tanpa satu pun layar
`under-construction`. Placeholder yang tersisa semuanya milik owner, dan semuanya menunggu
BACKEND, bukan menunggu layar.

**Peta layar sisi mobile disamakan dengan kenyataan 21 Agu 2026**: sebelumnya ia meringkas
seluruh tab Trip menjadi satu baris lalu menyapu sisanya ke "belum ada layarnya", padahal
lima layar di bawah tab itu sudah jalan sejak 13 Agu dan dua lagi menyusul 19–21 Agu.

Tiga baris **turun** dari daftar "belum ada layarnya" dengan urutan pengerjaan yang sama dan
disengaja — endpoint dibuat BERSAMA layar yang memakainya, sebab endpoint tanpa pemakai adalah
kode yang tidak pernah dibuktikan benar: **UC-S-04** (Dashboard Sales, 15 Agu 2026, melunasi
TECH_DEBT T-11 yang menahannya justru karena belum ada pemakainya), **UC-O-23** (Performance
per Sales, 15 Agu 2026), dan **UC-O-22** (Laporan FOC, 14 Agu 2026 — sisi bacanya dibuka dan
layarnya dibangun di dalam `/owner/reports`, yang karenanya berhenti menjadi placeholder utuh).

---

## 6. Lampiran

### A. Rekapitulasi status

| Simbol | Arti | Jumlah |
|---|---|---|
| ✅ | Endpoint berjalan dan ada layar yang memakainya | 59 |
| 🟡 | Satu sisi sudah ada, sisi lain belum | 2 |
| ⏳ | Baru spesifikasi | 6 |

> **Dihitung ULANG 2 Sep 2026** dari tabel §2.1–§2.4 (67 use case), bukan diwariskan. Angka
> sebelumnya di berkas ini (49/7/11) berhenti di 24 Agu 2026 dan sudah lama tidak cocok dengan
> katalognya sendiri; angka di `USE_CASES.md` (55/5/7, dihitung ulang 29 Agu) pun tertinggal
> satu setelah UC-S-08 selesai 1 Sep. **Yang berpindah sejak 24 Agu:** UC-S-11 (pembayaran) dan
> UC-S-14 (checkout) ⏳ → ✅; UC-S-03 (luring & outbox) dan UC-S-07 (foto kunjungan) 🟡 → ✅;
> UC-S-08 (pembatalan kunjungan) ⏳ → ✅ pada 1 Sep 2026 — sisi tulis `snack-sales` tak punya
> endpoint yang tertinggal lagi dan TECH_DEBT T-2 tutup; UC-O-18 (monitor trip) 🟡 → ✅ pada
> 2 Sep 2026 bersama T-12; dan UC-S-22 (piutang outlet) 🟡 → ✅ pada hari yang sama —
> **yang terakhir ini karena catatannya KELIRU, bukan karena pekerjaan besar**: layarnya
> sudah berdiri sejak 24 Agu, dan yang benar-benar kurang cuma tiga hal kecil. Lihat catatan
> di bawah tabel 🟡. **Menyusul pada hari yang sama: UC-G-04 (ganti password sendiri)
> 🟡 → ✅ — bukan karena ada layar baru melainkan karena AKTORNYA menyempit jadi Owner
> semata; layar mobile yang dulu ditunggu dicabut dari rencana.**

**Tak ada lagi use case owner yang bertanda 🟡.** UC-O-14 (Atur Izin Role) — satu-satunya
yang tersisa — menjadi ✅ pada 9 Sep 2026 begitu `/owner/roles` + `/owner/roles/{id}`
terpasang, melunasi TECH_DEBT T-8. Bersamanya ikut dibereskan dua hal yang bukan bagian
layar: pagar server untuk E2 (422 `ROLE_LOCKOUT_FORBIDDEN`) dan jejak `audit_logs` untuk
perubahan izin peran, yang sebelumnya satu-satunya perubahan RBAC yang tak berjejak.

> **UC-G-04 keluar dari daftar ini 2 Sep 2026 — karena LINGKUPNYA menyempit, bukan karena
> ada layar baru.** Baris lamanya berbunyi "aplikasi mobile belum punya layar ganti
> password", dan itu benar sebagai fakta tetapi salah sebagai utang: aktor use case ini
> kini Owner semata, dan Owner mengganti passwordnya dari `/owner/users` yang sudah
> berjalan sejak 11 Agu 2026. Password gudang & sales diganti Owner lewat UC-O-13. Layar
> mobile yang dulu ditunggu tidak akan dibangun.

> **UC-S-22 keluar dari daftar ini 2 Sep 2026 — dan catatannya dulu KELIRU, bukan sekadar
> tertinggal.** Baris lamanya berbunyi "layar mobile belum ada", padahal layarnya sudah ada
> sejak 24 Agu 2026 (`Trip → Pembayaran`, daftar outlet menunggak). Yang benar-benar kurang
> cuma tiga hal, dan ketiganya lunas hari ini: **jatuh tempo terlama** tak pernah dipajang
> walau `dueDate` sudah sampai ke perangkat; **pemicunya** menyimpang dari use case ini —
> sales harus ingat membuka menu Pembayaran, padahal yang diminta adalah tahu utang toko
> **sebelum menemuinya**, sehingga kini ada kartu piutang di hub outlet yang terbaca sebelum
> Check-in; dan **A1** menuntut umur sinkronisasi terlihat, sementara yang ada hanya
> tarik-untuk-menyegarkan. Pelajaran yang layak diwariskan: **status yang salah lebih mahal
> daripada status yang basi** — selama setahun catatan ini menyuruh orang membangun layar
> yang sudah berdiri, dan menyembunyikan tiga celah kecil yang sebenarnya bisa ditutup
> dalam sehari.

Kedua yang bertanda ⏳: UC-G-05 (notifikasi in-app) dan UC-S-21 (cetak struk thermal).
**UC-O-24 (audit log) keluar 8 Sep 2026** — dan ia melunasi janji yang dibuat UC-O-25:
tabel yang sejak 3 Sep berisi baris tanpa satu pun pembaca kini punya layarnya, sekaligus
lima penulis baru sehingga isinya tidak lagi hanya perubahan pengaturan. UC-O-07 keluar dari daftar ini 2 Sep 2026 karena DICABUT, bukan
karena dibangun; UC-O-25 (pengaturan sistem) keluar 3 Sep 2026 karena dibangun — dan ia
yang menerbitkan baris `audit_logs` PERTAMA, sehingga UC-O-24 kini punya data untuk
ditampilkan. **UC-O-26 (ekspor laporan) keluar 5 Sep 2026**, dan ia menutup UC-G-05 dengan
cara yang berbeda dari yang direncanakan: A1-nya meminta owner "diberi tahu saat berkasnya
siap", tetapi yang dibangun adalah daftar riwayat yang MENYEGAR DIRI. Modul notifikasi
tetap kosong, dan UC-O-26 sengaja tidak memikul pembangunannya — owner memang sedang
berada di layar itu saat menekan Buat berkas, jadi lonceng tidak menambah apa pun yang
belum dilihatnya.

### B. Konvensi nomor dokumen

Format `XX-MMyy-NNNNNN`; nomor urut mulai dari nol tiap tahun.

| Awalan | Dokumen | Use case yang menerbitkan |
|---|---|---|
| `PB` | Production Batch | UC-W-02 |
| `OP` | Stock Opname | UC-W-06, UC-W-10 |
| `CG` | Cargo Shipment | UC-W-12 |
| `SI` | Quotation (Stock In Slip) | UC-S-10, UC-S-15 |
| `IN` | Invoice | UC-S-09, UC-S-10, UC-S-15 |
| `EX` | Trip Expense | UC-S-16 |
| `TR` | Trip Closure | UC-O-17 |

### C. Status entitas yang dirujuk

| Entitas | Nilai | Catatan |
|---|---|---|
| Outlet | `PENDING_APPROVAL` → `ACTIVE` / `INACTIVE` | Buatan sales lahir pending; buatan owner langsung aktif |
| Trip | `PLANNED` → `IN_PROGRESS` → `CLOSED` | Menjadi berjalan karena van loading, bukan karena tombol |
| Activity | `STARTED` → `COMPLETED` / `CANCELED` | Tuntas lewat checkout; `serviceType = CLOSED` langsung `COMPLETED` |
| Quotation | `PENDING` → `SUCCESS` (+ bertanda diretur) | `PENDING` = konsinyasi yang belum diakui sebagai penjualan |
| Invoice | `UNPAID` → `PARTIAL` → `PAID`; `VOID` | `VOID` hanya lewat pembatalan kunjungan |
| Receipt | `ACTIVE` → `VOID` | Void hanya oleh Owner (UC-O-28) |
| Cargo | `IN_TRANSIT` → `PICKED_UP` / `CANCELED` | Tidak ada `ARRIVED` — kedatangan tidak teramati sistem |
| Titip | `OPEN` → `PICKED_UP` | Boleh diambil sebagian; bertahan melewati batas trip |
| Top-up | `PENDING` → `FULFILLED` / `PARTIALLY_FULFILLED` / `REJECTED` | Terpenuhi sebagai akibat pengiriman cargo |
| Opname | `DRAFT` → `COMPLETED` | Penyesuaian terbit saat `COMPLETED` |

### D. Kondisi stok

`GOOD` dan `OBBF` keduanya **layak jual**; `SPOILED` tidak. Pemisahan `OBBF` berguna untuk
penentuan harga dan penelusuran, bukan untuk mengeluarkannya dari stok.

### E. Tautan silang

- [PRD.md](PRD.md) — user story dan persyaratan fungsional
- [PDD.md](PDD.md) — rancangan sistem, state machine, printer
- [API_CONTRACT.md](API_CONTRACT.md) — endpoint, hak akses, kode kesalahan
- [DB_SCHEMA.md](DB_SCHEMA.md) — tabel dan kamus data
- [OWNER_FLOW.md](OWNER_FLOW.md) — perjalanan Owner, layar demi layar
- [TECH_DEBT.md](TECH_DEBT.md) — utang teknis yang sudah terpasang
