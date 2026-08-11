# Use Case Specification
## Sistem Inventory & Penjualan Aneka Snack Minang

| Atribut | Nilai |
|---|---|
| **Versi** | 1.0 |
| **Tanggal** | 11 Agustus 2026 |
| **Penulis** | Fajri Khairan Masti (NIM 02032311021) |
| **Status** | Final — Fase Elaboration RUP |
| **Menggantikan** | [PDD.md](PDD.md) §3.2 (katalog UC-01…UC-23 yang tidak lengkap) |

### Revision History

| Versi | Tanggal | Perubahan |
|---|---|---|
| 1.0 | 11 Agu 2026 | Terbitan pertama. 68 use case ketiga role dengan spesifikasi penuh, matriks keterlacakan ke FR PRD & endpoint API_CONTRACT, dan daftar koreksi terhadap dokumen lain. |
| 1.1 | 12 Agu 2026 | Tiga perbaikan yang saling terkait, dipicu pertanyaan "cancel activity itu reset ke sebelum check-in?". (1) **UC-O-28 Void Receipt** — receipt yang salah input sebelumnya tidak punya jalan koreksi mana pun. (2) **Walk-in kini sebuah activity** (`kind`), sehingga owner punya satu lini masa per trip dan pembatalannya tak butuh endpoint tersendiri. (3) **`serviceType` NORMAL/CLOSED** — outlet tutup dicatat saat check-in, bukan lewat cancel; cancel jadi murni untuk catatan yang keliru. |

### Daftar Isi

1. [Pendahuluan](#1-pendahuluan)
2. [Aktor & Ruang Lingkup](#2-aktor--ruang-lingkup)
3. [Diagram Use Case](#3-diagram-use-case)
4. [Katalog Use Case](#4-katalog-use-case)
5. [UC-G — Use Case Umum](#5-uc-g--use-case-umum)
6. [UC-O — Use Case Owner](#6-uc-o--use-case-owner)
7. [UC-W — Use Case Warehouse Staff](#7-uc-w--use-case-warehouse-staff)
8. [UC-S — Use Case Sales Staff](#8-uc-s--use-case-sales-staff)
9. [Matriks Keterlacakan](#9-matriks-keterlacakan)
10. [Koreksi terhadap Dokumen Lain](#10-koreksi-terhadap-dokumen-lain)
11. [Lampiran](#11-lampiran)

---

## 1. Pendahuluan

### 1.1 Tujuan Dokumen

Berkas ini memuat **seluruh** use case sistem, satu per satu, dengan pre-condition, alur
utama, alur alternatif, dan penanganan kegagalan. Ia menjawab pertanyaan "apa saja yang
bisa dilakukan tiap peran, dan apa yang terjadi kalau melenceng" — pertanyaan yang selama
ini harus dijawab dengan membuka empat dokumen sekaligus.

### 1.2 Kenapa dokumen ini ada

[PDD.md](PDD.md) §3.2 sudah memuat katalog use case, tapi **tidak lengkap dalam dua arah**:

- Dari 23 baris di sana, hanya **tiga** yang punya spesifikasi penuh (UC-14, UC-15, UC-17).
  Dua puluh sisanya cuma satu kalimat deskripsi.
- Katalognya sendiri melewatkan ±40 kapabilitas yang sudah dirancang di [PRD.md](PRD.md)
  §10 (146 FR) dan [API_CONTRACT.md](API_CONTRACT.md): manajemen pengguna & izin role,
  golongan harga, permintaan top-up, titip barang, tukar barang, checkout + FOC, piutang,
  audit log, pengaturan sistem, export laporan, bulk import, notifikasi, dan sinkronisasi
  offline.

Selain itu [OWNER_FLOW.md](OWNER_FLOW.md) membahas Owner sampai ke layar, sementara
**Warehouse dan Sales tidak punya dokumen alur sama sekali** — dua peran yang justru
memegang seluruh pergerakan barang dan uang.

### 1.3 Hubungan dengan dokumen lain

| Dokumen | Perannya | Hubungan dengan berkas ini |
|---|---|---|
| [PRD.md](PRD.md) | Apa yang **diinginkan** — user story (§9) & persyaratan fungsional (§10) | Tiap use case menyebut FR yang dipenuhinya (§9) |
| [PDD.md](PDD.md) | Bagaimana sistem **dirancang** — arsitektur, state machine, urutan interaksi | Tiap use case menyebut padanan UC-xx lamanya |
| [API_CONTRACT.md](API_CONTRACT.md) | **Kontrak** endpoint, izin, kode error | Sumber baris Endpoint, Permission & Exception Flow |
| [DB_SCHEMA.md](DB_SCHEMA.md) | Tabel & kamus data | Sumber nama entitas dan enum status |
| [OWNER_FLOW.md](OWNER_FLOW.md) | **Perjalanan** Owner, layar demi layar | Berkas ini spesifikasi per use case; OWNER_FLOW urutan hari kerjanya |
| [TECH_DEBT.md](TECH_DEBT.md) | Utang teknis yang sudah terpasang di kode | Baca sebelum menganggap sebuah perilaku aneh sebagai bug baru |

### 1.4 Cara membaca kolom Status

Kolom **Status** menyatakan keadaan implementasi **hari ini (11 Agu 2026)**, bukan
prioritas. Prioritas ada di kolom MoSCoW milik FR di PRD §10.

| Simbol | Arti |
|---|---|
| ✅ **TERSEDIA** | Endpoint backend berjalan **dan** ada layar yang memakainya |
| 🟡 **SEBAGIAN** | Salah satu sisi sudah ada — endpoint tanpa layar, atau layar yang masih memakai data mock |
| ⏳ **BELUM ADA** | Baru spesifikasi. Controller/layarnya belum ditulis |

Dari 69 use case: **21 ✅**, **9 🟡**, **39 ⏳**. Yang belum ada terpusat di modul
`snack-trip`, `snack-sales` (sisi tulis), dan `snack-notification` — ketiganya baru
sampai entity, belum punya controller.

### 1.5 Format spesifikasi

Tiap use case memakai tabel atribut yang sama dengan [PDD.md](PDD.md) §3.3, ditambah tiga
baris di akhir (**Permission**, **Endpoint**, **Status**). Alur ditulis sebagai langkah
bernomor; kegagalan dipisah menjadi *Alternative Flow* (jalur sah yang berbeda) dan
*Exception Flow* (yang ditolak, beserta kode error dari API_CONTRACT §16.2).

---

## 2. Aktor & Ruang Lingkup

### 2.1 Tiga aktor

| Aktor | Platform | Jumlah izin | Perannya |
|---|---|---|---|
| **Owner** (`OWNER`) | Web saja | 55 (seluruh katalog) | Pemilik UMKM. Menetapkan data induk & harga, menyetujui outlet dan refund, menjadwalkan & menutup trip, membaca seluruh angka |
| **Warehouse Staff** (`WAREHOUSE_STAFF`) | Web saja | 16 | Staf gudang. Mencatat produksi, memuat van, mengirim cargo, opname, dan menanggapi permintaan top-up |
| **Sales Staff** (`SALES_STAFF`) | Mobile saja | 24 | Sales lapangan. Menjalankan trip: kunjungan, penjualan, penagihan, biaya — seluruhnya offline-first |

Gating antarmuka memakai **izin granular** (`resource:action`), bukan nama role. Nama role
di atas hanya dipakai untuk satu hal: menentukan platform yang boleh dipakai login.

### 2.2 Aturan platform per role

Sejak 11 Agu 2026 login menolak kombinasi role × platform yang tidak sesuai
(**403 `AUTH_PLATFORM_NOT_ALLOWED`**, API_CONTRACT §2.1). Alasannya sederhana: aplikasinya
memang tidak ada. Layar owner & gudang dirancang untuk layar lebar dan tidak punya
padanan di mobile; alur sales seluruhnya offline-first dan web tidak punya navigasi untuk
peran itu.

Sebelum aturan ini, sales yang login di web **berhasil** membuat sesi lalu mendarat di
`/403` — sesi sah, layar kosong, tanpa satu pun kalimat yang menjelaskan bahwa ia membuka
aplikasi yang salah.

### 2.3 Di luar cakupan

Berkas ini tidak memuat: rancangan layar (ada di OWNER_FLOW & kode), skema tabel (DB_SCHEMA),
bentuk payload JSON (API_CONTRACT), maupun keputusan arsitektur (PDD §2, architecture.md).

---

## 3. Diagram Use Case

Diagram dipecah per aktor agar terbaca — satu diagram berisi 68 simpul akan menjadi
gambar yang tidak bisa dipakai siapa pun.

**Gambar 3.1** Use Case Owner

```mermaid
graph LR
    Owner((Owner))

    subgraph MasterData[Data Induk]
        A1([Kelola Kategori & Produk])
        A2([Kelola Outlet])
        A3([Approve / Reject Outlet])
        A4([Kelola Golongan Harga])
        A5([Kelola Rute])
        A6([Kelola Pengguna & Izin Role])
    end

    subgraph Operasi[Operasional]
        B1([Buat Trip])
        B2([Tutup Trip & Rekonsiliasi])
        B3([Monitor Trip Aktif])
        B4([Approve / Reject Refund])
        B5([Pantau Piutang])
    end

    subgraph Analitik[Laporan & Sistem]
        C1([Dashboard Owner])
        C2([Forecast & Saran Reorder])
        C3([Performance per Sales])
        C4([Laporan FOC])
        C5([Audit Log])
        C6([Pengaturan Sistem])
        C7([Export Laporan])
        C8([Bulk Import])
    end

    Owner --> MasterData
    Owner --> Operasi
    Owner --> Analitik
```

**Gambar 3.2** Use Case Warehouse Staff

```mermaid
graph LR
    WH((Warehouse Staff))

    subgraph Gudang[Stok Gudang]
        D1([Catat Batch Produksi])
        D2([Pergerakan Stok Manual])
        D3([Lihat Saldo & Low Stock])
        D4([Stock Opname Gudang])
    end

    subgraph Distribusi[Distribusi]
        E1([Muat Van H-1])
        E2([Opname Van Akhir Trip])
        E3([Kembalikan Stok Van])
        E4([Kirim Cargo])
        E5([Tanggapi Top-up])
    end

    WH --> Gudang
    WH --> Distribusi
    WH --> F1([Dashboard Gudang])
```

**Gambar 3.3** Use Case Sales Staff

```mermaid
graph LR
    Sales((Sales Staff))

    subgraph Kunjungan[Kunjungan Outlet]
        G1([Check-in + Foto Bukti])
        G2([Balance Stock + Auto-Invoice])
        G3([Stock In Slip])
        G4([Terima Pembayaran])
        G5([Tukar Barang / Refund])
        G6([Checkout + FOC])
        G7([Batalkan Kunjungan])
    end

    subgraph Logistik[Logistik Lapangan]
        H1([Ajukan Top-up])
        H2([Ambil Cargo di Loket])
        H3([Titip / Ambil Titipan])
    end

    subgraph Lain[Lainnya]
        I1([Walk-in Sale])
        I2([Catat Biaya Trip])
        I3([Daftarkan Outlet Baru])
        I4([Cetak Struk Thermal])
        I5([Sinkronisasi & Kerja Offline])
    end

    Sales --> Kunjungan
    Sales --> Logistik
    Sales --> Lain
```

> **Trip tidak muncul di Gambar 3.3.** Sales *menjalankan* trip, tapi yang membuat dan
> menutupnya adalah Owner (`trip:create` & `trip:close` milik OWNER — lihat §10 temuan 1).

---

## 4. Katalog Use Case

Kolom **Ref** menunjuk padanan di [PDD.md](PDD.md) §3.2; tanda — berarti use case itu
**tidak pernah ada** di katalog lama.

### 4.1 UC-G — Umum (5)

| ID | Nama | Aktor | Ref | FR | Permission | Status |
|---|---|---|---|---|---|---|
| UC-G-01 | Login | Semua | UC-01 | FR-AUTH-01, FR-RBAC-06 | — (publik) | ✅ |
| UC-G-02 | Perpanjang Sesi | Sales | — | FR-AUTH-02 | — (refresh token) | ✅ |
| UC-G-03 | Logout | Semua | — | FR-AUTH-04 | (terautentikasi) | ✅ |
| UC-G-04 | Ganti Password Sendiri | Semua | — | FR-AUTH-03 | (terautentikasi) | ✅ |
| UC-G-05 | Lihat Notifikasi In-App | Semua | — | FR-NOTIF-* | `notification:read` | ⏳ |

### 4.2 UC-O — Owner (28)

| ID | Nama | Ref | FR | Permission | Status |
|---|---|---|---|---|---|
| UC-O-01 | Lihat Dashboard Owner | UC-02 | FR-DASH-01 | `dashboard:view_owner` | ✅ |
| UC-O-02 | Kelola Kategori Produk | — | FR-MD-01 | `product:create/update/delete` | ✅ |
| UC-O-03 | Kelola Produk | — | FR-MD-02 | `product:*` | ✅ |
| UC-O-04 | Aktifkan / Nonaktifkan Produk | — | FR-MD-02 | `product:update` | ✅ |
| UC-O-05 | Kelola Outlet | — | FR-MD-03 | `outlet:create/update/delete` | ✅ |
| UC-O-06 | Approve Outlet Baru | UC-03 | FR-MD-04 | `outlet:approve` | ✅ |
| UC-O-07 | Reject Outlet Baru | — | FR-MD-04 | `outlet:approve` | ⏳ |
| UC-O-08 | Kelola Golongan Harga | UC-04 | FR-PRICE-01 | `price_code:*` | ✅ |
| UC-O-09 | Susun Isi Golongan Harga | UC-04 | FR-PRICE-02 | `price_code:update` | ✅ |
| UC-O-10 | Kelola Rute | — | FR-MD-05 | `route:*` | ✅ |
| UC-O-11 | Susun Urutan Outlet dalam Rute | — | FR-MD-05 | `route:update` | ✅ |
| UC-O-12 | Kelola Pengguna | — | FR-MD-06 | `user:manage` | ✅ |
| UC-O-13 | Reset Password Pengguna | — | FR-MD-06 | `user:manage` | ✅ |
| UC-O-14 | Atur Izin Role | — | FR-RBAC-03 | `user:manage` | ✅ |
| UC-O-15 | Lihat Detail & Riwayat Outlet | — | FR-AR-01 | `outlet:read` + `invoice:read` | ✅ |
| UC-O-16 | Buat Trip | UC-12 | FR-TRIP-01 | `trip:create` | ⏳ |
| UC-O-17 | Tutup Trip & Rekonsiliasi Setoran | UC-23 | FR-TRIP-03 | `trip:close` | ⏳ |
| UC-O-18 | Monitor Trip Aktif Real-Time | — | FR-TRIPMON-* | `trip:create` | ⏳ |
| UC-O-19 | Approve / Reject Refund | UC-05 | FR-REFUND-02 | `refund:approve` | ⏳ |
| UC-O-20 | Pantau Piutang & Umur Utang | — | FR-AR-02, FR-AR-03 | `invoice:read` | 🟡 |
| UC-O-21 | Lihat Forecast & Saran Reorder | UC-06 | FR-FCST-* | `forecast:view` | ✅ |
| UC-O-22 | Lihat Laporan FOC | — | FR-FOC-08 | `dashboard:view_owner` | ⏳ |
| UC-O-23 | Lihat Performance per Sales | — | FR-PERF-* | `performance:view` | ⏳ |
| UC-O-24 | Lihat Audit Log | — | FR-AUDIT-* | `audit_log:view` | ⏳ |
| UC-O-25 | Kelola Pengaturan Sistem | — | FR-SET-* | `settings:read/manage` | ⏳ |
| UC-O-26 | Export Laporan | — | FR-EXPORT-* | `report:export` | ⏳ |
| UC-O-27 | Bulk Import Master Data | — | FR-IMPORT-* | `import:manage` | ⏳ |
| UC-O-28 | Batalkan Pembayaran (Void Receipt) | — | FR-PAY-09, FR-PAY-10 | `receipt:void` | ⏳ |

### 4.3 UC-W — Warehouse Staff (13)

| ID | Nama | Ref | FR | Permission | Status |
|---|---|---|---|---|---|
| UC-W-01 | Lihat Dashboard Gudang | UC-02 | FR-DASH-02 | `dashboard:view_warehouse` | 🟡 |
| UC-W-02 | Catat Batch Produksi | UC-07 | FR-PROD-01 | `stock:movement` | 🟡 |
| UC-W-03 | Catat Pergerakan Stok Manual | UC-10 | FR-WH-01 | `stock:movement` | 🟡 |
| UC-W-04 | Lihat Saldo Stok per Lokasi & Kondisi | — | FR-WH-02 | `stock:view` | 🟡 |
| UC-W-05 | Pantau Produk Stok Menipis | — | FR-WH-04 | `stock:view` | 🟡 |
| UC-W-06 | Stock Opname Gudang | UC-11 | FR-WH-03 | `stock:opname` | 🟡 |
| UC-W-07 | Lihat Riwayat Pergerakan & Opname | — | FR-WH-01, FR-WH-03 | `stock:view` | 🟡 |
| UC-W-08 | Kelola Produk & Outlet dalam Batas Izin Gudang | — | FR-MD-02, FR-MD-03 | `product:create/update`, `outlet:create/update` | 🟡 |
| UC-W-09 | Muat Van H-1 (Van Loading) | UC-08 | FR-TRIP-02 | `stock:movement` | ⏳ |
| UC-W-10 | Opname Van Akhir Trip | — | FR-WH-03 | `stock:opname` | 🟡 |
| UC-W-11 | Kembalikan Sisa Stok Van ke Gudang | — | FR-TRIP-03 | `stock:movement` | 🟡 |
| UC-W-12 | Kirim Cargo ke Titik Rute | UC-09 | FR-CARGO-01 | `cargo:create` | ⏳ |
| UC-W-13 | Tanggapi Permintaan Top-up | — | FR-TOPUP-02 | `topup:fulfill` | ⏳ |

> Seluruh baris Warehouse berstatus 🟡, bukan ✅: endpoint-nya jalan, tetapi **ketujuh
> layar `/warehouse/*` masih `under-construction`**. Satu peran penuh yang bisa login lalu
> tidak menemukan apa pun.

### 4.4 UC-S — Sales Staff (23)

| ID | Nama | Ref | FR | Permission | Status |
|---|---|---|---|---|---|
| UC-S-01 | Lihat Katalog Produk & Harga Outlet | — | FR-OFFLINE-01 | `product:read` | ✅ |
| UC-S-02 | Tarik Data Sinkronisasi (Pull) | — | FR-OFFLINE-02 | (terautentikasi) | 🟡 |
| UC-S-03 | Bekerja Offline & Kirim Antrian Outbox | — | FR-OFFLINE-03, FR-OFFLINE-04 | (per endpoint) | 🟡 |
| UC-S-04 | Lihat Dashboard Sales | UC-02 | FR-DASH-03 | `dashboard:view_sales` | ⏳ |
| UC-S-05 | Daftarkan Outlet Baru dari Lapangan | — | FR-MD-04 | `outlet:create` | 🟡 |
| UC-S-06 | Check-in Outlet (+ hasil kunjungan) | UC-13 | FR-ACT-01a, FR-ACT-01d | `activity:create` | ⏳ |
| UC-S-07 | Unggah Foto Bukti Kunjungan | — | FR-ACT-02 | `activity:create` | ⏳ |
| UC-S-08 | Batalkan Kunjungan (catatan keliru) | UC-22 | FR-ACT-03 | `activity:cancel` | ⏳ |
| UC-S-09 | Balance Stock + Auto-Invoice | UC-15 | FR-BAL-* | `balance_stock:create` | ⏳ |
| UC-S-10 | Stock In Slip (Konsinyasi / Langsung) | UC-14 | FR-SALES-01…04 | `quotation:create` | ⏳ |
| UC-S-11 | Terima Pembayaran Multi-Invoice | UC-18 | FR-PAY-* | `receipt:create` | ⏳ |
| UC-S-12 | Tukar Barang (Swap) | — | FR-SWAP-01 | `quotation:create` | ⏳ |
| UC-S-13 | Ajukan Refund | UC-19 | FR-REFUND-01 | `refund:create` | ⏳ |
| UC-S-14 | Checkout Kunjungan + FOC | — | FR-CHK-*, FR-FOC-* | `activity:create` / `walk_in_sale:create` | ⏳ |
| UC-S-15 | Walk-in Sale | UC-17 | FR-SALES-06 | `walk_in_sale:create` | ⏳ |
| UC-S-16 | Catat Biaya Trip | UC-20 | FR-EXP-* | `expense:create` | ⏳ |
| UC-S-17 | Ajukan Permintaan Top-up | — | FR-TOPUP-01 | `topup:create` | ⏳ |
| UC-S-18 | Ambil Cargo di Loket | UC-16 | FR-CARGO-02 | `cargo:pickup` | ⏳ |
| UC-S-19 | Titip Barang | — | FR-CARGO-03 | `titip:create` | ⏳ |
| UC-S-20 | Ambil Barang Titipan | — | FR-CARGO-04 | `titip:pickup` | ⏳ |
| UC-S-21 | Cetak Struk Thermal | UC-21 | FR-PRINT-* | — (lokal, tanpa server) | ⏳ |
| UC-S-22 | Lihat Piutang & Invoice Outlet | — | FR-AR-01 | `invoice:read` | 🟡 |
| UC-S-23 | Lihat Sisa Muatan Van | — | FR-WH-02 | `stock:view` | ⏳ |

---

## 5. UC-G — Use Case Umum

Lima use case di bawah dipakai **ketiga** role dengan alur yang sama. Ditulis sekali di
sini alih-alih tiga kali dengan isi identik; perbedaan per role disebut di dalam
spesifikasinya (mis. alur token web vs mobile pada UC-G-01).

### UC-G-01: Login

| Atribut | Nilai |
|---|---|
| **ID** | UC-G-01 |
| **Nama** | Login |
| **Aktor Primer** | Owner, Warehouse Staff, Sales Staff |
| **Aktor Sekunder** | (Sistem) |
| **Tujuan** | Membuktikan identitas pengguna dan menerbitkan sesi yang sesuai platformnya. |
| **Trigger** | Pengguna membuka aplikasi dan belum punya sesi aktif. |
| **Pre-condition** | (1) Akun terdaftar dan `isActive = true`. (2) Pengguna memakai aplikasi yang sesuai rolenya. |
| **Post-condition** | (1) WEB: sesi opaque tersimpan di Redis, browser menerima cookie `asnack_sid` (HttpOnly) — JWT **tidak pernah** sampai ke browser. (2) MOBILE: access token (TTL 1 jam) + refresh token (TTL 30 hari) diterima di body. (3) `lastLoginAt` tercatat. |
| **Main Flow** | 1. Pengguna mengisi email + password.<br/>2. Klien mengirim `POST /auth/login` beserta `platform` (`WEB` dari web, `MOBILE` dari aplikasi sales).<br/>3. Server mencari user berdasarkan email, menyaring yang nonaktif & ter-soft-delete.<br/>4. Server mencocokkan password (BCrypt).<br/>5. Server memeriksa apakah role pengguna boleh memakai platform yang dikirim.<br/>6. Server mencatat `lastLoginAt` dan menerbitkan token.<br/>7. Bila `platform = WEB`: server menyimpan JWT di Redis, membalas cookie `asnack_sid`, dan **menghapus** field token dari body.<br/>8. Klien menyimpan sesi lalu mengarahkan ke dashboard sesuai izin. |
| **Alternative Flow A — `rememberMe = true` (WEB)** | Cookie dibuat persisten (`Max-Age` = TTL refresh, 30 hari) alih-alih session cookie yang hilang saat browser ditutup. |
| **Alternative Flow B — Login mobile saat offline** | Aplikasi sales memakai kredensial yang tersimpan dari sesi sebelumnya dan bekerja dari cache SQLite. Login pertama kali **wajib** online. |
| **Exception E1 — Email/password salah, akun nonaktif, atau akun terhapus** | **401 `AUTH_INVALID_CREDENTIALS`** untuk keempat sebab, dengan pesan yang sama persis. Perbedaan pesan akan membocorkan email mana yang terdaftar. |
| **Exception E2 — Role tidak boleh memakai platform itu** | **403 `AUTH_PLATFORM_NOT_ALLOWED`**. Diperiksa **sesudah** password lolos (langkah 5 setelah 4): kalau dibalik, beda pesan antara "password salah" dan "platform salah" menjadi orakel yang memetakan role tiap email. 403 dan bukan 401 karena mengulang login dari perangkat yang sama akan gagal lagi selamanya — klien tidak boleh menyuruh pengguna login ulang. |
| **Exception E3 — `platform` tidak dikirim** | **400 `VALIDATION_FAILED`** dengan `errors.fields.platform`. Field ini dulu di-default `MOBILE`; default itu dihapus agar owner yang lupa mengirimnya tidak ditolak dengan pesan yang menyalahkan platform. |
| **Permission** | — (endpoint publik) |
| **Endpoint** | `POST /auth/login` (§2.1) |
| **Status** | ✅ TERSEDIA |

### UC-G-02: Perpanjang Sesi (Refresh Token)

| Atribut | Nilai |
|---|---|
| **ID** | UC-G-02 |
| **Nama** | Perpanjang Sesi |
| **Aktor Primer** | Sales Staff (mobile) |
| **Tujuan** | Menjaga sesi sales tetap hidup sepanjang trip tanpa login ulang tiap hari. |
| **Trigger** | Access token kedaluwarsa (TTL 1 jam) saat aplikasi memanggil endpoint mana pun. |
| **Pre-condition** | Refresh token masih tersimpan dan belum di-revoke. |
| **Post-condition** | (1) Access token baru terbit. (2) Refresh token **dirotasi** — yang lama tidak berlaku lagi. |
| **Main Flow** | 1. Interceptor HTTP menangkap 401 dari permintaan mana pun.<br/>2. Aplikasi memanggil `POST /auth/refresh` dengan refresh token.<br/>3. Server memvalidasi hash token terhadap Redis, menerbitkan pasangan token baru, membuang yang lama.<br/>4. Permintaan yang tadi gagal diulang dengan token baru. |
| **Alternative Flow A — Beberapa permintaan gagal bersamaan** | Refresh dijalankan **single-flight**: hanya satu panggilan `/auth/refresh` yang berjalan, sisanya menunggu hasilnya. Tanpa ini rotasi token berlomba dan saling membatalkan. |
| **Exception E1 — Refresh token invalid / sudah dirotasi** | **401 `AUTH_REFRESH_INVALID`**. Aplikasi menghapus sesi lokal dan mengarahkan ke layar login. Data offline yang belum terkirim **tetap** di outbox. |
| **Permission** | — |
| **Endpoint** | `POST /auth/refresh` (§2.2) — MOBILE saja; sesi web diperpanjang transparan oleh `SessionResolveFilter` |
| **Status** | ✅ TERSEDIA |

### UC-G-03: Logout

| Atribut | Nilai |
|---|---|
| **ID** | UC-G-03 |
| **Nama** | Logout |
| **Aktor Primer** | Owner, Warehouse Staff, Sales Staff |
| **Tujuan** | Mengakhiri sesi di sisi server, bukan sekadar menghapus token di klien. |
| **Pre-condition** | Pengguna sedang login. |
| **Post-condition** | (1) WEB: sesi dihapus dari Redis, cookie `asnack_sid` dikosongkan. (2) MOBILE: refresh token di-revoke. (3) Token lama tidak bisa dipakai lagi meski disalin. |
| **Main Flow** | 1. Pengguna menekan Keluar.<br/>2. Klien memanggil `POST /auth/logout`.<br/>3. Server menghapus sesi/refresh token.<br/>4. Klien membersihkan state lokal dan mengarahkan ke layar login. |
| **Alternative Flow A — Logout mobile dengan outbox belum kosong** | Aplikasi memperingatkan bahwa masih ada transaksi yang belum terkirim. Data outbox **tidak dihapus** — ia menunggu login berikutnya. Menghapusnya berarti menghilangkan penjualan yang sudah terjadi. |
| **Exception E1 — Jaringan mati saat logout** | Sesi lokal tetap dibersihkan agar perangkat tidak tertinggal dalam keadaan login. Sesi server kedaluwarsa sendiri lewat TTL. |
| **Permission** | (terautentikasi) |
| **Endpoint** | `POST /auth/logout` (§2.4) |
| **Status** | ✅ TERSEDIA |

### UC-G-04: Ganti Password Sendiri

| Atribut | Nilai |
|---|---|
| **ID** | UC-G-04 |
| **Nama** | Ganti Password Sendiri |
| **Aktor Primer** | Owner, Warehouse Staff, Sales Staff |
| **Tujuan** | Mengganti password **milik sendiri**, dengan membuktikan tahu password lamanya. |
| **Pre-condition** | Pengguna sedang login dan tahu password lamanya. |
| **Post-condition** | (1) Password baru berlaku. (2) Sesi lain milik pengguna itu terputus. |
| **Main Flow** | 1. Pengguna membuka menu profil, memilih Ganti Password.<br/>2. Mengisi password lama + password baru (diketik dua kali).<br/>3. Klien memanggil `POST /auth/change-password`.<br/>4. Server memverifikasi password lama, menyimpan hash baru, memutus sesi lain. |
| **Exception E1 — Password lama salah** | **401 `AUTH_INVALID_CREDENTIALS`** — kode yang sama dengan login gagal, disengaja: keduanya berarti "yang Anda ketik tidak cocok". |
| **Exception E2 — Password baru tidak memenuhi syarat panjang** | **400 `VALIDATION_FAILED`** dengan pesan menempel di field-nya. |
| **Permission** | (terautentikasi, tanpa izin khusus) |
| **Endpoint** | `POST /auth/change-password` (§4.1) |
| **Status** | ✅ TERSEDIA di backend. Layar web memakainya lewat "Ganti password saya"; **aplikasi mobile belum punya layarnya**, jadi sales praktis belum bisa memakainya |

> **Dua hal berbeda yang mudah tertukar.** Mengganti password **orang lain** adalah
> wewenang Owner semata (`user:manage`, UC-O-13); ia tidak menuntut password lama karena
> owner memang tidak tahu password stafnya. Use case ini adalah yang **sebaliknya**:
> mengganti password sendiri, dan justru **wajib** menyertakan password lama — tanpa
> pemeriksaan itu, sesi yang dicuri bisa mengganti password lalu mengunci pemilik aslinya
> keluar, kebalikan dari gunanya fitur ini.
>
> Karena itu keduanya bukan izin yang sama dan tidak saling menggantikan. Menggerbang
> use case ini dengan `user:manage` akan berarti gudang & sales tidak bisa mengamankan
> akunnya sendiri saat mencurigai passwordnya bocor — mereka harus menunggu owner, dan
> owner pasti mengetahui password barunya.

### UC-G-05: Lihat Notifikasi In-App

| Atribut | Nilai |
|---|---|
| **ID** | UC-G-05 |
| **Nama** | Lihat Notifikasi In-App |
| **Aktor Primer** | Owner (penuh), Warehouse Staff & Sales Staff (subset) |
| **Tujuan** | Mendatangkan pekerjaan yang menunggu ke hadapan pengguna, alih-alih menuntutnya memeriksa tiap menu satu per satu. |
| **Trigger** | Pengguna membuka aplikasi, atau polling berkala. |
| **Pre-condition** | Pengguna login dan punya `notification:read`. |
| **Post-condition** | Notifikasi yang dibaca ditandai `isRead`. |
| **Main Flow** | 1. Klien memanggil `GET /notifications` (mendukung ETag / `If-None-Match` → 304 bila tak berubah).<br/>2. Lonceng menampilkan jumlah yang belum dibaca.<br/>3. Pengguna membuka daftar, menekan satu baris.<br/>4. Klien menandainya terbaca dan menuju layar yang bersangkutan. |
| **Alternative Flow A — Per role** | Owner menerima `OUTLET_PENDING`, `REFUND_PENDING`, `OVERDUE_RECEIVABLE`, `LOW_STOCK`. Gudang menerima `LOW_STOCK` & `TOPUP_PENDING`. Sales menerima `TRIP_SYNC_ERROR` miliknya sendiri. |
| **Exception E1 — Gagal memuat** | Lonceng disembunyikan, tidak menampilkan angka 0. Angka 0 yang keliru lebih buruk daripada tidak ada angka: ia menyatakan "tidak ada pekerjaan menunggu" padahal belum tentu. |
| **Permission** | `notification:read` (baca), `notification:manage` (tandai terbaca) |
| **Endpoint** | `GET /notifications`, `PATCH /notifications/{id}` — **BELUM ADA** |
| **Status** | ⏳ BELUM ADA — `snack-notification` baru sampai entity |

---

## 6. UC-O — Use Case Owner

Owner memegang seluruh 55 izin. Bab ini disusun mengikuti urutan kerjanya: data induk
lebih dulu (yang harus ada sebelum apa pun bisa berjalan), lalu persetujuan & operasional,
lalu bacaan analitik.

### 6.1 Data Induk

#### UC-O-01: Lihat Dashboard Owner

| Atribut | Nilai |
|---|---|
| **ID** | UC-O-01 |
| **Nama** | Lihat Dashboard Owner |
| **Aktor Primer** | Owner |
| **Tujuan** | Mengetahui performa bisnis hari ini/bulan ini dalam satu layar, tanpa menanyai staf satu per satu. |
| **Trigger** | Owner login, atau menekan menu Dashboard. |
| **Pre-condition** | Owner punya `dashboard:view_owner`. |
| **Post-condition** | Tidak ada perubahan data — murni baca. |
| **Main Flow** | 1. Owner memilih periode (hari ini / 7 hari / 30 hari / bulan ini).<br/>2. Server merakit satu respons berisi: total penjualan + perbandingan periode sebelumnya, piutang beredar, uang tunai di tangan, trip aktif, 5 produk teratas, tren penjualan 30 hari, produk stok menipis, pesanan terbaru.<br/>3. Layar menampilkan KPI, grafik tren, dan daftar ringkas. |
| **Alternative Flow A — Periode berganti** | Periode disimpan di URL (`?period=`), bukan state komponen — layar bisa ditautkan dan disegarkan tanpa kehilangan pilihan. |
| **Exception E1 — Sebagian sumber gagal dimuat** | Kartu yang gagal tetap dirender dengan "—"; kartu tidak dihilangkan. Kartu yang hilang terbaca sebagai "angkanya nol", padahal artinya "belum diketahui". |
| **Exception E2 — Seluruh respons gagal** | Layar memakai `shared/ui/load-error`; pesan dipetakan `messageForCode` dari katalog §16.2, bukan pesan mentah server. |
| **Permission** | `dashboard:view_owner` |
| **Endpoint** | `GET /dashboard/owner` (§14.1) |
| **Status** | ✅ TERSEDIA |

#### UC-O-02: Kelola Kategori Produk

| Atribut | Nilai |
|---|---|
| **ID** | UC-O-02 |
| **Nama** | Kelola Kategori Produk |
| **Aktor Primer** | Owner |
| **Aktor Sekunder** | Warehouse Staff (punya `product:create/update`, tanpa hapus) |
| **Tujuan** | Mengelompokkan produk sekaligus menetapkan `skuPrefix` yang menjadi dasar SKU otomatis. |
| **Pre-condition** | Owner punya `product:read` untuk melihat, `product:create/update/delete` untuk mengubah. |
| **Post-condition** | (1) Kategori tersimpan. (2) `skuPrefix`-nya dipakai produk baru (mis. `KRP` → `KRP-0019`). (3) Versi cache data induk dinaikkan. |
| **Main Flow** | 1. Owner membuka Kategori, mencari/menyaring lewat parameter URL.<br/>2. Menekan Tambah → panel geser berisi nama + `skuPrefix`.<br/>3. Menyimpan; daftar tersegarkan. |
| **Alternative Flow A — Ubah** | Panel yang sama terisi nilai lama. `skuPrefix` yang berubah **tidak** menomori ulang produk yang sudah ada — SKU adalah identitas, bukan turunan. |
| **Alternative Flow B — Hapus** | Soft delete, dan hanya lewat dialog konsekuensi yang menyebut berapa produk memakainya. |
| **Exception E1 — Nama kategori kembar** | **409 `DUPLICATE_RESOURCE`**. |
| **Exception E2 — Masih dipakai produk** | Server menolak; dialog menyebut jumlahnya, bukan sekadar "gagal". |
| **Permission** | `product:read` / `product:create` / `product:update` / `product:delete` |
| **Endpoint** | `GET\|POST /categories`, `GET\|PUT\|DELETE /categories/{id}` (§4.3) |
| **Status** | ✅ TERSEDIA |

#### UC-O-03: Kelola Produk

| Atribut | Nilai |
|---|---|
| **ID** | UC-O-03 |
| **Nama** | Kelola Produk |
| **Aktor Primer** | Owner |
| **Aktor Sekunder** | Warehouse Staff (tanpa hapus) |
| **Tujuan** | Memelihara katalog produk beserta harga dasar dan ambang stok menipisnya. |
| **Pre-condition** | Minimal satu kategori sudah ada (SKU diturunkan dari `skuPrefix`-nya). |
| **Post-condition** | (1) Produk tersimpan dengan SKU otomatis. (2) `basePrice` menjadi harga jatuh-balik bagi outlet yang tak punya baris di golongan harga. (3) `lowStockThreshold` menjadi dasar peringatan stok menipis. |
| **Main Flow** | 1. Owner membuka Produk — daftar padat dengan pencarian & penyaringan di URL.<br/>2. Menekan Tambah → panel geser: nama, kategori, `basePrice` (rupiah bulat), satuan, `lowStockThreshold`.<br/>3. Server membangkitkan SKU dari `skuPrefix` kategori + nomor urut.<br/>4. Menyimpan; baris baru muncul di daftar. |
| **Alternative Flow A — Buka detail** | `/owner/products/[id]` menampilkan produk beserta golongan harga mana saja yang mematoknya (`GET /price-codes/items?productId=`). |
| **Alternative Flow B — Hapus** | Soft delete; produk yang pernah dipakai transaksi tetap terbaca di riwayat karena invoice menyimpan salinan harganya sendiri. |
| **Exception E1 — SKU kembar** | **409 `DUPLICATE_RESOURCE`**. |
| **Exception E2 — `basePrice` bukan bilangan bulat** | **400 `VALIDATION_FAILED`**. Uang selalu integer rupiah — tidak ada sen di sistem ini. |
| **Permission** | `product:read` / `product:create` / `product:update` / `product:delete` |
| **Endpoint** | `GET\|POST /products`, `GET\|PUT\|DELETE /products/{id}` (§4.4) |
| **Status** | ✅ TERSEDIA |

#### UC-O-04: Aktifkan / Nonaktifkan Produk

| Atribut | Nilai |
|---|---|
| **ID** | UC-O-04 |
| **Nama** | Aktifkan / Nonaktifkan Produk |
| **Aktor Primer** | Owner |
| **Tujuan** | Menghentikan penjualan sebuah produk untuk sementara tanpa menghapusnya. |
| **Trigger** | Owner menggeser sakelar Aktif pada baris produk. |
| **Pre-condition** | Produk ada dan owner punya `product:update`. |
| **Post-condition** | (1) `isActive` berubah. (2) Produk nonaktif tidak lagi ikut `/sync/pull` sales, jadi tidak bisa dijual dari lapangan. (3) Stok yang tersisa **tetap** terhitung. |
| **Main Flow** | 1. Owner menggeser sakelar pada baris.<br/>2. Klien memanggil `PATCH /products/{id}/status`.<br/>3. Baris tersegarkan di tempat. |
| **Alternative Flow A — Kenapa endpoint tersendiri** | Bukan `PUT /products/{id}`: PUT menuntut seluruh badan produk, sehingga satu klik sakelar akan mengirim ulang nama, harga, dan ambang stok — lalu menimpanya dengan nilai yang kebetulan sedang ada di layar. |
| **Exception E1 — Produk tidak ditemukan** | **404 `RESOURCE_NOT_FOUND`**; sakelar dikembalikan ke posisi semula. |
| **Permission** | `product:update` |
| **Endpoint** | `PATCH /products/{id}/status` (§4.4) |
| **Status** | ✅ TERSEDIA |

#### UC-O-05: Kelola Outlet

| Atribut | Nilai |
|---|---|
| **ID** | UC-O-05 |
| **Nama** | Kelola Outlet |
| **Aktor Primer** | Owner |
| **Aktor Sekunder** | Warehouse Staff & Sales Staff (keduanya boleh `outlet:create`) |
| **Tujuan** | Memelihara daftar pelanggan toko beserta lokasi dan golongan harganya. |
| **Pre-condition** | Provinsi tersedia (referensi 38 provinsi BPS, hanya-baca). |
| **Post-condition** | (1) Outlet buatan **owner** lahir `ACTIVE`; buatan sales lahir `PENDING_APPROVAL` (UC-S-05). (2) `provinceId` menunjuk referensi, bukan teks bebas, sehingga penyaringan tepat. |
| **Main Flow** | 1. Owner membuka Outlet, menyaring menurut status/provinsi/pencarian (semuanya di URL).<br/>2. Menekan Tambah → panel geser: nama, kode, alamat, provinsi (kotak-cari dengan pencarian di server), koordinat, golongan harga.<br/>3. Menyimpan. |
| **Alternative Flow A — Ubah dari halaman detail** | Tombol "Ubah data" di `/owner/outlets/[id]` menuju panel di halaman daftar — satu formulir melayani dua tempat, jadi aturan validasinya tidak bercabang. |
| **Alternative Flow B — Hapus** | Soft delete lewat dialog konsekuensi. |
| **Exception E1 — Kode outlet kembar** | **409 `DUPLICATE_RESOURCE`**. Peta field ada di `errors.fields`, bukan `errors.code` — outlet punya field bernama `code`, dan dulu keduanya berbagi ruang sehingga pesan validasi menimpa kode error. |
| **Exception E2 — Status diisi dari formulir** | Tidak mungkin: status ditentukan server dan **sengaja tidak dipajang** sebagai isian. Memajang field yang akan diabaikan server adalah janji palsu. |
| **Permission** | `outlet:read` / `outlet:create` / `outlet:update` / `outlet:delete` |
| **Endpoint** | `GET\|POST /outlets`, `GET\|PUT\|DELETE /outlets/{id}` (§4.5) |
| **Status** | ✅ TERSEDIA |

#### UC-O-06: Approve Outlet Baru

| Atribut | Nilai |
|---|---|
| **ID** | UC-O-06 |
| **Nama** | Approve Outlet Baru |
| **Aktor Primer** | Owner |
| **Aktor Sekunder** | Sales Staff (yang mendaftarkan) |
| **Tujuan** | Memastikan outlet yang didaftarkan dari lapangan sah sebelum boleh bertransaksi. |
| **Trigger** | Ada outlet berstatus `PENDING_APPROVAL`; owner melihat spanduk di atas daftar Outlet. |
| **Pre-condition** | (1) Owner punya `outlet:approve`. (2) Outlet berstatus `PENDING_APPROVAL`. |
| **Post-condition** | (1) Status menjadi `ACTIVE`. (2) `approvedByUserId`, `approvedAt`, `approvalNotes` tercatat. (3) Versi cache data induk dinaikkan sehingga sales menerimanya pada `/sync/pull` berikutnya. |
| **Main Flow** | 1. Owner membuka Outlet; pekerjaan yang menunggu **didatangkan** lewat spanduk di atas daftar.<br/>2. Owner menekan Setujui pada baris yang bersangkutan.<br/>3. Dialog meminta catatan persetujuan (opsional).<br/>4. Klien memanggil `POST /outlets/{id}/approve`.<br/>5. Baris berubah `ACTIVE`; spanduk menyusut. |
| **Alternative Flow A — Lewat halaman antrean** | `GET /outlets/pending-approval` menyajikan antreannya tersendiri. Spanduk tetap ada karena antrean yang harus diingat sendiri adalah antrean yang terlupakan. |
| **Exception E1 — Outlet sudah tidak `PENDING_APPROVAL`** | **422 `OUTLET_NOT_PENDING`** (mis. dua tab terbuka bersamaan). Layar menyegarkan barisnya. |
| **Exception E2 — Tombol Setujui pada baris non-pending** | Tidak ditawarkan sama sekali. Aksi yang pasti ditolak server tidak dipajang. |
| **Permission** | `outlet:approve` |
| **Endpoint** | `POST /outlets/{id}/approve`, `GET /outlets/pending-approval` (§4.5) |
| **Status** | ✅ TERSEDIA |

#### UC-O-07: Reject Outlet Baru

| Atribut | Nilai |
|---|---|
| **ID** | UC-O-07 |
| **Nama** | Reject Outlet Baru |
| **Aktor Primer** | Owner |
| **Tujuan** | Menolak outlet yang datanya keliru atau tidak layak, dengan alasan yang tercatat. |
| **Pre-condition** | Outlet berstatus `PENDING_APPROVAL`. |
| **Post-condition** | (1) Status menjadi `INACTIVE`. (2) Alasan penolakan tercatat dan terbaca oleh sales yang mendaftarkan. |
| **Main Flow** | 1. Owner menekan Tolak pada baris pending.<br/>2. Dialog meminta alasan — **wajib**, karena penolakan tanpa sebab memaksa sales menebak apa yang harus diperbaiki.<br/>3. Klien memanggil `POST /outlets/{id}/reject`. |
| **Exception E1 — Alasan kosong** | **400 `VALIDATION_FAILED`**. |
| **Exception E2 — Outlet tidak pending** | **422 `OUTLET_NOT_PENDING`**. |
| **Permission** | `outlet:approve` (izin yang sama dengan Setujui — keduanya keputusan yang sama, hasilnya saja berbeda) |
| **Endpoint** | `POST /outlets/{id}/reject` (§4.5) — **BELUM ADA** |
| **Status** | ⏳ BELUM ADA — layar sengaja **menyembunyikan** tombol Tolak selama endpoint-nya belum ada, alih-alih menawarkan tombol yang pasti gagal |

#### UC-O-08: Kelola Golongan Harga (Price Code)

| Atribut | Nilai |
|---|---|
| **ID** | UC-O-08 |
| **Nama** | Kelola Golongan Harga |
| **Aktor Primer** | Owner |
| **Tujuan** | Menetapkan harga per **golongan pelanggan**, bukan per pasangan (outlet × produk), agar ongkos kirim ke outlet jauh tertutupi tanpa memelihara ribuan baris harga. |
| **Pre-condition** | Owner punya `price_code:*`. Gudang **tidak** — penetapan harga adalah wewenang owner. |
| **Post-condition** | (1) Golongan harga tersimpan. (2) Outlet menunjuk satu golongan; produk tanpa baris di sana memakai `product.basePrice`. |
| **Main Flow** | 1. Owner membuka Harga Outlet — daftar golongan beserta `itemCount` & `outletCount`.<br/>2. Menekan Tambah → nama & keterangan (mis. "A · Harga Grosir").<br/>3. Menyimpan. |
| **Alternative Flow A — Hapus** | Hanya aman bila `outletCount == 0`; angka itu dipajang di daftar supaya owner tahu sebelum mencoba. |
| **Exception E1 — Masih dipakai outlet** | Server menolak; dialog menyebut berapa outlet terdampak. |
| **Permission** | `price_code:read` / `create` / `update` / `delete` |
| **Endpoint** | `GET\|POST /price-codes`, `GET\|PUT\|DELETE /price-codes/{id}` (§4.6) |
| **Status** | ✅ TERSEDIA |

#### UC-O-09: Susun Isi Golongan Harga

| Atribut | Nilai |
|---|---|
| **ID** | UC-O-09 |
| **Nama** | Susun Isi Golongan Harga |
| **Aktor Primer** | Owner |
| **Tujuan** | Menetapkan harga tiap produk dalam satu golongan, sebagai satu kesatuan yang dikirim sekali. |
| **Trigger** | Owner membuka `/owner/pricing/[id]`. |
| **Pre-condition** | Golongan harga sudah ada. |
| **Post-condition** | Isi golongan **diganti seluruhnya** oleh yang dikirim — produk yang barisnya dihapus kembali memakai `basePrice`. |
| **Main Flow** | 1. Layar menampilkan **seluruh** produk, bukan hanya yang sudah punya harga.<br/>2. Isian kosong berarti "pakai harga dasar" — bukan "harga nol".<br/>3. Owner mengubah beberapa isian; perubahan tertahan sebagai **draf** di layar.<br/>4. Bar aksi lengket menyebut **berapa** perubahan yang tertahan.<br/>5. Owner menekan Simpan → `PUT /price-codes/{id}/items` mengirim seluruh isi sekali jalan. |
| **Alternative Flow A — Batalkan draf** | Draf dibuang, layar kembali ke keadaan server. Tidak ada yang terkirim sebagian. |
| **Exception E1 — Harga bukan bilangan bulat / negatif** | **400 `VALIDATION_FAILED`**, pesan menempel di baris produknya. |
| **Exception E2 — Sebagian tersimpan** | Tidak mungkin: endpoint mengganti seluruh isi dalam satu transaksi. Kalau gagal, tidak ada yang berubah. |
| **Permission** | `price_code:update` |
| **Endpoint** | `PUT /price-codes/{id}/items` (§4.6) — **ganti seluruh isi** |
| **Status** | ✅ TERSEDIA |

#### UC-O-10: Kelola Rute

| Atribut | Nilai |
|---|---|
| **ID** | UC-O-10 |
| **Nama** | Kelola Rute |
| **Aktor Primer** | Owner |
| **Tujuan** | Menetapkan jalur kunjungan yang akan ditempuh sales dalam satu trip. |
| **Post-condition** | Rute tersimpan; ia menjadi pilihan saat membuat trip (UC-O-16). |
| **Main Flow** | 1. Owner membuka Rute.<br/>2. Menekan Tambah → nama & keterangan.<br/>3. Menyimpan; susunan outletnya diatur di UC-O-11. |
| **Alternative Flow A — Hapus** | Ditolak bila rute masih punya trip berstatus `PLANNED`/`IN_PROGRESS`; jumlahnya dipajang sebagai `tripCount` di daftar, mencerminkan penjaga yang sama di backend. |
| **Exception E1 — Masih ada trip berjalan** | Server menolak; dialog menyebut jumlah tripnya. |
| **Permission** | `route:read` / `create` / `update` / `delete` |
| **Endpoint** | `GET\|POST /routes`, `GET\|PUT\|DELETE /routes/{id}` (§4.7) |
| **Status** | ✅ TERSEDIA |

#### UC-O-11: Susun Urutan Outlet dalam Rute

| Atribut | Nilai |
|---|---|
| **ID** | UC-O-11 |
| **Nama** | Susun Urutan Outlet dalam Rute |
| **Aktor Primer** | Owner |
| **Tujuan** | Menetapkan **urutan** kunjungan, bukan sekadar keanggotaan — urutan itulah yang menentukan jalur tempuh sales. |
| **Trigger** | Owner membuka `/owner/routes/[id]`. |
| **Post-condition** | Susunan tersimpan beserta `sequenceOrder` tiap outlet. |
| **Main Flow** | 1. Layar menampilkan susunan sekarang, berurutan.<br/>2. Owner menambah/membuang outlet dan menggeser urutannya.<br/>3. Menekan Simpan → `POST /routes/{id}/outlets` mengirim seluruh susunan. |
| **Alternative Flow A — Tanpa `route:update`** | Tombol geser-urutan tidak dirender; halaman detail tetap bisa dibaca dengan `route:read`. |
| **Exception E1 — Outlet kembar dalam satu rute** | **400 `VALIDATION_FAILED`**. |
| **Permission** | `route:read` (baca), `route:update` (ubah susunan) |
| **Endpoint** | `POST /routes/{id}/outlets` (§4.7) |
| **Status** | ✅ TERSEDIA |

#### UC-O-12: Kelola Pengguna

| Atribut | Nilai |
|---|---|
| **ID** | UC-O-12 |
| **Nama** | Kelola Pengguna |
| **Aktor Primer** | Owner |
| **Tujuan** | Membuat, mengubah, menonaktifkan, dan menghapus akun staf. |
| **Pre-condition** | Owner punya `user:manage`. |
| **Post-condition** | (1) Akun tersimpan dengan role-nya. (2) Role menentukan izin **dan** platform yang boleh dipakainya login (§2.2). |
| **Main Flow** | 1. Owner membuka Pengguna.<br/>2. Menekan Tambah → panel geser: nama, email, telepon, role, password awal (diketik dua kali).<br/>3. Menyimpan. |
| **Alternative Flow A — Baris milik diri sendiri** | Diberi penanda "Anda" dan aksinya **berbeda**, bukan sekadar hilang: Hapus tidak ditawarkan, sakelar Aktif dimatikan, Reset password diganti "Ganti password saya" (UC-G-04). Owner yang menonaktifkan dirinya sendiri akan mengunci diri keluar dari satu-satunya akun yang bisa memperbaikinya. |
| **Alternative Flow B — Nonaktifkan** | Akun tetap ada beserta riwayatnya; ia hanya tidak bisa login lagi. |
| **Exception E1 — Email sudah dipakai** | **409 `DUPLICATE_RESOURCE`** — termasuk bila pemiliknya sudah ter-soft-delete; pengecekan menembus filter soft delete. |
| **Exception E2 — Menghapus / menonaktifkan diri sendiri** | **400** dari server. Layar sudah mencegahnya lebih dulu, tapi penjaga server tetap ada karena gate antarmuka bukan keamanan. |
| **Permission** | `user:manage` |
| **Endpoint** | `GET\|POST /users`, `PUT\|DELETE /users/{id}` (§4.1) |
| **Status** | ✅ TERSEDIA — satu catatan: penjelasan sebab 409 email ditulis di formulir, padahal itu wewenang backend (TECH_DEBT T-10) |

#### UC-O-13: Reset Password Pengguna

| Atribut | Nilai |
|---|---|
| **ID** | UC-O-13 |
| **Nama** | Reset Password Pengguna |
| **Aktor Primer** | Owner |
| **Tujuan** | Memulihkan akses staf yang lupa passwordnya. |
| **Post-condition** | (1) Password baru berlaku. (2) Seluruh sesi staf itu terputus. |
| **Main Flow** | 1. Owner menekan Reset password pada baris staf.<br/>2. **Dialog tersendiri** — bukan menumpang panel Ubah.<br/>3. Password baru diketik **dua kali**.<br/>4. Klien memanggil `POST /users/{id}/reset-password`.<br/>5. Owner membacakan password baru itu kepada staf yang bersangkutan. |
| **Alternative Flow A — Kenapa dialog tersendiri** | Aksinya berkonsekuensi berbeda dari menyunting nama atau telepon: ia **memutus sesi** orang lain. Menggabungkannya ke formulir Ubah membuat satu tombol Simpan mengerjakan dua hal dengan akibat yang tidak setara. |
| **Alternative Flow B — Kenapa diketik dua kali** | Nilainya akan **dibacakan** ke orang lain. Salah ketik yang tak ketahuan mengunci staf itu keluar, dan tidak ada yang bisa mengoreksinya kecuali mengulang seluruh proses. |
| **Exception E1 — Dua isian tidak sama** | Divalidasi di layar sebelum dikirim. |
| **Exception E2 — Target adalah diri sendiri** | Tombolnya diganti "Ganti password saya" (UC-G-04) — alurnya menuntut password lama. |
| **Permission** | `user:manage` |
| **Endpoint** | `POST /users/{id}/reset-password` (§4.1) |
| **Status** | ✅ TERSEDIA |

#### UC-O-14: Atur Izin Role

| Atribut | Nilai |
|---|---|
| **ID** | UC-O-14 |
| **Nama** | Atur Izin Role |
| **Aktor Primer** | Owner |
| **Tujuan** | Mengubah kumpulan izin sebuah role tanpa menyentuh kode atau seed. |
| **Pre-condition** | Owner punya `user:manage`. |
| **Post-condition** | (1) Izin role tergantikan seluruhnya. (2) Cache izin **langsung** berlaku — pengguna yang sedang login ikut terdampak tanpa perlu login ulang. |
| **Main Flow** | 1. Owner membuka daftar role (`GET /roles`) dan katalog izin (`GET /permissions`).<br/>2. Mencentang/mengosongkan izin.<br/>3. Menekan Simpan → `PUT /roles/{id}/permissions` mengirim seluruh kumpulan. |
| **Alternative Flow A — Ganti-seluruhnya, bukan tambah/kurang** | Endpoint mengganti seluruh kumpulan agar tidak ada keadaan setengah jadi bila satu permintaan gagal di tengah. |
| **Exception E1 — Izin di luar katalog** | **400 `VALIDATION_FAILED`**. |
| **Exception E2 — Owner mencabut `user:manage` dari role OWNER** | Akan mengunci semua orang keluar dari layar ini. Belum dijaga server; layar wajib memperingatkan. |
| **Permission** | `user:manage` |
| **Endpoint** | `GET /roles`, `GET /permissions`, `PUT /roles/{id}/permissions` (§4.2) |
| **Status** | ✅ TERSEDIA (mode mock **sengaja** tidak mendukung `PUT` — lihat `mock-store.ts`) |

#### UC-O-15: Lihat Detail & Riwayat Outlet

| Atribut | Nilai |
|---|---|
| **ID** | UC-O-15 |
| **Nama** | Lihat Detail & Riwayat Outlet |
| **Aktor Primer** | Owner |
| **Tujuan** | Melihat satu outlet secara utuh: identitasnya, penjualannya, piutangnya, dan riwayat kunjungannya. |
| **Trigger** | Owner menekan sebuah baris di daftar Outlet. |
| **Pre-condition** | Owner punya `outlet:read`; kartu penjualan/piutang menuntut `invoice:read`, kartu kunjungan menuntut `activity:read`. |
| **Post-condition** | Murni baca. |
| **Main Flow** | 1. Halaman `/owner/outlets/[id]` merakit **enam sumber** dalam Suspense terpisah, sehingga kartu yang lambat tidak menahan yang lain.<br/>2. Ditampilkan: identitas outlet, ringkasan penjualan N hari, piutang beredar, daftar invoice, riwayat kunjungan berfoto, golongan harga yang berlaku. |
| **Alternative Flow A — Kartu gagal dimuat** | Tetap dirender dengan "—". Kartu permanen kosong terbaca sebagai rusak. |
| **Alternative Flow B — Kartu yang tak boleh dilihat** | **Dihilangkan sama sekali**, bukan dikosongkan. Kartu kosong yang bertahan mengiklankan keberadaan angka yang bukan hak pengguna itu. |
| **Exception E1 — Outlet tidak ditemukan** | **404 `RESOURCE_NOT_FOUND`** → halaman 404. |
| **Permission** | `outlet:read` (halaman), `invoice:read` & `activity:read` (kartu masing-masing, dijaga di dalam) |
| **Endpoint** | `GET /outlets/{id}`, `GET /invoices?outletId=`, `GET /invoices/summary`, `GET /receivables?outletId=`, `GET /activities?outletId=` |
| **Status** | ✅ TERSEDIA |

### 6.2 Operasional

#### UC-O-16: Buat Trip

| Atribut | Nilai |
|---|---|
| **ID** | UC-O-16 |
| **Nama** | Buat Trip |
| **Aktor Primer** | **Owner** |
| **Aktor Sekunder** | Sales Staff (yang akan menjalankan), Warehouse Staff (yang akan memuat van) |
| **Tujuan** | Menjadwalkan perjalanan sales: rute mana, siapa yang berangkat, van mana yang dipakai. |
| **Trigger** | Owner merencanakan jadwal, biasanya H-1. |
| **Pre-condition** | (1) Owner punya `trip:create`. (2) Rute sudah punya susunan outlet (UC-O-11). (3) Ada lokasi stok bertipe `VAN`. |
| **Post-condition** | (1) Trip tercatat berstatus `PLANNED`. (2) Ia menjadi sasaran van loading gudang (UC-W-09). |
| **Main Flow** | 1. Owner membuka Trip → Tambah.<br/>2. Memilih rute, sales, lokasi van, rencana tanggal berangkat & pulang.<br/>3. `POST /trips` → trip `PLANNED`. |
| **Alternative Flow A — Trip berjalan** | Status menjadi `IN_PROGRESS` **bukan** oleh owner, melainkan sebagai akibat van loading gudang. Trip yang "berjalan" tanpa muatan tidak berarti apa-apa. |
| **Exception E1 — Sales sudah punya trip `IN_PROGRESS`** | Ditolak: satu sales satu trip aktif. Van dimuat dari nol tiap trip, jadi dua trip aktif membuat isi van tak bisa ditelusuri ke salah satunya. |
| **Exception E2 — Rute tanpa outlet** | **400 `VALIDATION_FAILED`**. |
| **Permission** | `trip:create` — **OWNER saja** (lihat §10 temuan 1) |
| **Endpoint** | `POST /trips`, `GET /trips`, `GET /trips/{id}` (§6.1) |
| **Status** | ⏳ BELUM ADA — `snack-trip` baru punya entity + `TripQueryServiceImpl` |

#### UC-O-17: Tutup Trip & Rekonsiliasi Setoran

| Atribut | Nilai |
|---|---|
| **ID** | UC-O-17 |
| **Nama** | Tutup Trip & Rekonsiliasi Setoran |
| **Aktor Primer** | **Owner** |
| **Aktor Sekunder** | Warehouse Staff (opname van lebih dulu), Sales Staff (menyetorkan uang) |
| **Tujuan** | Mencocokkan uang yang disetor sales dengan yang seharusnya, lalu menutup trip. |
| **Trigger** | Sales kembali; van sudah dikosongkan dan uang sudah disetorkan. |
| **Pre-condition** | (1) Owner punya `trip:close`. (2) **Opname van sudah dilakukan gudang** (UC-W-10). (3) Saldo van sudah nol (UC-W-11). |
| **Post-condition** | (1) `TripClosure` tercatat dengan `doc_no` `TR-MMyy-NNNNNN`. (2) Trip berstatus `CLOSED`. (3) Selisih setoran terdokumentasi. |
| **Main Flow** | 1. Owner membuka trip yang hendak ditutup.<br/>2. Sistem menghitung setoran seharusnya = Σ penjualan tunai − Σ biaya trip − Σ refund tunai.<br/>3. Owner memasukkan `cashDeposited` — uang fisik yang benar-benar diterima.<br/>4. Sistem menampilkan selisihnya.<br/>5. `POST /trips/{id}/close` → `TripClosure` + status `CLOSED`. |
| **Alternative Flow A — Titip barang masih terbuka** | Titip yang belum diambil **bertahan melewati** penutupan trip; ia bukan penghalang. Titip memang lintas-trip (UC-S-19). |
| **Alternative Flow B — Piutang masih ada** | Bukan penghalang: piutang melekat pada outlet, bukan pada trip. |
| **Exception E1 — Saldo van belum nol** | Ditolak. Trip yang ditutup dengan van berisi membuat stok itu tak terhitung di mana pun. |
| **Exception E2 — Trip sudah `CLOSED`** | **422 `TRIP_NOT_ACTIVE`**. |
| **Permission** | `trip:close` — **OWNER saja** |
| **Endpoint** | `POST /trips/{id}/close` (§6.1) |
| **Status** | ⏳ BELUM ADA |

#### UC-O-18: Monitor Trip Aktif Real-Time

| Atribut | Nilai |
|---|---|
| **ID** | UC-O-18 |
| **Nama** | Monitor Trip Aktif Real-Time |
| **Aktor Primer** | Owner |
| **Tujuan** | Mengetahui sejauh mana sales berjalan hari ini tanpa harus meneleponnya. |
| **Pre-condition** | Ada trip berstatus `IN_PROGRESS`. |
| **Post-condition** | Murni baca. |
| **Main Flow** | 1. Owner membuka Trip → memilih trip berjalan.<br/>2. Layar menampilkan posisi GPS kunjungan terakhir di peta, outlet mana yang sudah & belum dikunjungi, dokumen yang baru terbit, dan penjualan berjalan.<br/>3. Data disegarkan berkala. |
| **Alternative Flow A — Sales sedang offline** | Yang dipajang adalah waktu sinkronisasi terakhir, bukan posisi terkini yang menyesatkan. Data lapangan **selalu** berumur; layar harus mengatakan berapa umurnya. |
| **Exception E1 — Tidak ada trip aktif** | Keadaan kosong yang menjelaskan, bukan peta kosong. |
| **Permission** | `trip:create` |
| **Endpoint** | `GET /trips/{id}/live-monitor` — **BELUM ADA** |
| **Status** | ⏳ BELUM ADA |

#### UC-O-19: Approve / Reject Refund

| Atribut | Nilai |
|---|---|
| **ID** | UC-O-19 |
| **Nama** | Approve / Reject Refund |
| **Aktor Primer** | Owner |
| **Aktor Sekunder** | Sales Staff (pengaju) |
| **Tujuan** | Mengendalikan pengembalian uang: sales mengajukan, owner memutuskan. |
| **Trigger** | Ada refund berstatus `PENDING_APPROVAL`; notifikasi `REFUND_PENDING`. |
| **Pre-condition** | Owner punya `refund:approve`. Sales **tidak** punya izin ini — pengaju dan pemutus dipisah. |
| **Post-condition** | (1) Status menjadi `APPROVED`/`REJECTED`. (2) Refund `CREDIT` yang disetujui menambah `CustomerCreditBalance` outlet. |
| **Main Flow** | 1. Owner membuka Refund, melihat antrean pending beserta foto buktinya.<br/>2. Menekan Setujui atau Tolak (dengan alasan).<br/>3. `POST /refunds/{id}/approve` atau `/reject`. |
| **Alternative Flow A — Refund `CASH`** | Uang **sudah** berkurang saat sales mengajukan di lapangan; persetujuan owner bersifat pencatatan. |
| **Alternative Flow B — Refund `CREDIT`** | Baru berlaku **saat disetujui**, lalu menjadi saldo kredit yang mengurangi piutang bersih outlet. |
| **Exception E1 — Refund sudah diproses** | **422 `REFUND_NOT_PENDING`**. |
| **Permission** | `refund:approve` |
| **Endpoint** | `POST /refunds/{id}/approve`, `POST /refunds/{id}/reject` (§11) |
| **Status** | ⏳ BELUM ADA |

#### UC-O-20: Pantau Piutang & Umur Utang

| Atribut | Nilai |
|---|---|
| **ID** | UC-O-20 |
| **Nama** | Pantau Piutang & Umur Utang |
| **Aktor Primer** | Owner |
| **Tujuan** | Mengetahui siapa berutang berapa dan sejak kapan, agar penagihan bisa diarahkan. |
| **Pre-condition** | Owner punya `invoice:read`. |
| **Post-condition** | Murni baca. |
| **Main Flow** | 1. Owner membuka Piutang.<br/>2. Server menghitung per outlet: jumlah invoice beredar, nilai beredar, saldo kredit, **piutang bersih** = beredar − kredit, jatuh tempo terlama, dan statusnya.<br/>3. Daftar diurutkan menurut yang paling mendesak. |
| **Alternative Flow A — Ambang `OVERDUE`** | 30 hari sejak jatuh tempo. Aturannya ada di `ReceivableRepository` (server), bukan di layar — angka agregat selalu dari backend. |
| **Exception E1 — Outlet tanpa piutang** | Tidak ditampilkan sebagai baris bernilai nol; daftar ini adalah daftar pekerjaan. |
| **Permission** | `invoice:read` |
| **Endpoint** | `GET /receivables` (§13.1) ✅; `GET /receivables/{outletId}/invoices` (§13.2) **BELUM ADA** |
| **Status** | 🟡 SEBAGIAN — endpoint ringkasannya jalan, layar `/owner/receivables` masih `under-construction` |

### 6.3 Laporan & Sistem

#### UC-O-21: Lihat Forecast & Saran Reorder

| Atribut | Nilai |
|---|---|
| **ID** | UC-O-21 |
| **Nama** | Lihat Forecast & Saran Reorder |
| **Aktor Primer** | Owner |
| **Tujuan** | Memutuskan berapa banyak harus diproduksi, berdasarkan penjualan nyata alih-alih perasaan. |
| **Pre-condition** | Owner punya `forecast:view`; ada riwayat penjualan yang cukup. |
| **Post-condition** | Murni baca. |
| **Main Flow** | 1. Owner membuka Forecast.<br/>2. Server menghitung rata-rata bergerak 30 hari per produk, hari-tersisa (`daysOfCover`), dan tingkat urgensi reorder (`LOW`/`MEDIUM`/`HIGH`).<br/>3. Daftar diurutkan menurut urgensi. |
| **Alternative Flow A — Produk baru tanpa riwayat** | Ditandai "data belum cukup", bukan diberi ramalan nol yang terbaca sebagai "tidak perlu diproduksi". |
| **Exception E1 — Gagal dimuat** | `shared/ui/load-error` dengan pesan dari katalog §16.2. |
| **Permission** | `forecast:view` |
| **Endpoint** | `GET /forecast/products` (§14.4) |
| **Status** | 🟡 SEBAGIAN — backend jalan; layar `/owner/forecast` masih `under-construction` (briefnya di `FORECAST_SCREEN_PROMPT.md`) |

#### UC-O-22: Lihat Laporan FOC

| Atribut | Nilai |
|---|---|
| **ID** | UC-O-22 |
| **Nama** | Lihat Laporan FOC |
| **Aktor Primer** | Owner |
| **Tujuan** | Mengendalikan barang yang diberikan cuma-cuma (sampel, promo, bonus, kompensasi keluhan) agar tidak berlebihan. |
| **Pre-condition** | Owner punya `dashboard:view_owner`. |
| **Main Flow** | 1. Owner membuka laporan FOC.<br/>2. Menyaring per trip / per sales / per outlet / per alasan.<br/>3. Tiap baris menampilkan barang, nilainya, alasan, dan **foto bukti** yang wajib diunggah sales. |
| **Exception E1 — FOC tanpa foto** | Tidak mungkin ada: server menolaknya di sisi pembuatan (**400 `FOC_PHOTO_REQUIRED`**). |
| **Permission** | `dashboard:view_owner` |
| **Endpoint** | `GET /foc-transactions`, `GET /foc-transactions/{id}` (§10.A.2) — **BELUM ADA** |
| **Status** | ⏳ BELUM ADA |

#### UC-O-23: Lihat Performance per Sales

| Atribut | Nilai |
|---|---|
| **ID** | UC-O-23 |
| **Nama** | Lihat Performance per Sales |
| **Aktor Primer** | Owner |
| **Tujuan** | Menilai sales secara berkala dengan beberapa KPI sekaligus, sebagai dasar insentif. |
| **Main Flow** | 1. Owner memilih periode.<br/>2. Server merakit per sales: nilai penjualan, jumlah kunjungan, tingkat penagihan, biaya trip, FOC yang diberikan.<br/>3. Ditampilkan sebagai peringkat. |
| **Alternative Flow A — Sales yang baru bergabung** | Ditandai, tidak diperingkat bersama yang sudah setahun — perbandingan periode yang tak setara adalah perbandingan yang menyesatkan. |
| **Permission** | `performance:view` |
| **Endpoint** | `GET /performance/sales` — **BELUM ADA** |
| **Status** | ⏳ BELUM ADA |

#### UC-O-24: Lihat Audit Log

| Atribut | Nilai |
|---|---|
| **ID** | UC-O-24 |
| **Nama** | Lihat Audit Log |
| **Aktor Primer** | Owner |
| **Tujuan** | Menelusuri siapa mengubah apa dan kapan, untuk akuntabilitas dan penyelesaian sengketa. |
| **Pre-condition** | Owner punya `audit_log:view`. |
| **Main Flow** | 1. Owner membuka Audit Log.<br/>2. Menyaring per entitas, pengguna, dan rentang tanggal.<br/>3. Tiap baris menampilkan nilai **sebelum** dan **sesudah**. |
| **Alternative Flow A — Cakupan** | Hanya data sensitif yang dicatat: outlet, harga, refund, pengguna. Mencatat segalanya membuat log ini tak terbaca dan berat. |
| **Exception E1 — Log sudah dipangkas** | Ada pekerjaan pembersihan berkala (V016). Rentang yang sudah lewat retensi dinyatakan eksplisit, bukan tampil kosong seolah tak pernah ada perubahan. |
| **Permission** | `audit_log:view` |
| **Endpoint** | `GET /audit-logs` — **BELUM ADA** (tabel `reporting.audit_logs` sudah ada) |
| **Status** | ⏳ BELUM ADA |

#### UC-O-25: Kelola Pengaturan Sistem

| Atribut | Nilai |
|---|---|
| **ID** | UC-O-25 |
| **Nama** | Kelola Pengaturan Sistem |
| **Aktor Primer** | Owner |
| **Tujuan** | Mengubah kebijakan global (identitas UMKM, ambang bawaan, format cetak) tanpa menyentuh kode. |
| **Post-condition** | (1) Nilai tersimpan. (2) Cache pengaturan dibatalkan agar langsung berlaku. |
| **Main Flow** | 1. Owner membuka Pengaturan.<br/>2. Mengubah nilai (12 pengaturan ter-seed di V015).<br/>3. `PUT /system-settings/{key}`. |
| **Exception E1 — Nilai di luar rentang yang sah** | **400 `VALIDATION_FAILED`** dengan penjelasan rentangnya. |
| **Permission** | `settings:read` (baca), `settings:manage` (ubah) |
| **Endpoint** | `GET\|PUT /system-settings` — **BELUM ADA** |
| **Status** | ⏳ BELUM ADA |

#### UC-O-26: Export Laporan

| Atribut | Nilai |
|---|---|
| **ID** | UC-O-26 |
| **Nama** | Export Laporan |
| **Aktor Primer** | Owner |
| **Tujuan** | Menyerahkan laporan ke akuntan atau pemeriksa pajak dalam bentuk yang bisa mereka olah. |
| **Main Flow** | 1. Owner memilih jenis laporan (penjualan, piutang, stok, biaya, FOC) dan periodenya.<br/>2. Memilih format PDF atau Excel.<br/>3. Server merakit berkasnya; owner mengunduh. |
| **Alternative Flow A — Periode panjang** | Perakitan dijalankan sebagai pekerjaan latar; owner diberi tahu saat berkasnya siap, alih-alih menunggu permintaan HTTP yang akan kehabisan waktu. |
| **Exception E1 — Tidak ada data pada periode itu** | Berkas tetap dibuat, berisi keterangan bahwa periodenya kosong. Berkas kosong tanpa keterangan tak bisa dibedakan dari kegagalan. |
| **Permission** | `report:export` |
| **Endpoint** | `GET /reports/{jenis}/export` — **BELUM ADA** |
| **Status** | ⏳ BELUM ADA |

#### UC-O-27: Bulk Import Master Data

| Atribut | Nilai |
|---|---|
| **ID** | UC-O-27 |
| **Nama** | Bulk Import Master Data |
| **Aktor Primer** | Owner |
| **Tujuan** | Memasukkan ratusan outlet atau produk sekaligus lewat CSV, alih-alih mengetik satu per satu. |
| **Post-condition** | (1) Baris yang sah tersimpan. (2) Hasilnya tercatat di `bulk_imports` beserta daftar baris yang gagal. |
| **Main Flow** | 1. Owner mengunduh templat CSV.<br/>2. Mengunggah berkas terisi.<br/>3. Server memvalidasi **seluruh** berkas lebih dulu dan menampilkan pratinjau: berapa akan masuk, berapa ditolak, dan kenapa.<br/>4. Owner mengonfirmasi; baris yang sah disimpan. |
| **Alternative Flow A — Sebagian gagal** | Baris yang sah tetap masuk; yang gagal diunduh kembali sebagai CSV berisi kolom alasan, sehingga owner memperbaiki dan mengunggah ulang hanya bagian itu. |
| **Exception E1 — Berkas sangat besar** | Diurai secara mengalir (streaming), tidak dimuat seluruhnya ke memori. |
| **Exception E2 — Kolom templat tidak cocok** | Ditolak sebelum satu baris pun diproses, dengan menyebut kolom mana yang kurang. |
| **Permission** | `import:manage` |
| **Endpoint** | `POST /bulk-imports`, `GET /bulk-imports/{id}` — **BELUM ADA** |
| **Status** | ⏳ BELUM ADA |

#### UC-O-28: Batalkan Pembayaran (Void Receipt)

| Atribut | Nilai |
|---|---|
| **ID** | UC-O-28 |
| **Nama** | Batalkan Pembayaran |
| **Aktor Primer** | Owner |
| **Aktor Sekunder** | Sales Staff (yang melaporkan kekeliruannya) |
| **Tujuan** | Membatalkan penerimaan uang yang **salah dicatat**, dan mengembalikan invoice-invoice yang terlanjur dilunasinya ke keadaan semula. |
| **Trigger** | Sales melaporkan salah ketik nominal, atau pembayaran yang ternyata tidak pernah terjadi. |
| **Pre-condition** | (1) Owner punya `receipt:void`. (2) Receipt berstatus `ACTIVE`. |
| **Post-condition** | (1) `receipts.status = VOID` beserta `voidedAt`, `voidedByUserId`, `voidReason`. (2) **SELURUH** alokasinya dibalik: tiap `invoices.paidAmount` dikurangi `allocatedAmount`. (3) Status tiap invoice dihitung ulang dari nilai barunya — `0` → `UNPAID`, `0 < paid < total` → `PARTIAL`, `= total` → `PAID`. (4) Baris receipt & alokasinya **tidak dihapus**. |
| **Main Flow** | 1. Owner membuka receipt yang bersangkutan.<br/>2. Menekan Batalkan Pembayaran.<br/>3. Mengisi alasan — **wajib**.<br/>4. `POST /receipts/{id}/void`.<br/>5. Server membalik seluruh alokasi dan menghitung ulang status tiap invoice dalam satu transaksi.<br/>6. Sales mencatat receipt baru yang benar. |
| **Alternative Flow A — Kenapa seluruhnya, bukan sepotong** | Satu receipt bisa melunasi invoice dari beberapa kunjungan dan beberapa trip — itulah gunanya alokasi FIFO. Membalik seluruhnya membuat `totalAmount` terurai penuh sehingga tidak ada uang mengambang; membalik sepotong menyisakan selisih antara uang yang fisiknya diterima dan yang tercatat teralokasi. Justru karena itu **pembatalan pembayaran multi-invoice rapi lewat jalur ini**. |
| **Alternative Flow B — Membuka jalan Cancel Activity** | Sesudah receipt di-void, pagar `RECEIPT_SPANS_OTHER_INVOICES` di UC-S-08 tidak lagi menyala, sehingga kunjungan yang bersangkutan bisa dibatalkan bila memang perlu. |
| **Alternative Flow C — Receipt tanpa kunjungan** | Pelunasan piutang lama dan walk-in yang sudah lewat tetap bisa di-void. Sebagian receipt memang tidak pernah punya activity, dan hanya jalur ini yang menjangkaunya. |
| **Exception E1 — Sudah pernah di-void** | **422 `RECEIPT_ALREADY_VOID`**. |
| **Exception E2 — Alasan kosong** | **400 `VALIDATION_FAILED`**. Pembatalan uang masuk tanpa sebab tidak bisa dipertanggungjawabkan; ditegakkan sampai ke CHECK di DDL, bukan hanya di service. |
| **Permission** | `receipt:void` — **OWNER saja**, sengaja terpisah dari `receipt:create` milik sales |
| **Endpoint** | `POST /receipts/{id}/void` (§8.8) — **BELUM ADA** |
| **Status** | ⏳ BELUM ADA |

> **Kenapa use case ini ada.** Sebelumnya tabel `receipts` tidak punya status sama sekali:
> sekali tertulis ia permanen, sehingga receipt yang salah input **tidak punya jalan koreksi
> mana pun**. Memakai refund sebagai gantinya keliru — ia mengarang kejadian "pelanggan bayar
> lalu kami kembalikan" yang tak pernah terjadi, sekaligus mencemari laporan refund.
>
> **Kenapa Owner.** Mengikuti pemisahan yang sudah berlaku untuk refund: sales mengajukan,
> owner memutuskan. Yang menentukan bukan sekadar simetri — void receipt **tidak menggerakkan
> stok**, jadi penyalahgunaannya tak tertangkap opname van, dan rekonsiliasi setoran pun buta
> terhadapnya sebab setoran-seharusnya ikut turun sebesar receipt yang di-void. Bandingkan
> dengan pembatalan walk-in (UC-S-08), yang mengembalikan barang ke van sehingga selisihnya
> **tertangkap** opname — itulah sebabnya yang satu boleh dilakukan sales sendiri dan yang
> lain tidak.

---

## 7. UC-W — Use Case Warehouse Staff

Gudang memegang 16 izin. Perannya adalah **satu-satunya sumber masuknya barang** ke
sistem (produksi) dan satu-satunya yang boleh memindahkan stok antar lokasi secara manual.

> **Seluruh use case di bab ini berstatus 🟡, bukan ✅.** Endpoint-nya berjalan dan sudah
> ber-test, tetapi ketujuh layar `/warehouse/*` masih `shared/ui/under-construction`.
> Satu peran penuh yang bisa login lalu tidak menemukan apa pun.

### 7.1 Stok Gudang

#### UC-W-01: Lihat Dashboard Gudang

| Atribut | Nilai |
|---|---|
| **ID** | UC-W-01 |
| **Nama** | Lihat Dashboard Gudang |
| **Aktor Primer** | Warehouse Staff |
| **Tujuan** | Mengetahui keadaan gudang hari ini dalam satu layar. |
| **Pre-condition** | Punya `dashboard:view_warehouse`. |
| **Post-condition** | Murni baca. |
| **Main Flow** | 1. Staf membuka dashboard.<br/>2. Server merakit: jumlah produk, nilai stok, mutasi masuk/keluar/penyesuaian hari ini, jumlah produk stok menipis, dan pergerakan terakhir.<br/>3. Layar menampilkan KPI + daftar ringkas. |
| **Alternative Flow A — Sengaja tanpa angka uang penjualan** | Gudang tidak memegang `invoice:read`; dashboard-nya berbicara dalam satuan barang, bukan rupiah penjualan. |
| **Exception E1 — Sebagian sumber gagal** | Kartu tetap dirender dengan "—". |
| **Permission** | `dashboard:view_warehouse` |
| **Endpoint** | `GET /dashboard/warehouse` (§14.2) |
| **Status** | 🟡 SEBAGIAN — backend jalan, layar belum |

#### UC-W-02: Catat Batch Produksi

| Atribut | Nilai |
|---|---|
| **ID** | UC-W-02 |
| **Nama** | Catat Batch Produksi |
| **Aktor Primer** | Warehouse Staff |
| **Tujuan** | Mencatat barang jadi yang masuk gudang — **satu-satunya** pintu masuk stok baru ke sistem. |
| **Trigger** | Produksi selesai; barang jadi tiba di gudang. |
| **Pre-condition** | (1) Punya `stock:movement`. (2) Produk sudah terdaftar. |
| **Post-condition** | (1) `ProductionBatch` tercatat dengan `doc_no` `PB-MMyy-NNNNNN`. (2) Stock movement `IN` ke lokasi gudang, `refType = PRODUCTION`. (3) `StockBalance` bertambah per (produk, lokasi, kondisi). |
| **Main Flow** | 1. Staf membuka Batch Produksi → Tambah.<br/>2. Memilih produk dan jumlah per kondisi (`GOOD`/`OBBF`/`SPOILED`).<br/>3. `POST /production-batches`.<br/>4. Server membangkitkan `doc_no`, menulis movement, memutakhirkan saldo — dalam satu transaksi. |
| **Alternative Flow A — Barang dengan kondisi `OBBF`** | Tetap dicatat dan **tetap terhitung sebagai layak jual** (layak jual = `GOOD` + `OBBF`). Memisahkannya penting untuk penentuan harga dan penelusuran, bukan untuk mengeluarkannya dari stok. |
| **Exception E1 — Jumlah nol atau negatif** | **400 `VALIDATION_FAILED`**. |
| **Exception E2 — Gagal membangkitkan `doc_no`** | **500 `DOC_NO_GENERATION_FAILED`**; seluruh transaksi dibatalkan sehingga tidak ada batch tanpa nomor. |
| **Permission** | `stock:movement` (tulis), `stock:view` (baca riwayat) |
| **Endpoint** | `POST /production-batches`, `GET /production-batches` (§5.1) |
| **Status** | 🟡 SEBAGIAN |

#### UC-W-03: Catat Pergerakan Stok Manual

| Atribut | Nilai |
|---|---|
| **ID** | UC-W-03 |
| **Nama** | Catat Pergerakan Stok Manual |
| **Aktor Primer** | Warehouse Staff |
| **Tujuan** | Mencatat perpindahan atau penyesuaian yang tidak punya dokumen sumber sendiri. |
| **Pre-condition** | Punya `stock:movement`. |
| **Post-condition** | (1) Movement tercatat dengan `refType = MANUAL` dan `docNo` **null** — ia memang tidak punya dokumen induk. (2) Saldo termutakhirkan. |
| **Main Flow** | 1. Staf memilih jenis: `IN` / `OUT` / `ADJUSTMENT` / `TRANSFER`.<br/>2. Memilih produk, kondisi, jumlah, lokasi asal/tujuan, dan keterangan.<br/>3. `POST /stock/movements`. |
| **Alternative Flow A — `TRANSFER`** | Menuntut lokasi asal **dan** tujuan; menghasilkan pasangan keluar-masuk sehingga jumlah total tetap. |
| **Exception E1 — Stok asal tidak cukup** | **422 `STOCK_INSUFFICIENT`**. |
| **Exception E2 — Izin ini tidak diberikan ke sales** | Disengaja. Sales memindahkan stok hanya lewat dokumen yang punya jejak (quotation, titip, cargo) — bukan lewat pintu bebas yang bisa dipakai mengarang mutasi. |
| **Permission** | `stock:movement` |
| **Endpoint** | `POST /stock/movements`, `GET /stock/movements` (§5.2) |
| **Status** | 🟡 SEBAGIAN |

#### UC-W-04: Lihat Saldo Stok per Lokasi & Kondisi

| Atribut | Nilai |
|---|---|
| **ID** | UC-W-04 |
| **Nama** | Lihat Saldo Stok per Lokasi & Kondisi |
| **Aktor Primer** | Warehouse Staff |
| **Aktor Sekunder** | Owner, Sales Staff (sales hanya untuk vannya — UC-S-23) |
| **Tujuan** | Mengetahui berapa banyak barang ada, di mana, dan dalam kondisi apa. |
| **Post-condition** | Murni baca. |
| **Main Flow** | 1. Staf membuka Saldo Stok.<br/>2. Menyaring menurut produk / lokasi / kondisi.<br/>3. Ringkasan per produk memisahkan **layak jual** (`GOOD` + `OBBF`) dari **rusak** (`SPOILED`). |
| **Alternative Flow A — Lokasi bukan hanya gudang** | Lokasi bertipe `VAN`, `CARGO_IN_TRANSIT`, dan `CARGO_TITIP` ikut terlihat. Van adalah lokasi stok kelas satu — itulah yang membuat seluruh alur trip bisa dinyatakan sebagai pergerakan stok biasa. |
| **Exception E1 — Produk tanpa saldo** | Ditampilkan sebagai 0, bukan disembunyikan: "nol" adalah jawaban yang berguna di layar stok. |
| **Permission** | `stock:view` |
| **Endpoint** | `GET /stock/balances`, `GET /stock/balances/summary` (§5.3) |
| **Status** | 🟡 SEBAGIAN |

#### UC-W-05: Pantau Produk Stok Menipis

| Atribut | Nilai |
|---|---|
| **ID** | UC-W-05 |
| **Nama** | Pantau Produk Stok Menipis |
| **Aktor Primer** | Warehouse Staff |
| **Tujuan** | Mengetahui produk mana yang perlu segera diproduksi, agar bisa berkoordinasi lebih awal. |
| **Pre-condition** | Produk punya `lowStockThreshold`. |
| **Main Flow** | 1. Staf membuka daftar stok menipis (atau melihat kartunya di dashboard).<br/>2. Server mengembalikan produk yang saldonya di bawah ambang.<br/>3. Staf berkoordinasi dengan produksi. |
| **Alternative Flow A — Notifikasi** | Notifikasi `LOW_STOCK` mendatangkannya, sehingga daftar ini tidak harus diingat sendiri (UC-G-05). |
| **Exception E1 — Ambang belum diisi** | Produk itu tidak pernah muncul di daftar. Layar produk perlu menandai produk tanpa ambang, karena diam bukan berarti aman. |
| **Permission** | `stock:view` |
| **Endpoint** | `GET /stock/balances/low-stock` (§5.3) |
| **Status** | 🟡 SEBAGIAN |

#### UC-W-06: Stock Opname Gudang

| Atribut | Nilai |
|---|---|
| **ID** | UC-W-06 |
| **Nama** | Stock Opname Gudang |
| **Aktor Primer** | Warehouse Staff |
| **Tujuan** | Menyamakan stok sistem dengan stok fisik, dan mencatat selisihnya alih-alih menimpanya diam-diam. |
| **Trigger** | Jadwal opname berkala. |
| **Pre-condition** | Punya `stock:opname`. |
| **Post-condition** | (1) `StockOpname` tercatat dengan `doc_no` `OP-MMyy-NNNNNN`. (2) Tiap baris menyimpan `systemQty`, `actualQty`, dan `discrepancy`. (3) Movement `ADJUSTMENT` terbit dengan `refType = OPNAME_ADJUSTMENT`. |
| **Main Flow** | 1. Staf membuka Opname → Tambah, memilih lokasi.<br/>2. Sistem memuat `systemQty` tiap (produk, kondisi).<br/>3. Staf memasukkan `actualQty` hasil hitung fisik.<br/>4. Sistem menghitung selisih tiap baris.<br/>5. `POST /stock/opnames` → penyesuaian terbit, status `COMPLETED`. |
| **Alternative Flow A — Simpan sebagai `DRAFT`** | Hitungan besar bisa dijeda dan dilanjutkan. Penyesuaian **baru** terbit saat statusnya `COMPLETED`. |
| **Exception E1 — Selisih sangat besar** | Tidak diblokir, tetapi tercatat apa adanya dan terlihat owner. Opname yang menolak angka mengejutkan akan mendorong orang membulatkan angkanya. |
| **Permission** | `stock:opname` (tulis), `stock:view` (baca riwayat) |
| **Endpoint** | `POST /stock/opnames`, `GET /stock/opnames` (§5.4) |
| **Status** | 🟡 SEBAGIAN |

#### UC-W-07: Lihat Riwayat Pergerakan & Opname

| Atribut | Nilai |
|---|---|
| **ID** | UC-W-07 |
| **Nama** | Lihat Riwayat Pergerakan & Opname |
| **Aktor Primer** | Warehouse Staff |
| **Tujuan** | Menelusuri asal-usul sebuah angka stok — kenapa ia menjadi sebesar itu. |
| **Main Flow** | 1. Staf membuka Pergerakan Stok.<br/>2. Menyaring menurut produk, lokasi, jenis, `refType`, dan tanggal.<br/>3. Tiap baris menampilkan `docNo` dokumen sumbernya, sehingga bisa ditelusuri ke batch/quotation/opname yang menerbitkannya. |
| **Alternative Flow A — Baris `MANUAL`** | `docNo`-nya null; yang terbaca adalah keterangan yang diketik pencatatnya. Karena itulah keterangan pada UC-W-03 penting. |
| **Permission** | `stock:view` |
| **Endpoint** | `GET /stock/movements`, `GET /stock/opnames` (§5.2, §5.4) |
| **Status** | 🟡 SEBAGIAN |

#### UC-W-08: Kelola Produk & Outlet dalam Batas Izin Gudang

| Atribut | Nilai |
|---|---|
| **ID** | UC-W-08 |
| **Nama** | Kelola Produk & Outlet dalam Batas Izin Gudang |
| **Aktor Primer** | Warehouse Staff |
| **Tujuan** | Memungkinkan gudang memelihara data induk yang dipakainya sehari-hari tanpa menunggu owner. |
| **Pre-condition** | Punya `product:create/read/update` dan `outlet:create/read/update`. |
| **Post-condition** | Data induk termutakhirkan; batas wewenangnya tetap terjaga. |
| **Main Flow** | 1. Staf membuka Produk atau Outlet.<br/>2. Menambah atau menyunting seperti owner (UC-O-03, UC-O-05). |
| **Alternative Flow A — Yang TIDAK boleh** | `product:delete` dan `outlet:delete` tidak diberikan (menghapus data induk = wewenang owner), begitu pula `outlet:approve`. `price_code:*` juga tidak: gudang memegang `product:update`, jadi golongan harga yang menumpang keluarga produk berarti gudang bisa menaikkan harga jual. |
| **Exception E1 — Mencoba menyetujui outlet** | **403 `PERMISSION_DENIED`**; tombolnya juga tidak dirender. |
| **Permission** | `product:create/read/update`, `outlet:create/read/update` |
| **Endpoint** | §4.4, §4.5 |
| **Status** | 🟡 SEBAGIAN — backend menegakkannya; layar gudang belum ada |

### 7.2 Distribusi

#### UC-W-09: Muat Van H-1 (Van Loading)

| Atribut | Nilai |
|---|---|
| **ID** | UC-W-09 |
| **Nama** | Muat Van H-1 |
| **Aktor Primer** | Warehouse Staff |
| **Aktor Sekunder** | Sales Staff (menyaksikan & menerima muatan) |
| **Tujuan** | Memindahkan stok dari gudang ke van sebelum trip berangkat, dengan daftar muat yang bisa dicocokkan. |
| **Trigger** | Ada trip berstatus `PLANNED`, biasanya H-1. |
| **Pre-condition** | (1) Punya `stock:movement`. (2) Trip `PLANNED` sudah dibuat owner (UC-O-16). (3) **Van kosong** — van dimuat dari nol tiap trip. |
| **Post-condition** | (1) `TripVanLoading` + itemnya tercatat. (2) Movement `TRANSFER` gudang → van, `refType = VAN_LOADING`, diagregasi per (produk, kondisi). (3) **Trip berubah menjadi `IN_PROGRESS`.** |
| **Main Flow** | 1. Staf membuka trip `PLANNED` → Muat Van.<br/>2. Menyusun daftar muat per bungkus: `packageLabel`, `packageType` (`KARDUS`/`PLASTIK`/`LOOSE`), produk, kondisi, jumlah, berat.<br/>3. Sales memeriksa fisiknya terhadap daftar.<br/>4. `POST /trips/{id}/van-loadings`.<br/>5. Server memindahkan stok dan menjalankan trip. |
| **Alternative Flow A — Kenapa per bungkus** | Yang dibongkar di lapangan adalah kardus dan plastik, bukan angka jumlah. Daftar muat yang berbicara dalam satuan bungkus bisa dicocokkan tanpa membuka semuanya. |
| **Exception E1 — Stok gudang tidak cukup** | **422 `STOCK_INSUFFICIENT`**; tidak ada yang berpindah sebagian. |
| **Exception E2 — Trip sudah `IN_PROGRESS`** | Ditolak. Penambahan stok di tengah trip adalah top-up (UC-W-13 / UC-S-17), bukan muat van. |
| **Permission** | `stock:movement` |
| **Endpoint** | `POST /trips/{id}/van-loadings` (§6.1) |
| **Status** | ⏳ BELUM ADA |

#### UC-W-10: Opname Van Akhir Trip

| Atribut | Nilai |
|---|---|
| **ID** | UC-W-10 |
| **Nama** | Opname Van Akhir Trip |
| **Aktor Primer** | Warehouse Staff |
| **Tujuan** | Menghitung fisik sisa muatan van saat sales kembali, **sebelum** trip ditutup. |
| **Trigger** | Sales kembali ke gudang. |
| **Pre-condition** | Trip masih `IN_PROGRESS`. |
| **Post-condition** | (1) `StockOpname` dengan lokasi van dan `tripId` terisi. (2) Selisih antara catatan sistem dan barang fisik tercatat. |
| **Main Flow** | 1. Staf membuka Opname → memilih lokasi van + trip yang bersangkutan.<br/>2. Memasukkan hitungan fisik per produk & kondisi.<br/>3. `POST /stock/opnames` dengan `tripId`.<br/>4. Selisihnya menjadi penyesuaian. |
| **Alternative Flow A — Kenapa gudang, bukan sales** | Sales adalah pihak yang selisihnya akan dipertanggungjawabkan. Yang menghitung dan yang dihitung sebaiknya bukan orang yang sama. |
| **Exception E1 — Trip sudah `CLOSED`** | **422 `TRIP_NOT_ACTIVE`**. Opname van harus mendahului penutupan (UC-O-17). |
| **Permission** | `stock:opname` |
| **Endpoint** | `POST /stock/opnames` dengan `tripId` (§5.4) |
| **Status** | 🟡 SEBAGIAN — endpoint sudah menerima `tripId`; layarnya belum ada |

#### UC-W-11: Kembalikan Sisa Stok Van ke Gudang

| Atribut | Nilai |
|---|---|
| **ID** | UC-W-11 |
| **Nama** | Kembalikan Sisa Stok Van ke Gudang |
| **Aktor Primer** | Warehouse Staff |
| **Tujuan** | Mengosongkan van sampai saldonya nol, agar trip berikutnya dimuat dari keadaan yang pasti. |
| **Pre-condition** | Opname van (UC-W-10) sudah selesai. |
| **Post-condition** | (1) Barang layak jual dipindah van → gudang. (2) Barang `SPOILED` dihapusbukukan. (3) **Saldo van = 0.** |
| **Main Flow** | 1. Staf membaca hasil opname van.<br/>2. Memindahkan `GOOD`/`OBBF` kembali ke gudang (`TRANSFER`).<br/>3. Menghapusbukukan `SPOILED` (`ADJUSTMENT`).<br/>4. Memastikan saldo van nol; barulah trip boleh ditutup. |
| **Alternative Flow A — Barang masih tertitip** | Titip yang belum diambil **tidak** ada di van — ia berada di lokasi `CARGO_TITIP` sendiri, dan boleh bertahan melewati trip. Saldo van tetap bisa nol. |
| **Exception E1 — Saldo van belum nol saat penutupan** | Penutupan trip ditolak (UC-O-17 E1). |
| **Permission** | `stock:movement` |
| **Endpoint** | `POST /stock/movements` (§5.2) |
| **Status** | 🟡 SEBAGIAN |

#### UC-W-12: Kirim Cargo ke Titik Rute

| Atribut | Nilai |
|---|---|
| **ID** | UC-W-12 |
| **Nama** | Kirim Cargo ke Titik Rute |
| **Aktor Primer** | Warehouse Staff |
| **Aktor Sekunder** | Sales Staff (yang akan mengambil), ekspedisi (di luar sistem) |
| **Tujuan** | Mengirim tambahan stok lewat ekspedisi ke titik di tengah rute, agar sales tidak perlu kembali ke gudang. |
| **Trigger** | Ada permintaan top-up dari sales, atau inisiatif gudang. |
| **Pre-condition** | Punya `cargo:create`; stok gudang mencukupi. |
| **Post-condition** | (1) `CargoShipment` tercatat dengan `doc_no` `CG-MMyy-NNNNNN`, status `IN_TRANSIT`. (2) Movement gudang → `CARGO_IN_TRANSIT`. (3) Bila menyebut `topupRequestId`, permintaan itu menjadi `FULFILLED`/`PARTIALLY_FULFILLED`. |
| **Main Flow** | 1. Staf membuka Cargo → Tambah.<br/>2. Mengisi ekspedisi, nomor resi, loket tujuan, berat total, dan daftar muat per bungkus.<br/>3. `POST /cargo/shipments`.<br/>4. Stok berpindah ke lokasi transit — **tidak lagi terhitung sebagai stok gudang**, dan belum terhitung sebagai stok van. |
| **Alternative Flow A — Memenuhi sebagian** | Jumlah yang dikirim boleh kurang dari yang diminta; permintaannya menjadi `PARTIALLY_FULFILLED`. Gudang yang menetapkan tujuan sebenarnya, karena gudang yang tahu loket mana yang dilayani ekspedisinya. |
| **Exception E1 — Stok tidak cukup** | **422 `STOCK_INSUFFICIENT`**. |
| **Exception E2 — Tidak ada status `ARRIVED`** | Disengaja: gudang tidak punya cara mengetahui kapan barang tiba. Statusnya langsung `PICKED_UP` saat sales mengambilnya (UC-S-18). |
| **Permission** | `cargo:create` (kirim), `cargo:read` (lihat) |
| **Endpoint** | `POST /cargo/shipments`, `GET /cargo/shipments` (§6.2) |
| **Status** | ⏳ BELUM ADA |

#### UC-W-13: Tanggapi Permintaan Top-up

| Atribut | Nilai |
|---|---|
| **ID** | UC-W-13 |
| **Nama** | Tanggapi Permintaan Top-up |
| **Aktor Primer** | Warehouse Staff |
| **Aktor Sekunder** | Sales Staff (pengaju) |
| **Tujuan** | Memutuskan permintaan tambahan stok dari lapangan: dipenuhi lewat cargo, atau ditolak dengan alasan. |
| **Trigger** | Notifikasi `TOPUP_PENDING`. |
| **Pre-condition** | Punya `topup:fulfill`; ada permintaan berstatus `PENDING`. |
| **Post-condition** | Permintaan menjadi `FULFILLED` / `PARTIALLY_FULFILLED` / `REJECTED`. |
| **Main Flow** | 1. Staf membuka Kotak Masuk Top-up.<br/>2. Membaca permintaan: trip, tujuan usulan, catatan, dan daftar barangnya.<br/>3. **Memenuhi** → membuat cargo yang menyebut `topupRequestId` (UC-W-12); statusnya bergerak sendiri.<br/>4. **Menolak** → `POST /topup-requests/{id}/reject` dengan alasan. |
| **Alternative Flow A — Kenapa memenuhi bukan tombol tersendiri** | Pemenuhan **adalah** pengiriman cargo. Tombol "Penuhi" yang tidak menerbitkan cargo hanya akan mengubah status tanpa memindahkan barang — status yang berbohong. |
| **Exception E1 — Alasan penolakan kosong** | **400 `VALIDATION_FAILED`**. Sales perlu tahu apakah harus mengajukan ulang. |
| **Exception E2 — Permintaan sudah diproses** | Ditolak; layar menyegarkan barisnya. |
| **Permission** | `topup:fulfill` (putuskan), `topup:read` (lihat) |
| **Endpoint** | `POST /topup-requests/{id}/reject`, `GET /topup-requests` (§6.3) |
| **Status** | ⏳ BELUM ADA |

---

## 8. UC-S — Use Case Sales Staff

Sales memegang 24 izin dan bekerja **offline-first**: setiap use case di bab ini harus
bisa dijalankan tanpa sinyal, lalu terkirim sendiri saat sinyal kembali — **tanpa
menggandakan data**. Itulah sebabnya hampir semua mutasi di sini idempoten.

### 8.1 Fondasi: Data & Sinkronisasi

#### UC-S-01: Lihat Katalog Produk & Harga Outlet

| Atribut | Nilai |
|---|---|
| **ID** | UC-S-01 |
| **Nama** | Lihat Katalog Produk & Harga Outlet |
| **Aktor Primer** | Sales Staff |
| **Tujuan** | Mengetahui produk apa yang dibawa dan berapa harganya **untuk outlet ini**, agar tidak salah harga di depan pelanggan. |
| **Pre-condition** | Sinkronisasi awal sudah pernah berjalan (UC-S-02). |
| **Post-condition** | Murni baca, seluruhnya dari SQLite lokal. |
| **Main Flow** | 1. Sales membuka tab Produk.<br/>2. Daftar dibaca dari cache lokal, bukan jaringan.<br/>3. Saat outlet dipilih, harga yang tampil adalah harga **efektif** untuk outlet itu. |
| **Alternative Flow A — Outlet tanpa golongan harga** | Harga jatuh balik ke `product.basePrice`. |
| **Alternative Flow B — Kenapa sales tidak memegang `price_code:read`** | `/sync/pull` mengirim harga yang **sudah diratakan** server per (outlet, produk). Sales tidak perlu — dan tidak boleh — melihat daftar golongan harga beserta aturannya. |
| **Exception E1 — Cache kosong (belum pernah sinkron)** | Layar mengarahkan ke Sinkron, bukan menampilkan daftar kosong yang terbaca sebagai "tidak ada produk". |
| **Permission** | `product:read` |
| **Endpoint** | (lokal; sumbernya `GET /sync/pull` §15.1) |
| **Status** | ✅ TERSEDIA — tab Produk sudah berjalan di aplikasi mobile |

#### UC-S-02: Tarik Data Sinkronisasi (Pull)

| Atribut | Nilai |
|---|---|
| **ID** | UC-S-02 |
| **Nama** | Tarik Data Sinkronisasi |
| **Aktor Primer** | Sales Staff |
| **Tujuan** | Mengisi cache lokal dengan bekal kerja satu trip dalam **satu** perjalanan jaringan. |
| **Trigger** | Aplikasi dibuka, sinkronisasi otomatis, atau tombol Sinkron. |
| **Pre-condition** | Ada sinyal dan sesi masih sah. |
| **Post-condition** | Cache SQLite berisi: produk, outlet yang ditugaskan, harga efektif per (outlet, produk), trip aktif beserta susunan rutenya, invoice beredar, piutang, dan saldo kredit — **semuanya pada satu `syncedAt` yang sama**. |
| **Main Flow** | 1. Aplikasi memanggil `GET /sync/pull?since=<syncedAt terakhir>`.<br/>2. Server mengembalikan potret yang konsisten pada satu titik waktu.<br/>3. Aplikasi menulisnya ke SQLite dan menyimpan `syncedAt` baru. |
| **Alternative Flow A — Kenapa satu agregat, bukan tujuh endpoint** | Bekal kerja satu trip terbatas dan saling terkait; tujuh panggilan berarti tujuh titik gagal dan tujuh potret dengan waktu berbeda — invoice bisa merujuk outlet yang belum ikut terunduh. Kompromi yang diterima: `since` bersifat global, tanpa kursor per koleksi. |
| **Alternative Flow B — Sinkronisasi pertama** | Tanpa `since` → seluruh potret ditarik. |
| **Exception E1 — Jaringan mati** | Aplikasi tetap bekerja dari cache yang ada. Layar Sinkron menampilkan **kapan** terakhir berhasil — data lapangan selalu berumur, dan umurnya harus terlihat. |
| **Exception E2 — Sesi kedaluwarsa** | Ditangani UC-G-02 (refresh single-flight), bukan dengan memaksa login ulang. |
| **Permission** | (terautentikasi) |
| **Endpoint** | `GET /sync/pull` (§15.1) — **BELUM ADA** di backend |
| **Status** | 🟡 SEBAGIAN — mesin sinkronisasi & cache mobile sudah ada dan ber-test; controllernya belum ditulis, jadi mode mock memintasnya |

#### UC-S-03: Bekerja Offline & Kirim Antrian Outbox

| Atribut | Nilai |
|---|---|
| **ID** | UC-S-03 |
| **Nama** | Bekerja Offline & Kirim Antrian Outbox |
| **Aktor Primer** | Sales Staff |
| **Tujuan** | Mencatat transaksi tanpa sinyal dan mengirimkannya kemudian **tanpa menggandakan** apa pun. |
| **Pre-condition** | — (justru dirancang untuk keadaan tanpa jaringan). |
| **Post-condition** | (1) Tiap mutasi masuk outbox lokal beserta `X-Idempotency-Key` (UUID v4) yang dibangkitkan **saat dicatat**, bukan saat dikirim. (2) Saat sinyal kembali, antrean dikuras berurutan. |
| **Main Flow** | 1. Sales mencatat transaksi; data ditulis ke SQLite dan antrean.<br/>2. Layar langsung menampilkan hasilnya — sales tidak menunggu jaringan.<br/>3. Saat sinyal ada, pekerja sinkron mengirim antrean **berurutan menurut ketergantungan**: outlet → kunjungan → quotation → receipt → refund → biaya → foto → checkout terakhir.<br/>4. Tiap kiriman memakai endpoint mutasi biasa (tidak ada `/sync/push` tersendiri). |
| **Alternative Flow A — Kunci idempotensi dibangkitkan di awal** | Karena itulah pengiriman ulang aman: server mengenali kunci yang sama dan mengembalikan jawaban yang dulu, bukan membuat dokumen kedua. |
| **Alternative Flow B — Checkout selalu terakhir** | Ia menuntaskan kunjungan; mengirimnya lebih dulu akan menutup kunjungan yang isinya belum sampai. |
| **Exception E1 — Server menolak 4xx (mis. stok kurang)** | Ditandai perlu ditinjau, **bukan** dicoba ulang lima kali. Penolakan 4xx tidak akan membaik dengan diulang. |
| **Exception E2 — Muatan antrean rusak** | Dilempar sebagai `PermanentDispatchError` → langsung `needs_review`, tanpa menghabiskan jatah percobaan yang pasti gagal. |
| **Exception E3 — Dikirim dua kali karena jaringan putus di tengah** | Server mengembalikan jawaban yang tersimpan (200/201 dengan badan yang sama). Aplikasi tidak menggandakan data lokal. |
| **Permission** | (mengikuti izin tiap endpoint tujuannya) |
| **Endpoint** | §15.2, §15.3 — endpoint mutasi biasa + `X-Idempotency-Key` |
| **Status** | 🟡 SEBAGIAN — outbox, `pushOutbox`, dan penanganan galat permanen sudah ada & ber-test; endpoint tujuannya sebagian belum |

#### UC-S-04: Lihat Dashboard Sales

| Atribut | Nilai |
|---|---|
| **ID** | UC-S-04 |
| **Nama** | Lihat Dashboard Sales |
| **Aktor Primer** | Sales Staff |
| **Tujuan** | Mengetahui capaian hari ini: sudah berapa outlet dikunjungi, berapa penjualan, berapa tertagih. |
| **Pre-condition** | Punya `dashboard:view_sales`. |
| **Main Flow** | 1. Sales membuka dashboard.<br/>2. Ditampilkan: kunjungan hari ini vs rencana rute, penjualan, penagihan, biaya, dan jumlah antrean yang belum terkirim. |
| **Alternative Flow A — Saat offline** | Angka dihitung dari cache lokal dan diberi keterangan "belum tersinkron", bukan disembunyikan. |
| **Exception E1 — Tidak ada trip aktif** | Keadaan kosong yang menjelaskan bahwa trip belum dimulai. |
| **Permission** | `dashboard:view_sales` |
| **Endpoint** | `GET /dashboard/sales` (§14.3) — **BELUM ADA** |
| **Status** | ⏳ BELUM ADA |

#### UC-S-05: Daftarkan Outlet Baru dari Lapangan

| Atribut | Nilai |
|---|---|
| **ID** | UC-S-05 |
| **Nama** | Daftarkan Outlet Baru dari Lapangan |
| **Aktor Primer** | Sales Staff |
| **Aktor Sekunder** | Owner (yang menyetujui) |
| **Tujuan** | Menangkap calon pelanggan saat ditemukan, tanpa menunggu kembali ke kantor. |
| **Pre-condition** | Punya `outlet:create`. |
| **Post-condition** | (1) Outlet tercatat berstatus **`PENDING_APPROVAL`**, tanpa `code` dan tanpa golongan harga. (2) Notifikasi `OUTLET_PENDING` ke owner. (3) Outlet itu **belum boleh** bertransaksi. |
| **Main Flow** | 1. Sales membuka Outlet Baru.<br/>2. Mengisi nama, alamat, provinsi, dan koordinat (diambil dari GPS).<br/>3. `POST /outlets` dengan kunci idempotensi.<br/>4. Server menetapkan statusnya `PENDING_APPROVAL` — bukan nilai yang dikirim klien. |
| **Alternative Flow A — Offline** | Masuk antrean; terkirim **paling awal** dalam urutan pengurasan, karena kunjungan dan penjualan bisa merujuknya. |
| **Exception E1 — Bertransaksi sebelum disetujui** | **422 `OUTLET_PENDING_APPROVAL`**. |
| **Exception E2 — Ditolak owner** | Outlet menjadi `INACTIVE` beserta alasannya (UC-O-07); sales bisa mendaftarkan ulang dengan data yang diperbaiki. |
| **Permission** | `outlet:create` |
| **Endpoint** | `POST /outlets` (§4.5) |
| **Status** | 🟡 SEBAGIAN — backend menegakkan aturan statusnya; layar mobile belum ada |

### 8.2 Kunjungan Outlet

Urutan dalam satu kunjungan bersifat tetap: **check-in → balance stock → stock in slip →
cetak dokumen → checkout**. Pembayaran (UC-S-11) sengaja berdiri di luar urutan itu.

#### UC-S-06: Check-in Outlet (Mulai Kunjungan)

| Atribut | Nilai |
|---|---|
| **ID** | UC-S-06 |
| **Nama** | Check-in Outlet |
| **Aktor Primer** | Sales Staff |
| **Tujuan** | Membuktikan sales benar-benar berada di outlet, dan **mencatat hasil kunjungannya** — berjalan normal atau outlet tertutup. |
| **Trigger** | Sales tiba di outlet. |
| **Pre-condition** | (1) Punya `activity:create`. (2) Trip berstatus `IN_PROGRESS`. (3) Outlet berstatus `ACTIVE`. |
| **Post-condition** | (1) `Activity` tercatat beserta koordinat GPS, waktu, dan `serviceType`. (2) `NORMAL` → status `STARTED`, seluruh transaksi berikutnya menempel padanya. (3) `CLOSED` → status **langsung `COMPLETED`**, dan activity itu tidak boleh punya transaksi apa pun. |
| **Main Flow** | 1. Sales memilih outlet dari susunan rute.<br/>2. Aplikasi mengambil koordinat GPS.<br/>3. Sales memilih **hasil kunjungan**: Normal atau Outlet Tutup.<br/>4. Sales memotret bukti kedatangan (opsional).<br/>5. `POST /activities` dengan kunci idempotensi. |
| **Alternative Flow A — `serviceType = CLOSED`** | Check-in **tetap dilakukan** meski outletnya tutup: GPS & foto itulah bukti sales benar-benar mendatanginya. Tanpa activity, yang terlihat owner hanya outlet di rute yang tak dikunjungi — tak bisa dibedakan dari yang sengaja dilewati. Activity langsung tuntas; sales melanjutkan ke outlet berikutnya. |
| **Alternative Flow B — Tutup saat pergi, buka saat pulang** | Sales check-in **lagi**, kali ini `NORMAL`, dan mendapat activity **kedua** untuk outlet yang sama dalam trip yang sama. Dua baris — `CLOSED` lalu `NORMAL` — memang gambaran yang benar tentang hari itu: outlet didatangi dua kali, yang pertama sia-sia (FR-ACT-04). |
| **Alternative Flow C — Offline** | Kunjungan tercatat lokal dan langsung bisa dipakai; foto menyusul sebagai unggahan terpisah (UC-S-07). |
| **Alternative Flow D — Outlet di luar susunan rute** | Tetap boleh — rute adalah rencana, bukan pagar. Yang di luar rencana ditandai supaya terlihat owner. |
| **Exception E1 — Trip tidak aktif** | **422 `TRIP_NOT_ACTIVE`**. |
| **Exception E2 — Outlet belum disetujui** | **422 `OUTLET_PENDING_APPROVAL`**. |
| **Exception E3 — GPS atau foto tidak tersedia** | Kunjungan tetap boleh dibuat dan ditandai demikian. Mewajibkan keduanya berarti menghalangi penjualan di tempat bersinyal buruk — persis tempat yang paling sering dikunjungi (revisi FR-ACT-01b). |
| **Exception E4 — Mencatat transaksi pada activity `CLOSED`** | Ditolak. Outlet yang tertutup tidak menerima barang maupun membayar; mengizinkannya membuat `CLOSED` kehilangan arti. |
| **Permission** | `activity:create` |
| **Endpoint** | `POST /activities` (§7.1) |
| **Status** | ⏳ BELUM ADA |

> **Metrik yang harus hati-hati.** Karena satu outlet bisa punya beberapa activity dalam
> satu trip, *"berapa outlet dikunjungi hari ini"* dihitung sebagai outlet **berbeda**
> yang punya minimal satu activity `NORMAL` + `COMPLETED` — bukan jumlah baris activity,
> yang akan menghitung outlet tutup-lalu-buka sebanyak dua kali.

#### UC-S-07: Unggah Foto Bukti Kunjungan

| Atribut | Nilai |
|---|---|
| **ID** | UC-S-07 |
| **Nama** | Unggah Foto Bukti Kunjungan |
| **Aktor Primer** | Sales Staff |
| **Tujuan** | Melengkapi kunjungan dengan bukti visual yang bisa diperiksa owner. |
| **Pre-condition** | Kunjungan sudah ada. |
| **Post-condition** | Foto tertaut pada kunjungan dan terbaca di riwayat outlet (UC-O-15). |
| **Main Flow** | 1. Sales memotret lewat kamera aplikasi.<br/>2. Foto disimpan lokal dan diantrekan.<br/>3. `POST /activities/{id}/photos` (multipart) saat sinyal ada. |
| **Alternative Flow A — Diantre terpisah dari kunjungannya** | Foto jauh lebih besar daripada data transaksi. Menggabungkannya berarti satu unggahan gagal menahan seluruh catatan kunjungan yang sebenarnya sudah lengkap. |
| **Exception E1 — Kunjungan belum tersinkron** | Foto menunggu sampai kunjungan induknya punya id server — inilah alasan urutan pengurasan menempatkan foto mendekati akhir. |
| **Permission** | `activity:create` |
| **Endpoint** | `POST /activities/{id}/photos` (§7.2) |
| **Status** | ⏳ BELUM ADA |

#### UC-S-08: Batalkan Kunjungan (Outlet Tutup)

| Atribut | Nilai |
|---|---|
| **ID** | UC-S-08 |
| **Nama** | Batalkan Kunjungan |
| **Aktor Primer** | Sales Staff |
| **Tujuan** | Meniadakan activity yang **catatannya keliru**, beserta seluruh isinya. |
| **Trigger** | Sales salah pilih outlet, atau menyadari salah input pada transaksi yang sudah tercatat. |
| **Pre-condition** | (1) Punya `activity:cancel`. (2) Activity berstatus `STARTED`. |
| **Post-condition** | (1) Activity berstatus `CANCELED` — **status akhir**, tidak bisa dihidupkan lagi. (2) Rollback penuh: quotation → void, invoice direct → `VOID`, movement penjualan dibalik sehingga stok **kembali masuk van**, retur stok ikut dibalik, dan **FOC yang menempel ikut batal**. |
| **Main Flow** | 1. Sales menekan Batalkan.<br/>2. Mengisi alasan.<br/>3. `POST /activities/{id}/cancel`.<br/>4. Server membalik seluruh isi activity dalam satu transaksi.<br/>5. Sales melanjutkan. |
| **Alternative Flow A — Perlakuan receipt** | Cancel mem-void receipt yang alokasinya **HANYA** menyentuh invoice milik activity ini. Syarat itu membuat dua kasus jadi satu aturan, karena bentuk datanya sendiri yang membedakan: **`WALK_IN`** — receipt-nya selalu tepat satu invoice milik activity itu dan wajib lunas, jadi syarat selalu terpenuhi dan sales bisa membatalkan sendiri di depan van. **`OUTLET_VISIT`** — pembayaran berdiri di luar kunjungan (§8.5) dan lazimnya menyapu piutang lama, jadi lazimnya tertahan. |
| **Alternative Flow B — Sales kembali ke outlet yang sama** | Ia **check-in ulang** (UC-S-06) dan mendapat activity **baru yang independen** (FR-ACT-04). Yang dibatalkan tidak pernah dipakai lagi. |
| **Alternative Flow C — Dipakai memperbaiki salah input** | Sah, dan satu-satunya cara mem-`VOID` invoice — tidak ada endpoint VOID invoice manual. Tetapi **bukan "undo" yang murah**: check-in ikut terbuang. Ia membuang seluruh activity, bukan satu baris yang keliru. |
| **Exception E1 — Ada receipt yang juga melunasi invoice lain** | **422 `RECEIPT_SPANS_OTHER_INVOICES`** beserta `doc_no` receipt penghalangnya. Owner harus mem-void receipt itu dulu (UC-O-28), baru Cancel bisa jalan. Receipt **tidak boleh** dipotong menurut activity: satu receipt bisa melunasi invoice dari beberapa kunjungan dan beberapa trip, sehingga membatalkan sepotong menyisakan `totalAmount` yang lebih besar daripada jumlah alokasinya — uang yang fisiknya ada tapi tak tercatat menempel ke mana pun. |
| **Exception E2 — Activity sudah di-checkout** | **422 `ACTIVITY_ALREADY_COMPLETED`**. Yang sudah tuntas dikoreksi lewat refund, bukan dibatalkan. |
| **Permission** | `activity:cancel` |
| **Endpoint** | `POST /activities/{id}/cancel` (§7.4) |
| **Status** | ⏳ BELUM ADA |

> **Cancel ≠ kembali ke keadaan sesudah check-in.** Yang direset adalah *datanya*, bukan
> *activity*-nya: seluruh transaksi dibalik, tetapi activity itu sendiri berakhir di
> `CANCELED` dan sales harus mulai dari awal. Aturan lengkapnya di
> [DB_SCHEMA.md](DB_SCHEMA.md) §3.12.7.1.
>
> **Outlet tutup BUKAN kasus use case ini.** Ia dicatat saat check-in lewat
> `serviceType = CLOSED` (UC-S-06), bukan dengan check-in lalu membatalkan. Alasannya:
> outlet tutup adalah **hasil kunjungan yang sah dan benar-benar terjadi**, sedangkan
> `CANCELED` bermakna "catatan ini keliru, tiadakan". Memakai cancel untuk keduanya
> membuat satu status memikul dua arti, sehingga owner tak bisa membedakan sales yang
> mendatangi outlet tertutup — kerja yang patut dihargai — dari sales yang salah input
> lalu membatalkan.

#### UC-S-09: Balance Stock + Auto-Invoice

| Atribut | Nilai |
|---|---|
| **ID** | UC-S-09 |
| **Nama** | Balance Stock |
| **Aktor Primer** | Sales Staff |
| **Tujuan** | Menghitung barang titipan kunjungan **sebelumnya**: berapa laku, berapa kembali — dan menerbitkan invoice untuk yang laku. Inilah titik pendapatan diakui pada model konsinyasi. |
| **Trigger** | Sales membuka Balance Stock pada kunjungan berjalan. |
| **Pre-condition** | (1) Punya `balance_stock:create`. (2) Outlet punya quotation sebelumnya. |
| **Post-condition** | (1) Retur tercatat sebagai movement `IN` ke van **per kondisi**. (2) Bila quotation `PENDING`: invoice terbit untuk jumlah yang laku, quotation menjadi `SUCCESS` + `isReturned`. (3) Bila quotation sudah `SUCCESS`: murni retur stok, tanpa perubahan uang. |
| **Main Flow (quotation `PENDING`)** | 1. Sistem menampilkan quotation terakhir outlet ini beserta itemnya.<br/>2. Sales memasukkan retur per item: `qtyGood`, `qtyObbf`, `qtySpoiled`.<br/>3. Sistem menghitung **laku = jumlah quotation − total retur**.<br/>4. `POST /balance-stock` dengan kunci idempotensi.<br/>5. Server dalam satu transaksi: mencatat retur, menerbitkan movement per kondisi, membuat invoice + salinan harga itemnya, memutakhirkan status quotation.<br/>6. Sales melihat ringkasan dan bisa mencetak invoice. |
| **Main Flow (quotation `SUCCESS`)** | Langkah 5 hanya mencatat retur & movement. Tidak ada invoice baru; pengembalian uang hanya lewat refund (UC-S-13). |
| **Alternative Flow A — Melintasi batas trip** | Quotation dari trip sebelumnya sah untuk di-balance pada trip ini. Konsinyasi memang diselesaikan pada kunjungan berikutnya. |
| **Exception E1 — Total retur melebihi jumlah quotation** | **422 `VALIDATION_FAILED`**. |
| **Exception E2 — Quotation sudah pernah di-balance** | **422 `QUOTATION_ALREADY_RETURNED`**. |
| **Permission** | `balance_stock:create` |
| **Endpoint** | `POST /balance-stock` (§9.1) |
| **Status** | ⏳ BELUM ADA |

#### UC-S-10: Stock In Slip (Konsinyasi / Penjualan Langsung)

| Atribut | Nilai |
|---|---|
| **ID** | UC-S-10 |
| **Nama** | Stock In Slip |
| **Aktor Primer** | Sales Staff |
| **Tujuan** | Memasukkan barang ke outlet, baik sebagai titipan (quotation `PENDING`) maupun penjualan langsung (quotation `SUCCESS` + invoice). Satu alur untuk dua model. |
| **Trigger** | Sales membuka menu Stock In Slip pada kunjungan berjalan. |
| **Pre-condition** | (1) Punya `quotation:create`. (2) Kunjungan `STARTED`. (3) Trip `IN_PROGRESS`. (4) Stok van mencukupi. |
| **Post-condition** | (1) Quotation tercatat dengan `doc_no` `SI-MMyy-NNNNNN`. (2) Movement `OUT` dari van, `refType = QUOTATION`. (3) Bila penjualan langsung: invoice terbit dengan `doc_no` `IN-MMyy-NNNNNN` beserta salinan harganya. (4) Kunci idempotensi tersimpan. |
| **Main Flow** | 1. Sales memilih produk dan jumlah per produk.<br/>2. Sistem menampilkan harga efektif untuk outlet ini.<br/>3. Sales menekan kirim; muncul pilihan "Terbitkan invoice sekarang?" YA/TIDAK.<br/>4. Aplikasi membangkitkan kunci idempotensi UUID v4 dan menyusun `POST /quotations`.<br/>5. Bila offline: masuk antrean.<br/>6. Bila online: dikirim; server memvalidasi kecukupan stok van dan kesesuaian harga.<br/>7. Server membangkitkan `doc_no`; bila `confirmWithInvoice = true`, invoice ikut terbit dalam transaksi yang sama.<br/>8. Aplikasi memutakhirkan tampilan. |
| **Alternative Flow A — Konsinyasi (`confirmWithInvoice = false`)** | Tidak ada invoice. Quotation `PENDING`; uang diakui nanti lewat UC-S-09 pada kunjungan berikutnya. |
| **Alternative Flow B — Offline** | Langkah 6–8 ditunda. Sales tetap melanjutkan kunjungan; pekerja sinkron mengirimkannya kemudian. |
| **Exception E1 — Stok van tidak cukup** | **422 `STOCK_INSUFFICIENT`**. Sales mengubah jumlah atau membatalkan. |
| **Exception E2 — Kunci idempotensi terkirim ulang** | Server mengembalikan jawaban tersimpan (200/201 dengan badan yang sama). Tidak ada dokumen kedua. |
| **Permission** | `quotation:create` |
| **Endpoint** | `POST /quotations` (§8.1) |
| **Status** | ⏳ BELUM ADA — spesifikasi terperinci juga ada di [PDD.md](PDD.md) §3.3 UC-14 |

#### UC-S-11: Terima Pembayaran Multi-Invoice

| Atribut | Nilai |
|---|---|
| **ID** | UC-S-11 |
| **Nama** | Terima Pembayaran Multi-Invoice |
| **Aktor Primer** | Sales Staff |
| **Tujuan** | Menerima satu pembayaran yang melunasi beberapa invoice sekaligus, dengan alokasi otomatis. |
| **Trigger** | Outlet membayar. |
| **Pre-condition** | (1) Punya `receipt:create`. (2) Outlet punya invoice beredar. |
| **Post-condition** | (1) `Receipt` tercatat beserta alokasinya ke tiap invoice. (2) Status invoice bergerak `UNPAID` → `PARTIAL` → `PAID`. (3) Bila ada transfer, foto buktinya tersimpan. |
| **Main Flow** | 1. Sales membuka Pembayaran, memilih outlet.<br/>2. Sistem menampilkan invoice beredar, terlama di atas.<br/>3. Sales memasukkan jumlah tunai dan/atau transfer.<br/>4. Bila transfer > 0: memasukkan referensi + memotret bukti.<br/>5. `POST /receipts` dengan kunci idempotensi.<br/>6. Server mengalokasikan pembayaran ke invoice **terlama lebih dulu** dan memutakhirkan statusnya. |
| **Alternative Flow A — Berdiri di luar urutan kunjungan** | Pembayaran boleh terjadi sebelum atau sesudah checkout, bahkan tanpa kunjungan sama sekali. Uang datang menurut jadwal pelanggan, bukan jadwal kunjungan. |
| **Alternative Flow B — Bayar sebagian** | Diperbolehkan; invoice menjadi `PARTIAL`. Berbeda dari walk-in (UC-S-15) yang wajib lunas. |
| **Exception E1 — Invoice sudah lunas** | **422 `INVOICE_ALREADY_PAID`**. |
| **Exception E2 — Transfer tanpa bukti** | **400 `RECEIPT_EVIDENCE_REQUIRED`**. |
| **Permission** | `receipt:create` |
| **Endpoint** | `POST /receipts` (§8.5) |
| **Status** | ⏳ BELUM ADA |

#### UC-S-12: Tukar Barang (Swap)

| Atribut | Nilai |
|---|---|
| **ID** | UC-S-12 |
| **Nama** | Tukar Barang |
| **Aktor Primer** | Sales Staff |
| **Tujuan** | Mengganti barang rusak dengan barang baik, tanpa menyentuh uang maupun invoice. |
| **Pre-condition** | Punya `quotation:create`; ada invoice terkait. |
| **Post-condition** | (1) `Swap` tercatat beserta foto. (2) Movement berpasangan: rusak masuk, baik keluar. (3) **Invoice dan uang tidak berubah sama sekali.** |
| **Main Flow** | 1. Sales membuka Tukar Barang, memilih invoice terkait.<br/>2. Memilih produk dan jumlah yang ditukar.<br/>3. **Memotret barang rusaknya — wajib.**<br/>4. `POST /swaps` (multipart, idempoten). |
| **Alternative Flow A — Beda dari refund** | Tukar barang tidak mengubah uang; refund mengubah. Menyatukan keduanya akan membuat penukaran barang rusak tampak sebagai pengurangan penjualan. |
| **Exception E1 — Tanpa foto** | Ditolak. Barang rusak yang tidak difoto tidak bisa dipertanggungjawabkan ke owner. |
| **Permission** | `quotation:create` |
| **Endpoint** | `POST /swaps`, `GET /swaps` (§11.5) |
| **Status** | ⏳ BELUM ADA |

#### UC-S-13: Ajukan Refund

| Atribut | Nilai |
|---|---|
| **ID** | UC-S-13 |
| **Nama** | Ajukan Refund |
| **Aktor Primer** | Sales Staff |
| **Aktor Sekunder** | Owner (yang memutuskan) |
| **Tujuan** | Mengajukan pengembalian uang untuk barang yang sudah terlanjur di-invoice. |
| **Pre-condition** | Punya `refund:create`. Sales **tidak** punya `refund:approve`. |
| **Post-condition** | (1) `Refund` tercatat berstatus `PENDING_APPROVAL` dengan `doc_no` `RF-MMyy-NNNNNN`. (2) Notifikasi `REFUND_PENDING` ke owner. |
| **Main Flow** | 1. Sales membuka Refund, memilih invoice.<br/>2. Memilih cara: `CASH` (uang kembali) atau `CREDIT` (saldo untuk pembelian berikutnya).<br/>3. Mengisi jumlah dan alasan, memotret bukti.<br/>4. `POST /refunds` dengan kunci idempotensi. |
| **Alternative Flow A — `CASH`** | Uang di tangan sales **sudah** berkurang saat pengajuan; persetujuan owner bersifat pencatatan. Perhitungan setoran trip (UC-O-17) sudah memperhitungkannya. |
| **Alternative Flow B — `CREDIT`** | Baru berlaku saat disetujui owner, lalu menjadi saldo kredit outlet. |
| **Exception E1 — Sales mencoba menyetujui refundnya sendiri** | **403 `PERMISSION_DENIED`**; pemisahan pengaju & pemutus disengaja. |
| **Permission** | `refund:create` |
| **Endpoint** | `POST /refunds`, `GET /refunds` (§11) |
| **Status** | ⏳ BELUM ADA |

#### UC-S-14: Checkout Kunjungan + FOC

| Atribut | Nilai |
|---|---|
| **ID** | UC-S-14 |
| **Nama** | Checkout Kunjungan + FOC |
| **Aktor Primer** | Sales Staff |
| **Tujuan** | Menuntaskan kunjungan dengan ringkasan yang bisa ditinjau, sekaligus tempat mencatat barang yang diberikan cuma-cuma. |
| **Trigger** | Sales selesai bertransaksi di outlet. |
| **Pre-condition** | Ada kunjungan `STARTED` (konteks `ACTIVITY`) atau walk-in (konteks `WALK_IN`). |
| **Post-condition** | (1) Kunjungan berstatus `COMPLETED`. (2) Bila ada FOC: `FocTransaction` tercatat beserta alasan & foto, dan stok keluar dari van dengan `refType = FOC`. |
| **Main Flow** | 1. Sales membuka Checkout; layar merangkum seluruh transaksi kunjungan ini.<br/>2. Sales boleh menambahkan FOC: produk, jumlah, alasan (`SAMPLE`/`PROMO`/`BONUS`/`COMPLAINT_COMPENSATION`/`OTHER`), dan **foto**.<br/>3. `POST /checkout` dengan kunci idempotensi.<br/>4. Kunjungan tuntas; sales melanjutkan ke outlet berikutnya. |
| **Alternative Flow A — Tanpa FOC** | Checkout tetap dilakukan; ia yang menuntaskan kunjungan. |
| **Alternative Flow B — Selalu dikirim TERAKHIR** | Dalam urutan pengurasan antrean, checkout paling belakang: ia menutup kunjungan, jadi mengirimnya lebih dulu akan menutup kunjungan yang isinya belum sampai. |
| **Exception E1 — FOC berisi barang tanpa foto** | **400 `FOC_PHOTO_REQUIRED`**. |
| **Exception E2 — Konteks tidak sah** | **400 `CHECKOUT_INVALID_CONTEXT`**. |
| **Exception E3 — Kunjungan sudah di-checkout** | **422 `ACTIVITY_ALREADY_COMPLETED`**. |
| **Permission** | `activity:create` (konteks ACTIVITY) atau `walk_in_sale:create` (konteks WALK_IN) |
| **Endpoint** | `POST /checkout` (§10.A.1) |
| **Status** | ⏳ BELUM ADA |

### 8.3 Penjualan Lain & Logistik Lapangan

#### UC-S-15: Walk-in Sale

| Atribut | Nilai |
|---|---|
| **ID** | UC-S-15 |
| **Nama** | Walk-in Sale |
| **Aktor Primer** | Sales Staff |
| **Tujuan** | Melayani pembeli perorangan yang datang ke van, dalam satu langkah, **wajib bayar lunas**. |
| **Pre-condition** | Trip `IN_PROGRESS`. |
| **Post-condition** | (1) **Activity `kind = WALK_IN` dibuat implisit** — `outletId` null, tanpa check-in, langsung `STARTED`. (2) Quotation, invoice, dan receipt terbit sekaligus dengan **tiga** `doc_no` berbeda, ketiganya menunjuk activity itu. (3) Movement `OUT` dari van. (4) Struk tercetak. |
| **Main Flow** | 1. Sales membuka Walk-in.<br/>2. Mengisi nama & telepon pembeli (opsional).<br/>3. Memilih produk & jumlah; harga bawaannya `product.basePrice` dan boleh disesuaikan.<br/>4. Memilih cara bayar: tunai, transfer, atau gabungan.<br/>5. Bila transfer > 0: memasukkan referensi + memotret bukti.<br/>6. Aplikasi memastikan tunai + transfer = total invoice.<br/>7. `POST /walk-in-sales` dengan kunci idempotensi; server membuat ketiga dokumen dalam satu transaksi.<br/>8. Aplikasi menawarkan cetak struk (UC-S-21). |
| **Alternative Flow A — Kenapa wajib lunas** | Tidak ada outlet yang bisa ditagih kemudian. Piutang melekat pada outlet; pembeli walk-in tidak meninggalkan alamat untuk didatangi lagi. |
| **Alternative Flow B — Membatalkan walk-in yang salah** | Lewat **UC-S-08** (`POST /activities/{id}/cancel`) atas activity `WALK_IN`-nya — bukan endpoint tersendiri. Ketiga dokumen batal sekaligus dan stok kembali ke van. Syarat "receipt hanya menyentuh invoice activity ini" **selalu terpenuhi** untuk walk-in, jadi sales bisa mengulang transaksi saat pembeli masih di depan van tanpa menunggu owner. |
| **Exception E1 — Bayar sebagian** | Dicegah di aplikasi; server tetap memeriksanya — **400 `WALK_IN_PAYMENT_MISMATCH`**. |
| **Exception E2 — Transfer tanpa bukti** | **400 `RECEIPT_EVIDENCE_REQUIRED`**. |
| **Permission** | `walk_in_sale:create` |
| **Endpoint** | `POST /walk-in-sales` (§10.1) |
| **Status** | ⏳ BELUM ADA — spesifikasi terperinci juga ada di [PDD.md](PDD.md) §3.3 UC-17 |

> **Kenapa walk-in perlu activity.** Dua alasan yang saling menguatkan. **Pemantauan**:
> tanpanya owner tak punya satu lini masa per trip — kunjungan outlet ada di `/activities`,
> walk-in hanya tersirat dari dokumen ber-`isWalkIn`. **Pembatalan**: walk-in yang salah
> input tak punya jalan mundur; mem-void receipt-nya saja menyisakan invoice walk-in
> ber-status `UNPAID` — keadaan yang seharusnya tak pernah ada, sebab walk-in wajib lunas
> dan tak ada outlet yang bisa ditagih. Satu perubahan menutup keduanya, dan menghapus
> kebutuhan akan endpoint void walk-in tersendiri.

#### UC-S-16: Catat Biaya Trip

| Atribut | Nilai |
|---|---|
| **ID** | UC-S-16 |
| **Nama** | Catat Biaya Trip |
| **Aktor Primer** | Sales Staff |
| **Tujuan** | Mencatat pengeluaran saat terjadi, agar tidak terlupa dan setoran akhir trip bisa dicocokkan. |
| **Pre-condition** | Punya `expense:create`; trip `IN_PROGRESS`. |
| **Post-condition** | (1) `TripExpense` tercatat dengan `doc_no` `EX-MMyy-NNNNNN`. (2) Ia **mengurangi** setoran yang seharusnya (UC-O-17). |
| **Main Flow** | 1. Sales membuka Biaya → Tambah.<br/>2. Memilih kategori (`FUEL`/`FOOD`/`TOLL`/`PARKING`/`LODGING`/`CIGARETTE`/`OTHER`), jumlah, keterangan, dan foto struk bila ada.<br/>3. `POST /expenses` dengan kunci idempotensi. |
| **Alternative Flow A — Offline** | Masuk antrean. Karena biaya ikut perhitungan setoran, ia harus sudah terkirim sebelum trip ditutup. |
| **Exception E1 — Trip sudah `CLOSED`** | **422 `TRIP_NOT_ACTIVE`**. Biaya yang datang setelah penutupan akan mengubah setoran yang sudah dicocokkan. |
| **Permission** | `expense:create` |
| **Endpoint** | `POST /expenses`, `GET /expenses` (§12) |
| **Status** | ⏳ BELUM ADA |

#### UC-S-17: Ajukan Permintaan Top-up

| Atribut | Nilai |
|---|---|
| **ID** | UC-S-17 |
| **Nama** | Ajukan Permintaan Top-up |
| **Aktor Primer** | Sales Staff |
| **Aktor Sekunder** | Warehouse Staff (yang memenuhi) |
| **Tujuan** | Meminta tambahan stok dari gudang saat muatan van menipis di tengah rute panjang. |
| **Pre-condition** | Punya `topup:create`; trip `IN_PROGRESS`. |
| **Post-condition** | (1) `TopupRequest` tercatat berstatus `PENDING`. (2) Notifikasi `TOPUP_PENDING` ke gudang. (3) **Tidak ada stok yang bergerak** — ini permintaan, bukan pengiriman. |
| **Main Flow** | 1. Sales membuka Top-up → Ajukan.<br/>2. Mengisi usulan tujuan, catatan, dan daftar produk + jumlah.<br/>3. `POST /topup-requests` dengan kunci idempotensi. |
| **Alternative Flow A — Gudang menetapkan tujuan sebenarnya** | Usulan sales hanya masukan; gudang yang tahu loket mana yang dilayani ekspedisinya. |
| **Exception E1 — Ditolak gudang** | Status `REJECTED` beserta alasannya; sales bisa mengajukan ulang atau mengatur ulang rutenya. |
| **Exception E2 — Dipenuhi sebagian** | Status `PARTIALLY_FULFILLED`; sales tahu tidak semua yang diminta akan datang. |
| **Permission** | `topup:create` — izin **baru** (11 Agu 2026). Kontrak lama menuntut `trip:create` yang tidak pernah dimiliki sales; lihat §10 temuan 2 |
| **Endpoint** | `POST /topup-requests`, `GET /topup-requests` (§6.3) |
| **Status** | ⏳ BELUM ADA |

#### UC-S-18: Ambil Cargo di Loket

| Atribut | Nilai |
|---|---|
| **ID** | UC-S-18 |
| **Nama** | Ambil Cargo di Loket |
| **Aktor Primer** | Sales Staff |
| **Tujuan** | Memindahkan barang kiriman ekspedisi ke van, sehingga ia terhitung sebagai muatan yang boleh dijual. |
| **Trigger** | Sales tiba di loket tujuan. |
| **Pre-condition** | Punya `cargo:pickup`; ada pengiriman berstatus `IN_TRANSIT`. |
| **Post-condition** | (1) Pengiriman berstatus `PICKED_UP`. (2) Movement `CARGO_IN_TRANSIT` → van, `refType = CARGO_PICKUP`. |
| **Main Flow** | 1. Sales membuka Cargo, memilih pengiriman yang menunggu.<br/>2. Mencocokkan fisik terhadap daftar muat.<br/>3. `POST /cargo/shipments/{id}/pickup` dengan kunci idempotensi. |
| **Alternative Flow A — Van sudah penuh** | Sisanya dititipkan (UC-S-19), bukan dipaksakan masuk. |
| **Alternative Flow B — Tidak ada status `ARRIVED`** | Disengaja: tidak ada pihak yang bisa memberitahu sistem kapan barang tiba di loket. Yang teramati adalah pengambilannya. |
| **Exception E1 — Pengiriman sudah diambil** | Ditolak; layar menyegarkan statusnya. |
| **Permission** | `cargo:pickup` — izin **baru**; kontrak lama tidak menyebut izin apa pun untuk endpoint ini |
| **Endpoint** | `POST /cargo/shipments/{id}/pickup` (§6.2) |
| **Status** | ⏳ BELUM ADA |

#### UC-S-19: Titip Barang

| Atribut | Nilai |
|---|---|
| **ID** | UC-S-19 |
| **Nama** | Titip Barang |
| **Aktor Primer** | Sales Staff |
| **Tujuan** | Memarkir stok di tempat perantara ketika van tidak muat, agar barang tidak perlu dikembalikan ke gudang. |
| **Trigger** | Van penuh saat mengambil cargo, atau muatan berlebih. |
| **Pre-condition** | Punya `titip:create`; trip `IN_PROGRESS`. |
| **Post-condition** | (1) `StockTitip` tercatat berstatus `OPEN`. (2) Server membuat/menemukan lokasi stok bertipe `CARGO_TITIP` untuk tempat itu. (3) Movement van (atau transit) → lokasi titip. |
| **Main Flow** | 1. Sales membuka Titip Barang.<br/>2. Mengisi nama tempat dan jenisnya (`LOKET`/`OUTLET`/`OTHER`), catatan, dan daftar muat per bungkus.<br/>3. `POST /stock/titips` dengan kunci idempotensi. |
| **Alternative Flow A — Tempatnya bebas** | Loket, outlet, bahkan rumah kenalan. Realitas lapangan tidak mengenal daftar tempat resmi, dan memaksakannya akan membuat sales mencatat tempat yang salah. |
| **Alternative Flow B — Bukan konsinyasi** | Titip adalah **parkir**, bukan penitipan untuk dijual. Tidak ada quotation, tidak ada uang, dan tidak ada invoice yang menyusul. |
| **Exception E1 — Stok asal tidak cukup** | **422 `STOCK_INSUFFICIENT`**. |
| **Permission** | `titip:create` — izin **baru**; kontrak lama menuntut `stock:movement` yang tidak dimiliki sales (§10 temuan 3) |
| **Endpoint** | `POST /stock/titips` (§6.4) |
| **Status** | ⏳ BELUM ADA |

#### UC-S-20: Ambil Barang Titipan

| Atribut | Nilai |
|---|---|
| **ID** | UC-S-20 |
| **Nama** | Ambil Barang Titipan |
| **Aktor Primer** | Sales Staff |
| **Tujuan** | Mengambil kembali barang yang dititipkan, seluruhnya atau sebagian. |
| **Pre-condition** | Punya `titip:pickup`; ada titipan berstatus `OPEN`. |
| **Post-condition** | (1) Movement lokasi titip → van. (2) `pickedQty` bertambah. (3) Status menjadi `PICKED_UP` hanya bila **seluruh** item habis. |
| **Main Flow** | 1. Sales membuka daftar titipan yang masih terbuka.<br/>2. Memilih item dan jumlah yang diambil.<br/>3. `POST /stock/titip-pickups` dengan kunci idempotensi. |
| **Alternative Flow A — Ambil sebagian** | Sah. Titipan tetap `OPEN` dengan sisa yang berkurang — van punya batas, dan memaksa ambil-semua akan membuat sales meninggalkan barangnya tanpa catatan. |
| **Alternative Flow B — Melintasi batas trip** | Titipan yang belum diambil **bertahan melewati** penutupan trip dan bisa diambil pada trip berikutnya. Ia bukan penghalang penutupan (UC-O-17 Alt A). |
| **Exception E1 — Jumlah melebihi sisa** | **400 `VALIDATION_FAILED`**. |
| **Permission** | `titip:pickup` (ambil), `titip:read` (lihat daftar) — keduanya izin **baru** |
| **Endpoint** | `POST /stock/titip-pickups`, `GET /stock/titips` (§6.4) |
| **Status** | ⏳ BELUM ADA |

#### UC-S-21: Cetak Struk Thermal

| Atribut | Nilai |
|---|---|
| **ID** | UC-S-21 |
| **Nama** | Cetak Struk Thermal |
| **Aktor Primer** | Sales Staff |
| **Tujuan** | Memberi pelanggan bukti tercetak di tempat. |
| **Pre-condition** | Printer sudah dipasangkan (Bluetooth/USB/jaringan). |
| **Post-condition** | Struk tercetak. **Tidak ada data server yang berubah.** |
| **Main Flow** | 1. Setelah invoice atau receipt terbit, aplikasi menawarkan cetak.<br/>2. Sales memilih printer yang sudah dipasangkan.<br/>3. Aplikasi merangkai tata letak sesuai lebar kertas (58 mm atau 80 mm).<br/>4. Struk dikirim ke printer. |
| **Alternative Flow A — Sepenuhnya lokal** | Tidak butuh jaringan sama sekali; dokumen yang dicetak berasal dari cache. Struk yang hanya bisa dicetak saat online tidak berguna di lapangan. |
| **Alternative Flow B — Profil kertas** | Tata letak berbeda per lebar; salah profil menghasilkan struk terpotong. Profilnya melekat pada printer yang dipasangkan, bukan dipilih tiap kali. |
| **Exception E1 — Printer tak terjangkau** | Cetak bisa diulang kapan saja dari riwayat dokumen. Kegagalan mencetak **tidak** membatalkan transaksinya — uang sudah diterima, kertas hanya salinan. |
| **Permission** | — (sepenuhnya lokal) |
| **Endpoint** | — (lihat [PDD.md](PDD.md) §11 untuk adapter & profil kertas) |
| **Status** | ⏳ BELUM ADA |

#### UC-S-22: Lihat Piutang & Invoice Outlet

| Atribut | Nilai |
|---|---|
| **ID** | UC-S-22 |
| **Nama** | Lihat Piutang & Invoice Outlet |
| **Aktor Primer** | Sales Staff |
| **Tujuan** | Mengetahui berapa utang outlet sebelum menemuinya, agar penagihan bisa disiapkan. |
| **Pre-condition** | Punya `invoice:read`. |
| **Post-condition** | Murni baca, dari cache lokal. |
| **Main Flow** | 1. Sales membuka outlet dari susunan rute.<br/>2. Ditampilkan invoice beredar, piutang bersih, saldo kredit, dan jatuh tempo terlama.<br/>3. Sales menyiapkan penagihan (UC-S-11). |
| **Alternative Flow A — Data dari `/sync/pull`** | Invoice beredar dan piutang ikut dalam potret sinkronisasi, sehingga terbaca tanpa sinyal. Umurnya = umur sinkronisasi terakhir dan harus terlihat di layar. |
| **Exception E1 — Outlet baru tanpa riwayat** | Keadaan kosong yang menjelaskan, bukan angka nol yang ambigu. |
| **Permission** | `invoice:read` |
| **Endpoint** | `GET /receivables?outletId=`, `GET /invoices?outletId=` (§13.1, §8.4) — sisi mobile lewat `/sync/pull` |
| **Status** | 🟡 SEBAGIAN — endpoint & cache mobile ada; layarnya belum |

#### UC-S-23: Lihat Sisa Muatan Van

| Atribut | Nilai |
|---|---|
| **ID** | UC-S-23 |
| **Nama** | Lihat Sisa Muatan Van |
| **Aktor Primer** | Sales Staff |
| **Tujuan** | Mengetahui apa yang masih ada di van sebelum menawarkannya ke outlet berikutnya. |
| **Pre-condition** | Punya `stock:view`; trip `IN_PROGRESS`. |
| **Post-condition** | Murni baca. |
| **Main Flow** | 1. Sales membuka Muatan Van.<br/>2. Ditampilkan saldo per produk & kondisi pada lokasi van tripnya.<br/>3. Angka berkurang seiring penjualan dan bertambah seiring retur/top-up. |
| **Alternative Flow A — Saat offline** | Dihitung dari cache lokal ditambah antrean yang belum terkirim, sehingga angkanya mencerminkan yang benar-benar ada di van — bukan yang terakhir diketahui server. |
| **Exception E1 — Tanpa `stock:view`** | **403 `PERMISSION_DENIED`**. Izin ini **baru diberikan** ke sales pada 11 Agu 2026; sebelumnya pembacaan stok van pasti gagal (§10 temuan 4). |
| **Permission** | `stock:view` |
| **Endpoint** | `GET /stock/balances` (§5.3) |
| **Status** | ⏳ BELUM ADA |

---

## 9. Matriks Keterlacakan

### 9.1 FR PRD → Use Case

Kolom kiri adalah kelompok FR di [PRD.md](PRD.md) §10 (146 FR dalam 27 kelompok).

| Kelompok FR | Use Case | Modul backend |
|---|---|---|
| FR-AUTH (§10.1) | UC-G-01, UC-G-02, UC-G-03, UC-G-04 | `snack-auth` |
| FR-RBAC (§10.2) | UC-O-14, UC-G-01 (FR-RBAC-06) | `snack-auth` |
| FR-DASH (§10.3) | UC-O-01, UC-W-01, UC-S-04 | `snack-reporting` |
| FR-MD (§10.4) | UC-O-02…UC-O-07, UC-O-10…UC-O-13, UC-W-08, UC-S-05 | `snack-master` |
| FR-PRICE (§10.5) | UC-O-08, UC-O-09 | `snack-master` |
| FR-PROD (§10.6) | UC-W-02 | `snack-stock` |
| FR-WH (§10.7) | UC-W-03…UC-W-07, UC-W-10, UC-S-23 | `snack-stock` |
| FR-TRIP (§10.8) | UC-O-16, UC-O-17, UC-W-09, UC-W-11 | `snack-trip` |
| FR-CARGO (§10.9) | UC-W-12, UC-S-18, UC-S-19, UC-S-20 | `snack-trip` |
| FR-TOPUP (§10.9a) | UC-S-17, UC-W-13 | `snack-trip` |
| FR-SWAP (§10.9b) | UC-S-12 | `snack-sales` |
| FR-PACK (§10.9c) | UC-W-09, UC-W-12, UC-S-19 (daftar muat per bungkus) | `snack-trip` |
| FR-ACT (§10.10) | UC-S-06, UC-S-07, UC-S-08 | `snack-sales` |
| FR-SALES (§10.11) | UC-S-10, UC-S-15 | `snack-sales` |
| FR-BAL (§10.12) | UC-S-09 | `snack-sales` |
| FR-PAY (§10.13) | UC-S-11, **UC-O-28** | `snack-sales` |
| FR-CHK (§10.13.A) | UC-S-14 | `snack-sales` |
| FR-FOC (§10.13.B) | UC-S-14, UC-O-22 | `snack-sales` |
| FR-RET (§10.14) | UC-S-09 | `snack-sales` |
| FR-REFUND (§10.15) | UC-S-13, UC-O-19 | `snack-sales` |
| FR-EXP (§10.16) | UC-S-16 | `snack-trip` |
| FR-AR (§10.17) | UC-O-20, UC-O-15, UC-S-22 | `snack-sales` |
| FR-OFFLINE (§10.18) | UC-S-01, UC-S-02, UC-S-03 | `snack-platform` + mobile |
| FR-PRINT (§10.19) | UC-S-21 | (mobile, lokal) |
| FR-FCST (§10.20) | UC-O-21 | `snack-reporting` |
| FR-AUDIT (§10.21) | UC-O-24 | `snack-reporting` |
| FR-SET (§10.22) | UC-O-25 | `snack-reporting` |
| FR-PERF (§10.23) | UC-O-23 | `snack-reporting` |
| FR-NOTIF (§10.24) | UC-G-05 | `snack-notification` |
| FR-EXPORT (§10.25) | UC-O-26 | `snack-reporting` |
| FR-IMPORT (§10.26) | UC-O-27 | `snack-reporting` |
| FR-TRIPMON (§10.27) | UC-O-18 | `snack-trip` |

**Seluruh 27 kelompok FR terpetakan.** Empat FR **sengaja tidak** menjadi use case
tersendiri, karena bukan sesuatu yang dilakukan aktor:

| FR | Kenapa bukan use case |
|---|---|
| FR-RBAC-04 | Penegakan izin di backend — sifat sistem, bukan aksi pengguna. Ia hadir sebagai baris **Permission** di setiap use case |
| FR-RBAC-05 | Pengarahan rute frontend — akibat dari izin, bukan tujuan yang dikejar pengguna |
| FR-OFFLINE-05 | Penyelesaian konflik — perilaku mesin sinkronisasi, terwujud sebagai Exception di UC-S-03 |
| FR-PACK-01/02 | Format daftar muat — bentuk data yang dipakai UC-W-09, UC-W-12, UC-S-19, bukan aksi tersendiri |

### 9.2 Use Case → Layar

| Layar | Use Case | Keadaan |
|---|---|---|
| `/owner/dashboard` | UC-O-01 | ✅ |
| `/owner/categories` | UC-O-02 | ✅ |
| `/owner/products` (+ `[id]`) | UC-O-03, UC-O-04 | ✅ |
| `/owner/outlets` (+ `[id]`) | UC-O-05, UC-O-06, UC-O-07, UC-O-15 | ✅ (Tolak disembunyikan) |
| `/owner/pricing` (+ `[id]`) | UC-O-08, UC-O-09 | ✅ |
| `/owner/routes` (+ `[id]`) | UC-O-10, UC-O-11 | ✅ |
| `/owner/users` | UC-O-12, UC-O-13, UC-G-04 | ✅ |
| `/owner/trips` | UC-O-16, UC-O-17, UC-O-18 | `under-construction` |
| `/owner/refunds` | UC-O-19 | `under-construction` |
| `/owner/receivables`, `/owner/invoices` | UC-O-20 | `under-construction` |
| `/owner/forecast` | UC-O-21 | `under-construction` |
| `/owner/reports` | UC-O-26 | `under-construction` |
| `/owner/audit-logs` | UC-O-24 | `under-construction` |
| `/owner/settings` | UC-O-25 | `under-construction` |
| `/warehouse/**` (7 layar) | UC-W-01…UC-W-13 | **seluruhnya** `under-construction` |
| mobile — tab Produk | UC-S-01 | ✅ |
| mobile — tab Sinkron | UC-S-02, UC-S-03 | ✅ |
| mobile — sisanya | UC-S-04…UC-S-23 | belum ada layarnya |

Belum ada layar untuk UC-O-14 (Atur Izin Role), UC-O-22 (Laporan FOC), UC-O-23
(Performance), dan UC-O-27 (Bulk Import) — endpoint UC-O-14 sudah jalan, sisanya belum.

---

## 10. Koreksi terhadap Dokumen Lain

Enam pertentangan ditemukan saat menyusun berkas ini. Empat di antaranya membuat alur
yang sudah dirancang **mustahil dijalankan**, satu membuat mode mock berperilaku berbeda
dari mode nyata, dan satu membiarkan sales masuk ke aplikasi yang bukan miliknya.
**Semuanya sudah diperbaiki** pada 11 Agu 2026 — daftar ini menjelaskan apa yang berubah
dan kenapa, bukan mencatat pekerjaan yang menunggu.

| # | Temuan | Sumber yang bertentangan | Yang berlaku sekarang |
|---|---|---|---|
| 1 | **Siapa membuat & menutup trip** | PDD §3.1 menggambar Sales; PDD §3.2 UC-12 menulis "Owner/Warehouse"; seed V003 memberi `trip:create`/`trip:close` **hanya OWNER**; API_CONTRACT §6.1 menandai `close` sebagai Owner | **Owner.** Seed & API_CONTRACT sepakat; diagram dan katalog PDD dikoreksi. Sales menjalankan trip dan menyetorkan uang, owner menjadwalkan & merekonsiliasi |
| 2 | **Top-up menuntut izin yang tak dimiliki sales** | API_CONTRACT §6.3 menulis `POST /topup-requests (Sales, trip:create)`, padahal SALES_STAFF tidak punya `trip:create` | Keluarga izin baru **`topup:create`** (sales) / **`topup:fulfill`** (gudang) / **`topup:read`**. Meniru pemisahan `refund:create` vs `refund:approve` |
| 3 | **Titip barang menuntut `stock:movement`** | API_CONTRACT §6.4, izin yang juga tidak dimiliki sales | Keluarga baru **`titip:create`** / **`titip:pickup`** / **`titip:read`**. **Bukan** dengan memberi sales `stock:movement` — izin itu juga membuka `POST /stock/movements` manual, yaitu kemampuan mengarang mutasi stok sesukanya |
| 4 | **Sales tidak punya `stock:view`** | Pembacaan sisa muatan van (UC-S-23) pasti 403 | **`stock:view` diberikan** ke SALES_STAFF, terpisah dari sapuan milik gudang: sales boleh **membaca** stok, bukan mencatat movement atau opname |
| 5 | **Izin mock ≠ seed SQL** | `packages/mock/src/master.ts` memberi gudang 6 izin (seed: 12) dan sales 6 (seed: 16), sehingga menu di mode mock berbeda dari mode nyata (gudang tak pernah melihat Opname) | Kedua daftar **disalin lengkap** dari seed (16 & 24). Ditambah uji penjaga `roles.test.ts` yang menjadi merah bila keduanya menyimpang lagi |
| 6 | **Sales bisa login di web** | `apps/web/src/app/page.tsx` melempar setiap pengguna non-gudang ke `/owner/dashboard`, sehingga sales berakhir di `/403` dengan sesi yang sah | Login **menegakkan** pasangan role × platform (§2.2): **403 `AUTH_PLATFORM_NOT_ALLOWED`**. `platform` menjadi field wajib. Pengarahan root juga dibuat eksplisit dua arah |

### 10.0 Tiga perbaikan menyusul (12 Agu 2026)

Ketiganya lahir dari satu pertanyaan: *"cancel activity itu reset ke keadaan sebelum
check-in, kan? misalnya ada data yang salah input."* Menelusurinya membuka tiga lubang
yang saling bertaut.

| # | Lubang | Yang berlaku sekarang |
|---|---|---|
| 7 | **Receipt salah input tak punya jalan koreksi.** Tabel `receipts` tidak punya kolom status sama sekali; endpointnya hanya `POST` dan dua `GET`. Sekali tertulis ia permanen, dan aturan lama ("kalau sudah ada receipt, activity tak bisa di-cancel — selesaikan lewat swap/refund") buntu: swap mengurus barang, refund mengurus pengembalian uang. Memakai refund sebagai koreksi mengarang kejadian *"pelanggan bayar lalu kami kembalikan"* yang tak pernah terjadi | **UC-O-28** `POST /receipts/{id}/void` (`receipt:void`, **Owner**), alasan wajib, membalik **seluruh** alokasinya. Cancel activity kini hanya memasang pagar `RECEIPT_SPANS_OTHER_INVOICES`, bukan menduplikasi logikanya |
| 8 | **Walk-in tidak punya activity** (`activity_id` NULL, tak ada tabel `walk_in_sales`). Akibatnya owner tak punya satu lini masa per trip — `GET /activities` bahkan mewajibkan `outletId` — dan walk-in yang salah input tak punya jalan mundur: mem-void receipt-nya saja menyisakan invoice walk-in ber-status `UNPAID`, padahal walk-in wajib lunas dan tak ada outlet yang bisa ditagih. Penghambatnya cuma satu kolom: `activities.outlet_id NOT NULL` | `activities.kind ∈ (OUTLET_VISIT, WALK_IN)`, `outlet_id` nullable & dipasangkan lewat CHECK. Activity walk-in dibuat implisit oleh `POST /walk-in-sales`. `GET /activities` menerima `tripId`. Endpoint void walk-in tersendiri jadi **tidak perlu** |
| 9 | **"Outlet tutup" direkam sebagai `CANCELED`.** Padahal itu hasil kunjungan yang **sah dan benar-benar terjadi**, sedangkan `CANCELED` bermakna "catatan ini keliru, tiadakan". Satu status memikul dua arti, dan owner tak bisa membedakan sales yang mendatangi outlet tertutup dari sales yang salah input lalu membatalkan | `activities.service_type ∈ (NORMAL, CLOSED)`, dipilih saat check-in. `CLOSED` → langsung `COMPLETED`, tanpa transaksi. **Cancel jadi murni** untuk catatan yang keliru |

> **Status jujur temuan 7–9 (per 12 Agu 2026).** Kolom "Yang berlaku sekarang" di atas
> menyebut KEPUTUSAN rancangannya, dan itu memang sudah terpasang di **skema DB, katalog
> izin, dan enum/tipe**: `receipts.status/voided_at/void_reason`, `activities.kind`,
> `activities.service_type`, `PERMISSIONS.RECEIPT_VOID`, `ErrorCode.RECEIPT_ALREADY_VOID`
> & `RECEIPT_SPANS_OTHER_INVOICES`. **Endpoint-nya belum ada satu pun** — tidak ada
> `ReceiptController`, `ActivityController`, maupun `WalkInSaleController`, sebab semuanya
> sisi TULIS penjualan (TECH_DEBT T-2). Jangan membaca tabel ini sebagai daftar API yang
> sudah bisa dipanggil.
>
> Satu bagian temuan 8 yang **sudah** dikerjakan karena ia sisi BACA: `GET /activities`
> kini menerima `?tripId=` dan `?status=`, dan `outletId` menjadi **opsional**. Ini bukan
> kemewahan — DDL memaksa `kind = 'WALK_IN'` punya `outlet_id IS NULL`, sedangkan query
> lamanya `where a.outletId = :outletId`. Karena `NULL = ?` tidak pernah benar di SQL,
> seluruh penjualan walk-in **mustahil terbaca lewat endpoint mana pun**, berapa pun
> nilai yang dikirim. Dijaga `SalesRepositoryIT` ke Postgres asli, sebab itu perilaku SQL
> yang tak bisa dibuktikan dengan mock.

Efek sampingnya: temuan 8 dan 9 membuat pembatalan walk-in dan pencatatan outlet tutup
tidak lagi butuh mekanisme sendiri-sendiri — keduanya jatuh ke aturan yang sudah ada.
Satu outlet kini boleh punya beberapa activity per trip (tutup saat pergi, buka saat
pulang), jadi **metrik "outlet dikunjungi" wajib `COUNT(DISTINCT outlet_id)`** yang punya
≥1 activity `NORMAL` + `COMPLETED`.

Katalog izin bertambah satu lagi menjadi **56** (`receipt:void`, OWNER saja — dikecualikan
eksplisit dari sapuan SALES_STAFF di seed, sebab klausanya menyaring `action`, bukan
`resource`).

### 10.1 Akibat pada jumlah izin

| Role | Sebelum | Sesudah |
|---|---|---|
| Katalog izin | 46 | **56** |
| OWNER | 46 | **56** |
| WAREHOUSE_STAFF | 12 | **16** |
| SALES_STAFF | 16 | **24** |

`receipt:void` menjadi satu-satunya izin baru yang **tidak** diberikan ke siapa pun selain
owner — sales memegang `receipt:create`, dan yang mencatat bukan yang membatalkan.

Diverifikasi dengan menjalankan V001–V003 pada database bersih:

```sql
SELECT r.name, count(*) FROM auth.roles r
  JOIN auth.role_permissions rp ON rp.role_id = r.id
GROUP BY r.name;
```

> **Seed V003 disunting langsung**, bukan ditambah lewat migrasi baru — sesuai
> `db-migration/README.md`: selama belum ada rilis produksi, berkas boleh disunting dan
> database dibuat ulang dari nol. **Database yang sudah jalan tidak ikut berubah**; ia
> harus di-drop dan seluruh V001–V016 dijalankan ulang.

---

## 11. Lampiran

### A. Legenda status

| Simbol | Arti | Jumlah |
|---|---|---|
| ✅ TERSEDIA | Endpoint jalan **dan** ada layar yang memakainya | 21 |
| 🟡 SEBAGIAN | Satu sisi sudah ada, sisi lain belum | 9 |
| ⏳ BELUM ADA | Baru spesifikasi | 39 |

### B. Konvensi nomor dokumen

Format `XX-MMyy-NNNNNN`; nomor urut mulai dari nol tiap tahun.

| Awalan | Dokumen | Use case yang menerbitkan |
|---|---|---|
| `PB` | Production Batch | UC-W-02 |
| `OP` | Stock Opname | UC-W-06, UC-W-10 |
| `CG` | Cargo Shipment | UC-W-12 |
| `SI` | Quotation (Stock In Slip) | UC-S-10, UC-S-15 |
| `IN` | Invoice | UC-S-09, UC-S-10, UC-S-15 |
| `RF` | Refund | UC-S-13 |
| `EX` | Trip Expense | UC-S-16 |
| `TR` | Trip Closure | UC-O-17 |

### C. Status entitas yang dirujuk

| Entitas | Nilai | Catatan |
|---|---|---|
| Outlet | `PENDING_APPROVAL` → `ACTIVE` / `INACTIVE` | Buatan sales lahir pending; buatan owner langsung aktif |
| Trip | `PLANNED` → `IN_PROGRESS` → `CLOSED` | Menjadi berjalan karena van loading, bukan karena tombol |
| Activity | `STARTED` → `COMPLETED` / `CANCELED` | Tuntas lewat checkout; batal merontokkan transaksi di dalamnya |
| Quotation | `PENDING` → `SUCCESS` (+ `isReturned`) | `PENDING` = konsinyasi yang belum diakui sebagai penjualan |
| Invoice | `UNPAID` → `PARTIAL` → `PAID`; `VOID` | `VOID` hanya lewat pembatalan kunjungan |
| Refund | `PENDING_APPROVAL` → `APPROVED` / `REJECTED` | `CASH` mengurangi uang saat diajukan; `CREDIT` saat disetujui |
| Cargo | `IN_TRANSIT` → `PICKED_UP` / `CANCELED` | Tidak ada `ARRIVED` — kedatangan tidak teramati sistem |
| Titip | `OPEN` → `PICKED_UP` | Boleh diambil sebagian; bertahan melewati batas trip |
| Top-up | `PENDING` → `FULFILLED` / `PARTIALLY_FULFILLED` / `REJECTED` | Terpenuhi sebagai akibat pengiriman cargo |
| Opname | `DRAFT` → `COMPLETED` | Penyesuaian terbit saat `COMPLETED` |

### D. Kondisi stok

`GOOD` dan `OBBF` keduanya **layak jual** (layak jual = `GOOD` + `OBBF`); `SPOILED`
tidak. Pemisahan `OBBF` berguna untuk penentuan harga dan penelusuran, bukan untuk
mengeluarkannya dari stok.

### E. Tautan silang

- [PRD.md](PRD.md) — user story (§9), persyaratan fungsional (§10)
- [PDD.md](PDD.md) — katalog UC lama (§3.2), tiga spesifikasi terperinci (§3.3), state machine (§7), printer (§11)
- [API_CONTRACT.md](API_CONTRACT.md) — endpoint, izin, kode error (§16.2)
- [DB_SCHEMA.md](DB_SCHEMA.md) — tabel & kamus data
- [OWNER_FLOW.md](OWNER_FLOW.md) — perjalanan Owner, layar demi layar
- [architecture.md](architecture.md) — sistem sebagaimana adanya di kode
- [TECH_DEBT.md](TECH_DEBT.md) — utang teknis yang sudah terpasang
