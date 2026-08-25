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
10. [Lampiran](#10-lampiran)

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

Dari 67 use case: **34 ✅**, **7 🟡**, **26 ⏳** (per 13 Agu 2026, setelah peran gudang
lengkap). Yang belum ada terpusat di modul `snack-sales` (sisi tulis) dan
`snack-notification` — keduanya baru sampai entity, belum punya controller.

**Peran GUDANG kini SELURUHNYA ✅** — tidak ada 🟡 maupun ⏳ tersisa di sana.

Dua use case dihapus 13 Agu 2026, bukan diturunkan statusnya:
- **UC-W-08 (Kelola Produk & Outlet oleh gudang)** — menu gudang tak pernah memuat
  Produk/Kategori/Outlet, dan shell `(owner)` menuntut `dashboard:view_owner` yang gudang
  tak punya, sehingga izinnya tak bisa dipakai dari mana pun. Izinnya **ikut dicabut**
  (V003 §9.2), dan PRD FR-MD-02 diamandemen jadi Owner-saja. `outlet:create/update`
  bahkan tak pernah diminta FR mana pun — ia masuk semata karena klausa seed yang terlalu
  luas.
- **UC-O-27 (Bulk Import)** — di luar cakupan sejak 8 Agu 2026, dan backend memang hanya
  punya entity `BulkImport`: tanpa controller, service, maupun endpoint.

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
| **Owner** (`OWNER`) | Web saja | **64** (seluruh katalog) | Pemilik UMKM. Menetapkan data induk & harga, menyetujui outlet, menjadwalkan & menutup trip, membatalkan receipt salah catat, membaca seluruh angka |
| **Warehouse Staff** (`WAREHOUSE_STAFF`) | Web saja | **17** | Staf gudang. Mencatat produksi, memuat van, mengirim cargo, opname, dan menanggapi permintaan top-up. Master data **baca-saja** sejak 13 Agu 2026 |
| **Sales Staff** (`SALES_STAFF`) | Mobile saja | **26** | Sales lapangan. Menjalankan trip: kunjungan, penjualan, penagihan, biaya — seluruhnya offline-first |

> Ketiga angka dicocokkan ke seed V003 pada 14 Agu 2026 dan dijaga `roles.test.ts`. Owner
> = seluruh katalog, ditegakkan sapuan penutup di akhir V003 — sapuan pertamanya hanya
> menyentuh izin yang sudah ada saat itu, sehingga izin yang lahir belakangan (`trip:read_own`)
> sempat betul-betul luput.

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
        G5([Tukar Barang / Swap])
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
> menutupnya adalah Owner (`trip:create` & `trip:close` milik OWNER di seed V003; PDD §3.1 yang menggambar
> Sales sudah dikoreksi).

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
| UC-G-04 | Ganti Password Sendiri | Semua | — | FR-AUTH-03 | (terautentikasi) | 🟡 |
| UC-G-05 | Lihat Notifikasi In-App | Semua | — | FR-NOTIF-* | `notification:read` | ⏳ |

### 4.2 UC-O — Owner (27)

| ID | Nama | Ref | FR | Permission | Status |
|---|---|---|---|---|---|
| UC-O-01 | Lihat Dashboard Owner | UC-02 | FR-DASH-01 | `dashboard:view_owner` | ✅ |
| UC-O-02 | Kelola Kategori Produk | — | FR-MD-01 | `category:create/update/delete` | ✅ |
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
| UC-O-14 | Atur Izin Role | — | FR-RBAC-03 | `user:manage` | 🟡 |
| UC-O-15 | Lihat Detail & Riwayat Outlet | — | FR-AR-01 | `outlet:read` + `invoice:read` | ✅ |
| UC-O-16 | Buat Trip | UC-12 | FR-TRIP-01 | `trip:create` (baca: `trip:read`) | ✅ |
| UC-O-17 | Tutup Trip & Rekonsiliasi Setoran | UC-23 | FR-TRIP-03 | `trip:close` | ✅ |
| UC-O-18 | Monitor Trip Aktif Real-Time | — | FR-TRIPMON-* | `activity:read` | 🟡 |
| UC-O-20 | Pantau Piutang & Umur Utang | — | FR-AR-02, FR-AR-03, FR-AR-04 | `invoice:read` | ✅ |
| UC-O-21 | Lihat Forecast & Saran Reorder | UC-06 | FR-FCST-* | `forecast:view` | ✅ |
| UC-O-22 | Lihat Laporan FOC | — | FR-FOC-08 | `report:export` (halaman) + `activity:read` (data) | ✅ |
| UC-O-23 | Lihat Performance per Sales | — | FR-PERF-* | `performance:view` | ✅ |
| UC-O-24 | Lihat Audit Log | — | FR-AUDIT-* | `audit_log:view` | ⏳ |
| UC-O-25 | Kelola Pengaturan Sistem | — | FR-SET-* | `settings:read/manage` | ⏳ |
| UC-O-26 | Export Laporan | — | FR-EXPORT-* | `report:export` | ⏳ |
| UC-O-28 | Batalkan Pembayaran (Void Receipt) | — | FR-PAY-09, FR-PAY-10 | `receipt:void` | ✅ |
| UC-O-29 | Catat Pembayaran Masuk Rekening Owner | — | FR-PAY-*, FR-AR-* | `receipt:create_office` | ✅ |

> **Dua baris diturunkan 21 Agu 2026, karena ✅-nya menyembunyikan yang belum ada.**
> **UC-O-14** (Atur Izin Role) → 🟡: backend-nya lengkap & ber-test, tetapi **tidak ada
> layarnya** — ia satu-satunya sisa "backend siap, layar belum" di web (TECH_DEBT T-8), dan
> ✅ di sini membuatnya tak pernah muncul saat orang mencari sisa pekerjaan. **UC-G-04**
> (Ganti Password Sendiri) → 🟡 di §4.1: berjalan penuh di web, tetapi aplikasi mobile
> belum menawarkannya sama sekali, jadi sales praktis belum bisa mengganti passwordnya.

### 4.3 UC-W — Warehouse Staff (12)

| ID | Nama | Ref | FR | Permission | Status |
|---|---|---|---|---|---|
| UC-W-01 | Lihat Dashboard Gudang | UC-02 | FR-DASH-02 | `dashboard:view_warehouse` | ✅ |
| UC-W-02 | Catat Batch Produksi | UC-07 | FR-PROD-01 | `production_batch:create` | ✅ |
| UC-W-03 | Catat Pergerakan Stok Manual | UC-10 | FR-WH-01 | `stock:movement` | ✅ |
| UC-W-04 | Lihat Saldo Stok per Lokasi & Kondisi | — | FR-WH-02 | `stock:view` | ✅ |
| UC-W-05 | Pantau Produk Stok Menipis | — | FR-WH-04 | `stock:view` | ✅ |
| UC-W-06 | Stock Opname Gudang | UC-11 | FR-WH-03 | `stock:opname` | ✅ |
| UC-W-07 | Lihat Riwayat Pergerakan & Opname | — | FR-WH-01, FR-WH-03 | `stock:view` | ✅ |
| UC-W-09 | Muat Van H-1 (Van Loading) | UC-08 | FR-TRIP-02 | `van_loading:create` | ✅ |
| UC-W-10 | Opname Van Akhir Trip | — | FR-WH-03 | `stock:opname` | ✅ |
| UC-W-11 | Kembalikan Sisa Stok Van ke Gudang | — | FR-TRIP-03 | `stock:movement` | ✅ |
| UC-W-12 | Kirim Cargo ke Titik Rute | UC-09 | FR-CARGO-01 | `cargo:create` | ✅ |
| UC-W-13 | Tanggapi Permintaan Top-up | — | FR-TOPUP-02 | `topup:fulfill` | ✅ |

> **Diperbarui 13 Agu 2026 — peran gudang LENGKAP, 12 dari 13 use case ✅.** Lima layar
> lahir hari itu: `/warehouse/dashboard`, `/warehouse/stock/movements`,
> `/warehouse/stock/opnames`, `/warehouse/production-batches`, dan
> `/warehouse/stock/balances`. Sebelum 12 Agu peran ini tidak punya satu pun layar — staf
> gudang login lalu tidak menemukan apa pun.
>
> **UC-W-06 & UC-W-10 melunasi kebuntuan yang nyata** (TECH_DEBT T-17): sebelumnya van
> yang sudah dimuat tak bisa dikosongkan lewat UI mana pun, sehingga `POST /trips/{id}/close`
> menolak selamanya dan alur trip buntu di langkah terakhirnya. UC-W-11 (mengembalikan
> sisa van ke gudang) dilayani layar mutasi yang sama.
>
> **UC-W-08 DIHAPUS**, bukan diturunkan statusnya: gudang tidak punya layar master data
> dan tidak akan punya. Izinnya ikut dicabut di V003 §9.2 (`product:create/update`,
> `category:create/update`, `outlet:create/update`) dan PRD FR-MD-02 diamandemen jadi
> Owner-saja. Yang TETAP dipegang gudang adalah seluruh `*:read` — panel mutasi, opname,
> batch, dan trip mencari produk serta menampilkan nama lokasi/outlet; tanpa baca, layar
> gudang yang sudah jadi akan mati.
>
> Catatan yang berlaku untuk kelima layar baru: dibangun **tanpa route mock** — hanya
> berjalan dengan `API_BASE_URL` terisi (keputusan 13 Agu 2026, lihat `CLAUDE.md`).

### 4.4 UC-S — Sales Staff (23)

| ID | Nama | Ref | FR | Permission | Status |
|---|---|---|---|---|---|
| UC-S-01 | Lihat Katalog Produk & Harga Outlet | — | FR-OFFLINE-01 | `product:read` | ✅ |
| UC-S-02 | Tarik Data Sinkronisasi (Pull) | — | FR-OFFLINE-02 | (terautentikasi) | ✅ |
| UC-S-03 | Bekerja Offline & Kirim Antrian Outbox | — | FR-OFFLINE-03, FR-OFFLINE-04 | (per endpoint) | 🟡 |
| UC-S-04 | Lihat Dashboard Sales | UC-02 | FR-DASH-03 |   `dashboard:view_sales` | ✅ |
| UC-S-05 | Daftarkan Outlet Baru dari Lapangan | — | FR-MD-04 | `outlet:create` | 🟡 |
| UC-S-06 | Check-in Outlet (+ hasil kunjungan) | UC-13 | FR-ACT-01a, FR-ACT-01d | `activity:create` | ⏳ |
| UC-S-07 | Unggah Foto Bukti Kunjungan | — | FR-ACT-02 | `activity:create` | ⏳ |
| UC-S-08 | Batalkan Kunjungan (catatan keliru) | UC-22 | FR-ACT-03 | `activity:cancel` | ⏳ |
| UC-S-09 | Balance Stock + Auto-Invoice | UC-15 | FR-BAL-* | `balance_stock:create` | ⏳ |
| UC-S-10 | Stock In Slip (Konsinyasi / Langsung) | UC-14 | FR-SALES-01…04 | `quotation:create` | ⏳ |
| UC-S-11 | Terima Pembayaran Multi-Invoice | UC-18 | FR-PAY-* | `receipt:create` | ⏳ |
| UC-S-12 | Tukar Barang (Swap) | — | FR-SWAP-01 | `quotation:create` | ⏳ |
| UC-S-14 | Checkout Kunjungan + FOC | — | FR-CHK-*, FR-FOC-* | `activity:create` / `walk_in_sale:create` | ✅ |
| UC-S-15 | Walk-in Sale | UC-17 | FR-SALES-06 | `walk_in_sale:create` | ⏳ |
| UC-S-16 | Catat Biaya Trip | UC-20 | FR-EXP-* | `expense:create` (baca: `expense:read`) | ✅ |
| UC-S-17 | Ajukan Permintaan Top-up | — | FR-TOPUP-01 | `topup:create` | ✅ |
| UC-S-18 | Ambil Cargo di Loket | UC-16 | FR-CARGO-02 | `cargo:pickup` (baca: `cargo:read_own`) | ✅ |
| UC-S-19 | Titip Barang | — | FR-CARGO-03 | `titip:create` (baca: `titip:read`) | ✅ |
| UC-S-20 | Ambil Barang Titipan | — | FR-CARGO-04 | `titip:pickup` | ✅ |
| UC-S-21 | Cetak Struk Thermal | UC-21 | FR-PRINT-* | — (lokal, tanpa server) | ⏳ |
| UC-S-22 | Lihat Piutang & Invoice Outlet | — | FR-AR-01 | `invoice:read` | 🟡 |
| UC-S-23 | Lihat Sisa Muatan Van | — | FR-WH-02 | `stock:view` | ✅ |
| UC-S-24 | Lihat Trip yang Sedang Berjalan | — | FR-TRIP-* | `trip:read_own` | ✅ |

> **Disamakan dengan kenyataan 21 Agu 2026.** Tujuh baris di tabel ini tertinggal di
> belakang kodenya: UC-S-16, UC-S-17, UC-S-19, dan UC-S-20 sudah selesai sejak **13 Agu
> 2026**, UC-S-18 selesai hari itu juga (dan pencatatan selisih terima menyusul 21 Agu),
> UC-S-23 selesai **19–21 Agu 2026**, dan UC-S-24 sama sekali belum terdaftar meski
> layarnya jalan sejak 13 Agu. Blok rincinya di §8 sudah menyebut "SELESAI" sejak awal —
> yang salah tabel ringkasannya, dan tabel ringkasan itulah yang dibaca lebih dulu.
>
> **Yang MASIH belum di sisi sales, dan sebabnya berbeda-beda:** UC-S-06…S-15 menunggu
> sisi tulis modul penjualan (TECH_DEBT T-2) — bukan menunggu layar; UC-S-05 dan UC-S-22
> menunggu LAYARNYA (backend & cache-nya sudah ada); UC-S-21 menunggu jalur cetak yang
> belum ada sama sekali di aplikasi. UC-S-03 tetap 🟡 karena entity outbox untuk dokumen
> penjualan baru bisa ditambahkan setelah T-2.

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
| **Alternative Flow A — Per role** | Owner menerima `OUTLET_PENDING`, `OVERDUE_RECEIVABLE`, `LOW_STOCK` (`REFUND_PENDING` dicabut 14 Agu 2026). Gudang menerima `LOW_STOCK` & `TOPUP_PENDING`. Sales menerima `TRIP_SYNC_ERROR` miliknya sendiri. |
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
| **Alternative Flow B — Hapus** | Soft delete lewat dialog konsekuensi. **Ditahan bila outlet masih berutang (E3) atau masih jadi perhentian trip berjalan (E4)** — dua syarat terpisah, diperiksa berurutan: uang dulu, baru jadwal. |
| **Exception E3 — Outlet masih punya piutang** | **422 `OUTLET_HAS_OUTSTANDING_RECEIVABLE`** (14 Agu 2026). Sebabnya lahir dari UC-O-20: hapus outlet adalah SOFT delete sehingga `sales.invoices` tidak ikut tersentuh, tetapi barisnya disembunyikan `@SQLRestriction` dari `OutletClient` — tagihannya lalu nongkrong di `/owner/receivables` sebagai baris tanpa nama yang tak bisa dikenali maupun ditutup. Hanya invoice `UNPAID`/`PARTIAL` yang menahan; `PAID`/`VOID` adalah riwayat, dan menahan penghapusan selamanya karena outlet pernah bertransaksi membuat outlet lama menumpuk tanpa cara membersihkannya. Baris ini dulu menutup dengan "trip aktif sengaja TIDAK ikut menahan" — sudah tidak berlaku sejak 15 Agu 2026, lihat E4. |
| **Exception E4 — Outlet masih jadi perhentian trip berjalan** | **422 `OUTLET_HAS_ACTIVE_TRIP`** (15 Agu 2026). Guard KEDUA di jalur hapus yang sama, dan ia perlu justru karena E3 tidak cukup: outlet yang selalu bayar tunai punya piutang nol, jadi E3 meloloskannya — termasuk di tengah trip yang sedang berjalan. Akibatnya sejenis tapi merusak hal lain: hapusnya SOFT, jadi perhentian di rute yang sedang disusuri sales kehilangan namanya di tengah jalan. Yang menahan hanya trip `PLANNED`/`IN_PROGRESS`, arti "aktif" yang sama persis dengan guard hapus rute; `CLOSED` adalah riwayat dan tidak menahan, dengan argumen yang sama seperti invoice `PAID`/`VOID` di E3. **Kode terpisah dari E3, bukan digabung**, karena langkah pemulihannya berbeda: yang satu menuntut pengguna melunasi tagihan, yang ini justru hilang sendiri tanpa pengguna berbuat apa pun begitu tripnya ditutup — satu kode untuk dua sebab membuat layar hanya bisa menyalin kalimat server alih-alih mengarahkan. Guard-nya dirakit di `snack-master` lewat `master.route_outlets` + `TripClient.countActiveByRouteIds`; arah sebaliknya buntu karena modul trip tak menyimpan satu pun `outlet_id` (API_CONTRACT §4.5). |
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
| **Status** | 🟡 SEBAGIAN — **backend lengkap & ber-test, LAYARNYA belum ada** (TECH_DEBT T-8). Sengaja BUKAN bagian `/owner/users`: 40+ izin × 3 peran, dan pola drafnya lebih dekat ke `owner/pricing/[id]` (tahan perubahan lalu kirim sekali) daripada ke daftar pengguna; bila digarap, buat `/owner/roles` terpisah. Mode mock **sengaja** tidak mendukung `PUT` — lihat `mock-store.ts`. Ini satu-satunya sisa "backend siap, layar belum" di sisi web |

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
| **Pre-condition** | (1) Owner punya `trip:create`. (2) Rute sudah punya susunan outlet (UC-O-11). (3) Ada lokasi stok bertipe `VAN` — dipilih dari `GET /stock/locations?type=VAN` (§5.5), endpoint yang sebelumnya tidak ada sama sekali sehingga form ini mustahil diselesaikan. |
| **Post-condition** | (1) Trip tercatat berstatus `PLANNED`. (2) Ia menjadi sasaran van loading gudang (UC-W-09). |
| **Main Flow** | 1. Owner membuka Trip → Tambah.<br/>2. Memilih rute, sales, lokasi van, rencana tanggal berangkat & pulang.<br/>3. `POST /trips` → trip `PLANNED`. |
| **Alternative Flow A — Trip berjalan** | Status menjadi `IN_PROGRESS` **bukan** oleh owner, melainkan sebagai akibat van loading gudang. Trip yang "berjalan" tanpa muatan tidak berarti apa-apa. |
| **Exception E1 — Sales sudah punya trip `IN_PROGRESS`** | Ditolak: satu sales satu trip aktif. Van dimuat dari nol tiap trip, jadi dua trip aktif membuat isi van tak bisa ditelusuri ke salah satunya. |
| **Exception E2 — Rute tanpa outlet** | **400 `VALIDATION_FAILED`**. |
| **Permission** | **Tulis** `trip:create` — OWNER saja (seed V003; PDD lama menulis "Owner/Warehouse"). **Baca** `trip:read` — OWNER + WAREHOUSE_STAFF sejak V003 §9.11, sebab gudang harus bisa memilih trip mana yang mau dimuat vannya |
| **Endpoint** | `POST /trips` (`trip:create`), `GET /trips` & `GET /trips/{id}` (`trip:read`) (§6.1) |
| **Status** | ✅ TERSEDIA (12 Agu 2026) — layar `/owner/trips` + `/owner/trips/{id}` |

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
| **Main Flow** | 1. Owner membuka trip yang hendak ditutup.<br/>2. Sistem menghitung setoran seharusnya = Σ penjualan tunai − Σ biaya trip.<br/>3. Owner memasukkan `cashDeposited` — uang fisik yang benar-benar diterima.<br/>4. Sistem menampilkan selisihnya.<br/>5. `POST /trips/{id}/close` → `TripClosure` + status `CLOSED`. |
| **Alternative Flow A — Titip barang masih terbuka** | Titip yang belum diambil **bertahan melewati** penutupan trip; ia bukan penghalang. Titip memang lintas-trip (UC-S-19). |
| **Alternative Flow B — Piutang masih ada** | Bukan penghalang: piutang melekat pada outlet, bukan pada trip. |
| **Exception E1 — Saldo van belum nol** | Ditolak. Trip yang ditutup dengan van berisi membuat stok itu tak terhitung di mana pun. |
| **Exception E2 — Trip sudah `CLOSED`** | **422 `TRIP_NOT_ACTIVE`**. |
| **Permission** | `trip:close` — **OWNER saja** |
| **Endpoint** | `POST /trips/{id}/close` (§6.1) |
| **Status** | ✅ TERSEDIA (12 Agu 2026) — dialog konsekuensi di `/owner/trips` & `/owner/trips/{id}`, menyebut selisih SEBELUM dikirim. Rumus setoran `Σ tunai − Σ biaya`: refund dikeluarkan dari cakupan 12 Agu 2026 lalu dicabut seluruhnya 14 Agu 2026 |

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
| **Permission** | `trip:read` (bukan `trip:create` — ini murni baca; baris lama keliru) |
| **Endpoint** | `GET /trips/{id}/live-monitor` — **BELUM ADA** |

> **Terbelah dua, dan bagian (a) SELESAI 14 Agu 2026.** Use case ini menggabungkan dua hal
> yang kesiapannya jauh berbeda; menyatukannya membuat keduanya sama-sama tertunda.
>
> **(a) Lini masa & detail KUNJUNGAN per trip — ✅ SELESAI.** Tiga permukaan:
> kartu ringkas di `/owner/trips/[id]` (5 baris + tautan), halaman daftar
> `/owner/trips/[id]/activities`, dan halaman detail
> `/owner/trips/[id]/activities/[activityId]`.
>
> Halaman detailnya **dipecah per DOKUMEN (14 Agu 2026)**, berurutan mengikuti urutan
> kejadiannya — membacanya dari atas ke bawah adalah membaca riwayat kunjungan itu:
>
> | Kartu | Isinya | Endpoint |
> |---|---|---|
> | **Serah-terima barang** | quotation + baris produknya; `PENDING` = konsinyasi, `SUCCESS` = terjual langsung | `GET /quotations?activityId=` |
> | **Tagihan** | invoice penuh + baris produk, `paidAmount`, `outstandingAmount`, jatuh tempo | `GET /invoices?activityId=` |
> | **Pembayaran diterima** | kuitansi + **seluruh alokasinya** (invoice mana saja yang ditutup, berapa) | `GET /receipts?invoiceId=` |
> | **Barang gratis (FOC)** | pemberian cuma-cuma + alasannya; nilainya BUKAN pendapatan | `GET /foc-transactions?activityId=` |
>
> Masing-masing di `Suspense` terpisah: kegagalan satu kartu tidak menjatuhkan yang lain.
>
> **Kartu kuitansi adalah yang paling mudah salah dirakit**, dan sebabnya struktural:
> `sales.receipts` sengaja TIDAK punya `activity_id` (§8.5) — satu kuitansi boleh menutup
> beberapa invoice dari kunjungan yang berbeda, jadi ia tak punya satu kunjungan pun untuk
> ditunjuk. Tautannya karena itu tidak langsung: `activity → quotation → invoice → alokasi
> → receipt`. Layar harus mengambil invoice-nya dulu baru bisa bertanya, lalu **membuang
> kuitansi kembar** (satu kuitansi bisa terjaring dua kali bila ia menutup dua invoice dari
> kunjungan yang sama), dan **merender SELURUH alokasinya** — bukan baris pertama saja,
> sebab yang disembunyikan justru ke mana sisa uangnya pergi.
>
> Lima hal dibuka backend untuk ini: `GET /activities/{id}`, `GET /quotations`,
> **`GET /receipts`** (lingkup wajib, 14 Agu 2026), filter **`activityId` pada
> `/invoices`**, dan **penautan `quotations.activity_id`** — kolomnya ada sejak V011,
> dan sejak `POST /quotations` mendarat (22 Agu 2026) ia diisi dokumen yang benar-benar
> dibuat sales. Seed V012 yang dulu mengisinya DIHAPUS 23 Agu 2026.
>
> **(b) Posisi GPS di peta + penyegaran berkala — masih ⏳.** Butuh
> `GET /trips/{id}/live-monitor` yang belum ada di API_CONTRACT mana pun (TECH_DEBT T-12).
> Koordinat check-in SUDAH dipajang sebagai angka di halaman detail; yang belum adalah
> petanya dan penyegaran otomatis. Karena itu status use case ini 🟡, bukan ✅.
>
> **Yang TIDAK ikut dan sebabnya:** foto bukti hanya DICACAH, tidak dirender — backend
> belum punya penyimpanan berkas sama sekali (T-13), sehingga `photoUrl` menunjuk host yang
> tak pernah ada. Sisi TULIS seluruh dokumen ini juga belum ada (T-2): yang terbaca di layar
> adalah data seed, dan dokumen BARU belum bisa lahir lewat sistem mana pun.

#### UC-O-20: Pantau Piutang & Umur Utang

| Atribut | Nilai |
|---|---|
| **ID** | UC-O-20 |
| **Nama** | Pantau Piutang & Umur Utang |
| **Aktor Primer** | Owner |
| **Tujuan** | Mengetahui siapa berutang berapa dan sejak kapan, agar penagihan bisa diarahkan. |
| **Pre-condition** | Owner punya `invoice:read`. |
| **Post-condition** | Murni baca. |
| **Main Flow** | 1. Owner membuka Piutang.<br/>2. Server menghitung per outlet: jumlah invoice beredar, nilai beredar, jatuh tempo terlama, berapa hari lewat jatuh tempo, statusnya, dan **sebaran umur utang** dalam empat bucket (FR-AR-04). (Saldo kredit & piutang bersih **dicabut 14 Agu 2026** bersama refund — tanpa kredit, piutang bersih selalu sama dengan nilai beredar.)<br/>3. Daftar diurutkan menurut yang paling mendesak: **jatuh tempo terlama di puncak**.<br/>4. Owner membuka satu baris → daftar invoice yang masih beredar di outlet itu. |
| **Alternative Flow A — Ambang `OVERDUE`** | 30 hari sejak jatuh tempo. Aturannya ada di `ReceivableRepository` (server), bukan di layar — angka agregat selalu dari backend, termasuk `daysOverdue`: jam browser bisa berbeda dari jam server, dan yang memutuskan sebuah baris `OVERDUE` adalah server. |
| **Alternative Flow B — Umur utang** | Bucket 0–30 / 31–60 / 61–90 / >90 dihitung sejak `invoices.issued_at` (FR-AR-04), BUKAN sejak jatuh tempo. Σ keempat bucket = nilai beredar. Rekap se-perusahaan datang bersama daftarnya dalam satu amplop `{ content, summary }` dan MENGIKUTI saringan yang aktif — layar dilarang menjumlahkan ulang baris halaman berjalan. |
| **Alternative Flow C — Saringan** | Status, outlet (Combobox cari-di-server), bucket umur, dan `dueBefore` — seluruhnya di URL. Cari-berdasarkan-NAMA-outlet TIDAK ada dan tidak bisa ada: nama outlet hidup di schema `master` dan diambil per halaman lewat `OutletClient`, bukan kolom yang bisa disaring di schema `sales`. |
| **Exception E1 — Outlet tanpa piutang** | Tidak ditampilkan sebagai baris bernilai nol; daftar ini adalah daftar pekerjaan. Akibatnya `PAID` mustahil muncul di §13.1a — berbeda dari §13.1 yang justru wajib bisa membalasnya. Layar kosong karena itu WAJIB menjelaskan bahwa kosong berarti tidak ada piutang, bukan gagal memuat. |
| **Exception E2 — Walk-in** | Tidak pernah menjadi baris. Penjualan ke konsumen akhir berjalan quotation → invoice → receipt sekali jalan sehingga tak berutang; baris ber-`outletId` null adalah baris yang tak bisa ditagih siapa pun. KPI "Total Piutang" §14.1 karena itu tidak diubah. |
| **Permission** | `invoice:read` |
| **Endpoint** | `GET /receivables/aging` (§13.1a) ✅ · `GET /receivables?outletId=` (§13.1) ✅ · `GET /invoices?outletId=&status=` (§8.4) ✅. `GET /receivables/{outletId}/invoices` (§13.2) **sengaja tidak dibuat** — ia jalur baca invoice kedua yang aturannya bisa menyimpang dari `/invoices`. |
| **Status** | ✅ TERSEDIA — layar `/owner/receivables` + detail `/owner/receivables/[outletId]` selesai 14 Agu 2026. Melunasi bagian `/receivables` dari TECH_DEBT T-4. |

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
| **Status** | ✅ TERSEDIA — layar `/owner/forecast` selesai 12 Agu 2026 (pemilih periode 30/60/90 + saringan urgency, keduanya di URL; sentinel `estimatedDaysCover: 999` diterjemahkan jadi "belum ada penjualan") |

#### UC-O-22: Lihat Laporan FOC

| Atribut | Nilai |
|---|---|
| **ID** | UC-O-22 |
| **Nama** | Lihat Laporan FOC |
| **Aktor Primer** | Owner |
| **Tujuan** | Mengendalikan barang yang diberikan cuma-cuma (sampel, promo, bonus, kompensasi keluhan) agar tidak berlebihan. |
| **Pre-condition** | Owner punya `report:export` (membuka halaman) **dan** `activity:read` (membaca datanya). |
| **Post-condition** | Murni baca. |
| **Main Flow** | 1. Owner membuka Laporan → bagian FOC.<br/>2. Menyaring periode (baku **30 hari terakhir**) dan alasan.<br/>3. Baris KPI menampilkan total nilai, jumlah transaksi, dan rincian per alasan — seluruhnya dari `summary` server, bukan dijumlahkan layar.<br/>4. Tiap baris menampilkan dokumen, outlet, pemberi, barang, nilainya, alasan, dan jumlah foto bukti. |
| **Alternative Flow A — FOC walk-in** | `outletId` null, `recipientName` terisi. Barisnya dilabeli "walk-in", bukan ditampilkan sebagai outlet kosong. Ia TETAP punya `activityId`: sejak `kind = WALK_IN` menjadi sebuah activity, yang hilang hanya outletnya. |
| **Alternative Flow B — Alasan yang tak terpakai** | `summary.byReason` PARSIAL. Alasan yang tak muncul TIDAK dirender sebagai "Rp 0" — itu memberi kesan pernah ada padahal tidak. |
| **Exception E1 — FOC tanpa foto** | Tidak mungkin ada: server menolaknya di sisi pembuatan (**400 `FOC_PHOTO_REQUIRED`**). |
| **Exception E2 — Tanpa `activity:read`** | Bagian FOC **dihilangkan dari halaman**, bukan dikosongkan — bagian permanen kosong terbaca rusak sekaligus mengiklankan angka yang bukan hak pengguna itu. |
| **Permission** | halaman `report:export`; data `activity:read` |
| **Endpoint** | `GET /foc-transactions` (§10.A.2) ✅ |
| **Status** | ✅ TERSEDIA (14 Agu 2026) |

> **Dua hal yang membedakannya dari laporan lain, dan keduanya disengaja.**
>
> **(a) Endpointnya boleh dipanggil TANPA lingkup.** `/invoices`, `/activities`, dan
> `/quotations` semuanya mewajibkan `outletId` ATAU `tripId`; `/foc-transactions` tidak.
> Ketiganya adalah lensa per-outlet/per-trip, sedangkan ini laporan — "berapa banyak
> barang gratis keluar bulan ini" memang pertanyaan se-perusahaan, dan mewajibkan lingkup
> membuatnya mustahil tanpa menyebut trip satu per satu.
>
> **(b) Izin halaman ≠ izin data.** Halaman `/owner/reports` dijaga `report:export`
> sementara datanya `activity:read`. Yang TIDAK dilakukan: melonggarkan gate halaman agar
> cocok. Gate menu yang lebih longgar daripada gate endpoint hanya memindahkan penolakan
> dari tempat yang bisa dijelaskan (menu tersembunyi / `/403`) ke tempat yang tidak (panel
> gagal-muat di dalam layar).
>
> **Catatan sejarah — kenapa dulu tertahan.** Sampai 13 Agu 2026 UC ini bertanda ⏳ dengan
> alasan "datanya belum bisa lahir": FOC terbit lewat **checkout kunjungan** (§10.A.1),
> yaitu sisi TULIS modul penjualan yang belum ada (TECH_DEBT T-2), sehingga
> `sales.foc_transactions` berisi 0 baris dan tak ada satu pun controller FOC. Yang
> berubah 14 Agu 2026 adalah **sisi BACA-nya dibuka** (`GET /foc-transactions`) dan seed
> seed V012 mengisi baris contohnya — tetapi seed itu DIHAPUS 23 Agu 2026, jadi tabelnya
> kembali kosong. Sisi TULIS-nya TETAP belum ada: FOC baru hanya bisa lahir begitu
> `POST /checkout` dibuat, dan sampai saat itu laporan ini memang tidak punya apa pun
> untuk dibaca.
> Foto buktinya juga masih dicacah, tidak dirender: belum ada infrastruktur berkas sama
> sekali (TECH_DEBT T-13), dan `photoUrl` seed menunjuk host yang tak pernah ada.

#### UC-O-23: Lihat Performance per Sales

| Atribut | Nilai |
|---|---|
| **ID** | UC-O-23 |
| **Nama** | Lihat Performance per Sales |
| **Aktor Primer** | Owner |
| **Tujuan** | Menilai sales secara berkala dengan beberapa KPI sekaligus, sebagai dasar insentif. |
| **Main Flow** | 1. Owner memilih periode (hari ini / minggu ini / bulan ini / rentang sendiri).<br/>2. Server merakit per sales: nilai penjualan, jumlah invoice, outlet dikunjungi, nilai FOC, biaya trip, margin, rata-rata durasi kunjungan, piutang beredar.<br/>3. Ditampilkan sebagai peringkat, dapat diurut per KPI, dengan grafik lima teratas di atasnya. |
| **Alternative Flow A — Sales yang baru bergabung** | **DICABUT 15 Agu 2026.** Satu-satunya tanggal yang dimiliki sistem adalah `auth.users.created_at` — tanggal AKUN dibuat, bukan tanggal orangnya bergabung; seluruh akun seed lahir pada detik yang sama saat migrasi berjalan. Menandai berdasarkan itu akan menandai orang yang salah, dan penandaan yang salah lebih buruk daripada tidak ada penandaan. Bila kelak dikerjakan, yang dibutuhkan lebih dulu adalah kolom tanggal bergabung yang sungguhan, bukan layarnya. |
| **Alternative Flow B — Sales tanpa satu pun trip** | Tetap muncul sebagai baris bernilai nol, bukan dihilangkan. Ini daftar ORANG, bukan daftar pekerjaan (berbeda dari UC-O-20): yang dicari owner saat menilai justru siapa yang tidak bergerak, dan baris yang hilang tak bisa dibedakan dari orang yang tidak ada. |
| **Exception E1 — Angka yang masih nol** | `expenseTotal` dan karenanya `marginTrip` bernilai nol sampai pencatatan biaya perjalanan ada (T-2, dan `trip_expenses` belum punya baris seed). Layar MENYEBUTKAN sebabnya, dan keterangan itu hilang sendiri begitu salah satu angka terisi — kartu yang diam saat nol terbaca sama persis dengan kartu yang rusak. |
| **Permission** | `performance:view` |
| **Endpoint** | `GET /performance/sales` (§14.5) + `GET /performance/sales/{userId}` (§14.6) — **TERSEDIA (15 Agu 2026)** |
| **Layar** | `/owner/performance` + `/owner/performance/{userId}` |
| **Status** | ✅ TERSEDIA (15 Agu 2026) — endpoint + layar dibuat bersamaan. Daftarnya **tidak berpaginasi** (satu-satunya di repo: peringkat yang terpotong halaman bukan peringkat) dan urutannya ditetapkan SERVER lewat `?sortBy=&order=`, supaya grafik lima teratas dan lima baris teratas tabel mustahil berselisih |

> **Sebuah dokumen milik sales PEMILIK TRIP-nya**, bukan milik pembuatnya. `invoices` punya
> `created_by_user_id` dan `foc_transactions` punya `given_by_user_id`, tetapi memakai
> keduanya berarti dua definisi "sales" hidup berdampingan di satu layar penilaian —
> sementara biaya perjalanan tidak punya pilihan lain sama sekali (`trip_expenses` hanya
> tahu `trip_id`). Satu definisi untuk seluruh kolom, dan definisi itu `trip.trips.sales_user_id`.
>
> **Foto outlet (FR-PERF-03) sengaja tidak ada.** Backend belum punya satu pun jalur
> penyimpanan berkas (TECH_DEBT T-13), jadi setiap field foto akan dijamin kosong.
> Halaman rinciannya menyebutkan itu alih-alih memajang galeri kosong yang terbaca sebagai
> gagal muat — keputusan yang sama dengan layar biaya di mobile (T-17).
>
> **Ekspor (tombol di wireframe OWNER_FLOW §F-18) tidak dibuat**: ia milik UC-O-26 yang
> belum ada, dan tombol yang tidak melakukan apa-apa lebih buruk daripada tombol yang
> belum muncul.

#### UC-O-24: Lihat Audit Log

| Atribut | Nilai |
|---|---|
| **ID** | UC-O-24 |
| **Nama** | Lihat Audit Log |
| **Aktor Primer** | Owner |
| **Tujuan** | Menelusuri siapa mengubah apa dan kapan, untuk akuntabilitas dan penyelesaian sengketa. |
| **Pre-condition** | Owner punya `audit_log:view`. |
| **Main Flow** | 1. Owner membuka Audit Log.<br/>2. Menyaring per entitas, pengguna, dan rentang tanggal.<br/>3. Tiap baris menampilkan nilai **sebelum** dan **sesudah**. |
| **Alternative Flow A — Cakupan** | Hanya data sensitif yang dicatat: outlet, harga, receipt, pengguna. Mencatat segalanya membuat log ini tak terbaca dan berat. |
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
| **Endpoint** | `POST /receipts/{id}/void` (§8.8) — **TERSEDIA (15 Agu 2026)** |
| **Status** | ✅ TERSEDIA — backend + layar. Dijangkau dari kartu "Riwayat pembayaran" di `/owner/receivables/[outletId]`; baris `VOID` tetap dipajang dan ditandai, sebab jejak bahwa uang pernah dicatat lalu dibatalkan justru bagian yang harus bertahan. |

#### UC-O-29: Catat Pembayaran Masuk Rekening Owner

| Atribut | Nilai |
|---|---|
| **ID** | UC-O-29 |
| **Nama** | Catat Pembayaran Masuk Rekening Owner |
| **Aktor Primer** | Owner |
| **Tujuan** | Menutup piutang outlet yang melunasi **langsung ke owner** — tanpa sales, tanpa trip. |
| **Trigger** | Keadaan nyata yang melahirkannya: **~2 bulan tanpa satu pun trip** (musibah), sementara outlet tetap melunasi tagihannya lewat transfer ke rekening owner. |
| **Pre-condition** | (1) Owner punya `receipt:create_office`. (2) Outlet punya invoice `UNPAID`/`PARTIAL`. |
| **Post-condition** | (1) Kuitansi lahir dengan **`trip_id` NULL**. (2) Uangnya dialokasikan **FIFO oldest-first** ke invoice terpilih. (3) `invoices.paidAmount` naik dan statusnya diperbarui (`UNPAID` → `PARTIAL` → `PAID`). (4) Piutang outlet di UC-O-20 menyusut seketika. |
| **Main Flow** | 1. Owner membuka `/owner/receivables/[outletId]`.<br/>2. Mencentang invoice yang hendak dilunasi dari daftar tagihan beredar yang sedang dilihatnya.<br/>3. Menekan Catat pembayaran → memilih metode (tunai / transfer / keduanya), mengisi nominal, nomor referensi, catatan.<br/>4. Dialog menyebut **Σ sisa tagihan terpilih** dan perkiraan invoice mana yang akan tertutup, SEBELUM dikirim.<br/>5. `POST /receipts/office`.<br/>6. Server mengalokasikan dan memperbarui status invoice dalam satu transaksi. |
| **Alternative Flow A — Kenapa `trip_id` NULL, bukan trip semu** | Uang ini tak pernah lewat tangan sales. Menempelkannya ke trip mana pun membuat sales itu tampak kurang setor sebesar uang yang tidak pernah ia pegang. NULL berarti "tidak lahir dari trip", dan rekonsiliasi trip otomatis tetap benar: `sumByTrips` memakai `where r.tripId in :tripIds`, dan baris NULL tak pernah cocok dengan `IN` apa pun. |
| **Alternative Flow B — Kenapa endpoint TERSENDIRI** | `POST /receipts` (§8.5, jalur sales lapangan) tetap MEWAJIBKAN `tripId`. Menjadikannya opsional agar satu endpoint melayani keduanya berarti entri outbox sales yang kehilangan `tripId` diterima diam-diam sebagai kuitansi kantor — uangnya hilang dari rekonsiliasi setoran trip, tanpa satu pun galat. |
| **Alternative Flow C — Tanpa bukti unggahan** | §8.5 mewajibkan ≥1 berkas bukti bila `transferAmount > 0`, tetapi backend belum punya penyimpanan berkas sama sekali (TECH_DEBT T-13). Jalur ini karena itu menuntut **`transferRef`** dan layarnya **tidak menampilkan tombol unggah** — menawarkannya membuat owner mengira sudah menyimpan bukti yang tak pernah terkirim. `transferRef` adalah satu-satunya jejak yang bisa dijanjikan hari ini. |
| **Alternative Flow D — Tunai kantor tidak masuk KPI kas** | `sumCashAmount` (KPI "Kas Belum Disetor", §14.1) menyaring `trip_id IS NOT NULL`. Kas yang diterima owner di kantor **sudah** di tangan owner; menghitungnya sebagai "belum disetor" membuat owner menagih setoran pada dirinya sendiri. Saringan `status = 'ACTIVE'` ditambahkan bersamaan (melunasi utang T-15). |
| **Exception E1 — Kelebihan bayar** | Total melebihi Σ sisa tagihan terpilih → **400 `VALIDATION_FAILED`**. Kelebihannya TIDAK disimpan sebagai saldo: `customer_credit_balances` dicabut 14 Agu 2026 bersama refund, dan sistem ini tak mengenal deposit. |
| **Exception E2 — Transfer tanpa nomor referensi** | **400 `VALIDATION_FAILED`**. Ditolak berlapis: `officeReceiptCreateSchema` di klien (termasuk nomor referensi yang isinya hanya spasi), service di server, dan CHECK di DDL. |
| **Exception E3 — Invoice bukan milik outlet, atau sudah lunas/batal** | **400 `VALIDATION_FAILED`** / **422 `INVOICE_ALREADY_PAID`**. Hanya `UNPAID`/`PARTIAL` yang boleh dibayar. |
| **Exception E4 — Invoice walk-in** | Tidak terjangkau jalur ini: `outlet_id` NULL sehingga tak pernah cocok dengan `outletId` mana pun. Memang bukan kasusnya — penjualan walk-in dibayar tunai di tempat dan tak pernah menjadi piutang. |
| **Exception E5 — Salah catat** | Dikoreksi lewat **UC-O-28** (`POST /receipts/{id}/void`), bukan dengan menghapus baris. |
| **Permission** | `receipt:create_office` — **OWNER saja.** Sengaja BUKAN `receipt:create`, yang ikut dipegang SALES_STAFF lewat sapuan `p.resource IN (…,'receipt')` di V003: sales tidak boleh mencatat uang yang masuk rekening owner — uang itu tak pernah lewat tangannya dan tak masuk rekonsiliasi setorannya. Izinnya dikecualikan eksplisit dari sapuan itu, pola yang sama dengan `receipt:void`. |
| **Endpoint** | `POST /receipts/office` (§8.5a) — **TERSEDIA (15 Agu 2026)** |
| **Status** | ✅ TERSEDIA — backend + layar (dialog di `/owner/receivables/[outletId]`). **Catatan jujur:** belum ada satu pun endpoint yang menerbitkan invoice (T-2 masih menyisakan `POST /quotations`, `/balance-stock`, `/checkout`), jadi jalur ini baru berguna atas invoice yang sudah ada di database. **Diperbarui 23 Agu 2026:** `POST /quotations` & `POST /balance-stock` sudah mendarat, jadi invoice kini lahir dari aplikasi; seed V012 dihapus dan tak ada lagi baris contoh. |

> **Kenapa use case ini ada.** Sebelumnya tabel `receipts` tidak punya status sama sekali:
> sekali tertulis ia permanen, sehingga receipt yang salah input **tidak punya jalan koreksi
> mana pun**. Memakai refund sebagai gantinya keliru — ia mengarang kejadian "pelanggan bayar
> lalu kami kembalikan" yang tak pernah terjadi. Refund sendiri dicabut seluruhnya
> 14 Agu 2026 — void receipt kini SATU-SATUNYA jalan koreksi uang masuk.
>
> **Kenapa Owner.** Pemisahan yang sama seperti top-up: sales mengajukan,
> owner memutuskan. Yang menentukan bukan sekadar simetri — void receipt **tidak menggerakkan
> stok**, jadi penyalahgunaannya tak tertangkap opname van, dan rekonsiliasi setoran pun buta
> terhadapnya sebab setoran-seharusnya ikut turun sebesar receipt yang di-void. Bandingkan
> dengan pembatalan walk-in (UC-S-08), yang mengembalikan barang ke van sehingga selisihnya
> **tertangkap** opname — itulah sebabnya yang satu boleh dilakukan sales sendiri dan yang
> lain tidak.

---

## 7. UC-W — Use Case Warehouse Staff

Perannya adalah **satu-satunya sumber masuknya barang** ke sistem (produksi) dan
satu-satunya yang boleh memindahkan stok antar lokasi secara manual. Di luar itu ia
**hanya membaca**: master data (produk, kategori, outlet) bukan wewenangnya.

> **SELURUH use case di bab ini ✅ sejak 13 Agu 2026.** Peran gudang lengkap 9/9 layar —
> yang PERTAMA di sistem ini tanpa satu pun `shared/ui/under-construction`. Sampai 12 Agu
> ia masih satu peran penuh yang bisa login lalu tidak menemukan apa pun.
>
> **UC-W-08 dihapus** di hari yang sama (bukan diturunkan statusnya): gudang tidak punya
> layar master data dan tidak akan punya, jadi izin `product/category/outlet:create/update`
> yang dipegangnya tak bisa dipakai dari mana pun. Izinnya dicabut di V003 §9.2 dan PRD
> FR-MD-02 diamandemen jadi Owner-saja. Bab ini karena itu berisi **12 use case**, bukan 13.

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
| **Status** | ✅ TERSEDIA (13 Agu 2026) — layar `/warehouse/dashboard`, layar PERTAMA yang dibangun **tanpa route mock**. Di atas ringkasannya ada **banner antrean** (top-up `PENDING` + trip `PLANNED` yang menunggu vannya dimuat) yang dirakit di lapisan `app` dari fitur lain — angkanya memang bukan bagian §14.2, dan `features/*` dilarang saling impor |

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
| **Status** | ✅ TERSEDIA (13 Agu 2026) — layar `/warehouse/production-batches`. Layar MENYEBUT efek sampingnya sebelum disimpan ("menambah stok baik sebanyak … di Gudang Utama"): staf yang mengira ini sekadar buku catatan tidak akan mengerti kenapa saldo berubah. Kode batch **diusulkan, bukan dipaksakan** (`SNJ-0813`) — backend menuntutnya terisi tetapi tidak menentukan bentuknya, dan isian kosong memaksa staf mengarang kode berbeda tiap hari padahal kode itulah yang dicocokkan ke fisik |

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
| **Status** | ✅ TERSEDIA (13 Agu 2026) — layar `/warehouse/stock/movements`. Formnya mengikuti **MAKSUD, bukan enum backend**: staf memilih "Pindah lokasi / Barang masuk / Penyesuaian tambah…", lalu hanya isian lokasi yang relevan yang muncul — sehingga kombinasi bertentangan (`IN` dengan hanya lokasi asal) tak bisa diketik. `refType` dikunci `MANUAL` dan tidak ditanyakan: sepuluh nilai lain menerbitkan dokumennya sendiri ber-`refId`, sedangkan jalur ini selalu ber-`refId` null, jadi memilihnya melahirkan baris riwayat yang mengaku berasal dari dokumen yang tak pernah ada |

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
| **Status** | ✅ TERSEDIA (13 Agu 2026) — layar `/warehouse/stock/balances`, **BACA-SAJA tanpa satu pun Server Action**: saldo adalah AKIBAT dari batch, muat van, penjualan, opname, dan mutasi, dan `StockMovementService` satu-satunya pintu perubahannya — tombol "ubah saldo" di sana akan jadi jalur mutasi kedua |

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
| **Status** | ✅ TERSEDIA (13 Agu 2026) — **bukan layar tersendiri**: bannernya didatangkan ke ATAS `/warehouse/stock/balances` (pola `/owner/outlets`). Daftar saldo diurut backend, bukan menurut kegentingan, jadi produk yang hampir habis bisa terkubur di halaman ketiga justru saat ia paling perlu dilihat. Tiga keadaan dibedakan: gagal dimuat tetap MENGAKU tidak tahu, kosong berarti semua di atas ambang |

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
| **Status** | ✅ TERSEDIA (13 Agu 2026) — layar `/warehouse/stock/opnames`. **Isian kosong BUKAN nol**: baris yang terlewat dihitung akan MENGHAPUS seluruh saldonya, jadi Simpan menolak selama masih ada baris kosong. Selisih dipajang lewat `computeOpnameDiscrepancies` di `@anekasnack/calc`, tidak dihitung ulang di layar |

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
| **Status** | ✅ TERSEDIA (13 Agu 2026) — riwayatnya hidup di dua layar yang sama dengan pencatatannya (`/warehouse/stock/movements` dan `/warehouse/stock/opnames`), bukan di layar "riwayat" tersendiri: yang dicari staf setelah mencatat adalah barisnya sendiri |

#### UC-W-09: Muat Van H-1 (Van Loading)

| Atribut | Nilai |
|---|---|
| **ID** | UC-W-09 |
| **Nama** | Muat Van H-1 |
| **Aktor Primer** | Warehouse Staff |
| **Aktor Sekunder** | Sales Staff (menyaksikan & menerima muatan) |
| **Tujuan** | Memindahkan stok dari gudang ke van sebelum trip berangkat, dengan daftar muat yang bisa dicocokkan. |
| **Trigger** | Ada trip berstatus `PLANNED`, biasanya H-1. |
| **Pre-condition** | (1) Punya `van_loading:create` + `trip:read` (V003 §9.11). (2) Trip `PLANNED` sudah dibuat owner (UC-O-16). (3) **Van kosong** — van dimuat dari nol tiap trip. |
| **Post-condition** | (1) `TripVanLoading` + itemnya tercatat. (2) Movement `TRANSFER` gudang → van, `refType = VAN_LOADING`, diagregasi per (produk, kondisi). (3) **Trip berubah menjadi `IN_PROGRESS`.** |
| **Main Flow** | 1. Staf membuka trip `PLANNED` → Muat Van.<br/>2. Menyusun daftar muat per bungkus: `packageLabel`, `packageType` (`KARDUS`/`PLASTIK`/`LOOSE`), produk, kondisi, jumlah, berat.<br/>3. Sales memeriksa fisiknya terhadap daftar.<br/>4. `POST /trips/{id}/van-loadings`.<br/>5. Server memindahkan stok dan menjalankan trip. |
| **Alternative Flow A — Kenapa per bungkus** | Yang dibongkar di lapangan adalah kardus dan plastik, bukan angka jumlah. Daftar muat yang berbicara dalam satuan bungkus bisa dicocokkan tanpa membuka semuanya. |
| **Exception E1 — Stok gudang tidak cukup** | **422 `STOCK_INSUFFICIENT`**; tidak ada yang berpindah sebagian. |
| **Exception E2 — Trip sudah `IN_PROGRESS`** | Ditolak. Penambahan stok di tengah trip adalah top-up (UC-W-13 / UC-S-17), bukan muat van. |
| **Permission** | `van_loading:create` — keluarga SENDIRI sejak V003 §9.11. Sebelumnya `stock:movement`, yang juga membuka `POST /stock/movements` (mutasi manual tanpa dokumen): "boleh memuat van" diam-diam berarti "boleh mengarang saldo stok" |
| **Endpoint** | `POST /trips/{id}/van-loadings` (§6.1) |
| **Status** | ✅ TERSEDIA (12 Agu 2026) — layar `/warehouse/trips/{id}/van-loadings` |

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
| **Status** | ✅ TERSEDIA (13 Agu 2026) — di layar `/warehouse/stock/opnames`: isian trip muncul **hanya bila lokasinya bertipe `VAN`**, dan pilihannya disaring lagi ke trip yang memakai van ITU (`vanLocationId`). Sebelum layar ini ada, van yang sudah dimuat tak bisa dikosongkan lewat UI mana pun, sehingga trip buntu di langkah terakhirnya (tutup trip menuntut saldo van nol) |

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
| **Status** | ✅ TERSEDIA (13 Agu 2026) — di layar `/warehouse/stock/movements`, lewat maksud "Pindah lokasi" (van → gudang) dan "Penyesuaian kurang" (hapus buku `SPOILED`). Bersama UC-W-10 inilah yang membuat trip bisa ditutup: sebelum kedua layar itu ada, van yang sudah dimuat tak bisa dikosongkan lewat UI mana pun |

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
| **Alternative Flow B — Melihat apa yang benar-benar diterima (21 Agu 2026)** | Halaman rincian `/warehouse/cargo/[id]` memajang packing list bersanding dengan jumlah terima per (produk, kondisi) berikut `variance`. **Empat keadaan dipisah, bukan tiga**: belum diambil · terima TAK TERCATAT · terima cocok · N selisih. Yang kedua dan ketiga sama-sama berarti "tak ada selisih yang terlihat", tetapi yang satu karena sudah dihitung dan yang satu karena tak pernah dihitung — dan gudang yang mencari barang hilang butuh persis pembedaan itu. Kiriman yang diambil sebelum `trip.cargo_pickup_items` ada masuk ke keadaan kedua (`receivedItems` **null**, bukan array kosong). |
| **Exception E1 — Stok tidak cukup** | **422 `STOCK_INSUFFICIENT`**. |
| **Exception E2 — Tidak ada status `ARRIVED`** | Disengaja: gudang tidak punya cara mengetahui kapan barang tiba. Statusnya langsung `PICKED_UP` saat sales mengambilnya (UC-S-18). |
| **Permission** | `cargo:create` (kirim), `cargo:read` (lihat semua) / `cargo:read_own` (sales, tersaring ke tripnya sendiri sejak 21 Agu 2026) |
| **Endpoint** | `POST /cargo/shipments`, `GET /cargo/shipments`, `GET /cargo/shipments/{id}` (§6.2) |
| **Status** | ✅ TERSEDIA (12 Agu 2026; rincian + selisih terima 21 Agu 2026) — layar `/warehouse/cargo` + `/warehouse/cargo/[id]`. Panel buat-cargo menerima `?topupRequestId=` dari kotak masuk dan menurunkan packing list-nya dari permintaan itu, tetap dapat disunting. Rincian dibuat sebagai HALAMAN, bukan panel `?shipment=`: bentuk lama membacanya dari respons daftar yang kebetulan sudah dimuat, sehingga kiriman di luar halaman yang sedang dibuka tak bisa ditampilkan sama sekali dan tautan yang dikirim ke staf lain diam-diam membuka daftar tanpa panel |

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
| **Status** | ✅ TERSEDIA (12 Agu 2026) — layar `/warehouse/topup-requests` sebagai KOTAK MASUK ber-banner antrean; hanya dua aksi (Buat cargo, Tolak), tanpa "Penuhi" |

---

## 8. UC-S — Use Case Sales Staff

Sales memegang 27 izin (V003; +`category:read`, +`expense:read`, +`trip:read_own`) dan bekerja **offline-first**: setiap use case di bab ini harus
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
| **Alternative Flow B — Kenapa sales tidak memegang `price_code:read`** | `/sync/pull` mengirim **item price code ber-id anonim** (`priceCodeItems`: `priceCodeId` + `productId` + `price`) beserta `priceCodeId` pada tiap outlet — **tanpa kode, nama, maupun keterangan golongan harganya**, dan hanya price code yang benar-benar dipakai outlet yang ikut terkirim. Maksudnya TIDAK berubah: sales tidak perlu — dan tidak boleh — melihat daftar golongan harga beserta aturannya; yang dibutuhkan aplikasi hanya kunci untuk memasangkan outlet dengan angkanya. **Diperbarui 15 Agu 2026:** sebelumnya server mengirim harga yang sudah DIRATAKAN per (outlet, produk). Bentuk itu berukuran (jumlah outlet × jumlah produk) — ribuan baris tiap sinkron di jaringan pelosok — sehingga diganti bentuk price code yang berukuran puluhan. Konsekuensinya aturan fallback §4.6 kini diterapkan ulang di perangkat lewat `@anekasnack/calc` yang ber-test, sedangkan server tetap satu-satunya kebenaran aturannya (Alt Flow A di atas tetap berlaku apa adanya). |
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
| **Post-condition** | Cache SQLite berisi: produk aktif, outlet yang ditugaskan, **item price code** (bukan lagi harga yang sudah diratakan per outlet×produk), trip aktif beserta susunan rutenya, invoice beredar **beserta baris & nama outletnya**, dan piutang — **semuanya pada satu `syncedAt` yang sama**. (Saldo kredit dicabut 14 Agu 2026.) |
| **Main Flow** | 1. Aplikasi memanggil `GET /sync/pull?since=<syncedAt terakhir>`.<br/>2. Server mengembalikan potret yang konsisten pada satu titik waktu.<br/>3. Aplikasi menulisnya ke SQLite dan menyimpan `syncedAt` baru. |
| **Alternative Flow A — Kenapa satu agregat, bukan tujuh endpoint** | Bekal kerja satu trip terbatas dan saling terkait; tujuh panggilan berarti tujuh titik gagal dan tujuh potret dengan waktu berbeda — invoice bisa merujuk outlet yang belum ikut terunduh. Kompromi yang diterima: `since` bersifat global, tanpa kursor per koleksi. **Itu jugalah sebabnya `outletsAssigned` merupakan GABUNGAN** outlet di rute trip aktif ∪ outlet yang masih punya tagihan beredar milik sales ini — tagihan tanpa nama di layar piutang offline persis kelas cacat yang ingin dicegah bentuk agregat. |
| **Alternative Flow B — Sinkronisasi pertama** | Tanpa `since` → seluruh potret ditarik. |
| **Alternative Flow C — `since` diterima, tetapi tidak menyaring** | Server **selalu** mengirim potret penuh, juga saat `since` diisi (§15.1). Keputusan sadar, bukan delta yang belum jadi: delta menuntut `updated_at` yang terawat di **setiap** tabel sumber PLUS tombstone untuk baris yang dihapus, dan tanpa keduanya perubahan di tabel yang luput tidak pernah sampai sementara produk yang dinonaktifkan menetap selamanya di ponsel — keduanya **tanpa satu pun tanda di layar**. Klien tetap mengirim `since` sejak sekarang supaya delta bisa ditegakkan kelak tanpa mengubah bentuk respons. |
| **Exception E1 — Jaringan mati** | Aplikasi tetap bekerja dari cache yang ada. Layar Sinkron menampilkan **kapan** terakhir berhasil — data lapangan selalu berumur, dan umurnya harus terlihat. |
| **Exception E2 — Sesi kedaluwarsa** | Ditangani UC-G-02 (refresh single-flight), bukan dengan memaksa login ulang. |
| **Permission** | (terautentikasi) |
| **Endpoint** | `GET /sync/pull` (§15.1) |
| **Status** | ✅ TERSEDIA (15 Agu 2026, melunasi TECH_DEBT T-3) — perakitnya di `snack-platform`, seluruh datanya lewat interface `-client` tanpa menyentuh tabel modul lain. `activeTrip` memakai `TripClient.findCurrentForSales` yang SAMA, bukan definisi "trip aktif" kedua. **Yang tetap berlaku sesudahnya:** modul Trip di mobile tetap membaca per-endpoint lewat `features/trip/api` (pull tidak menggantikannya, dan empat tabel dokumen lapangan tidak ikut di paket ini), dan jalur baris optimistic (`insertPending`/`prunePending`) tetap dibutuhkan — ia menjawab "apa yang sudah saya catat tapi belum terkirim", pertanyaan yang berbeda dari pull. **Batas ketelitian:** `outstandingInvoices` & `receivables` masih kosong sampai penerbitan invoice mendarat (T-2) |

#### UC-S-03: Bekerja Offline & Kirim Antrian Outbox

| Atribut | Nilai |
|---|---|
| **ID** | UC-S-03 |
| **Nama** | Bekerja Offline & Kirim Antrian Outbox |
| **Aktor Primer** | Sales Staff |
| **Tujuan** | Mencatat transaksi tanpa sinyal dan mengirimkannya kemudian **tanpa menggandakan** apa pun. |
| **Pre-condition** | — (justru dirancang untuk keadaan tanpa jaringan). |
| **Post-condition** | (1) Tiap mutasi masuk outbox lokal beserta `X-Idempotency-Key` (UUID v4) yang dibangkitkan **saat dicatat**, bukan saat dikirim. (2) Saat sinyal kembali, antrean dikuras berurutan. |
| **Main Flow** | 1. Sales mencatat transaksi; data ditulis ke SQLite dan antrean.<br/>2. Layar langsung menampilkan hasilnya — sales tidak menunggu jaringan.<br/>3. Saat sinyal ada, pekerja sinkron mengirim antrean **berurutan menurut ketergantungan** (§15.3): outlet → top-up → ambil cargo → kunjungan → quotation → receipt → refund → biaya → foto → titip → ambil titipan → checkout terakhir.<br/>4. Tiap kiriman memakai endpoint mutasi biasa (tidak ada `/sync/push` tersendiri). |
| **Alternative Flow A — Kunci idempotensi dibangkitkan di awal** | Karena itulah pengiriman ulang aman: server mengenali kunci yang sama dan mengembalikan jawaban yang dulu, bukan membuat dokumen kedua. |
| **Alternative Flow B — Checkout selalu terakhir** | Ia menuntaskan kunjungan; mengirimnya lebih dulu akan menutup kunjungan yang isinya belum sampai. |
| **Alternative Flow C — Urutan mengikuti ALIRAN STOK** | Stok masuk van (`CARGO_PICKUP`) mendahului dokumen penjualan yang memakainya; titip (keluar van) menyusul sesudahnya. Terbalik, penjualan yang sah di lapangan ditolak 422 `STOCK_INSUFFICIENT` hanya karena urutan pengirimannya. Dan dokumen turunan tak boleh mendahului induknya: `TITIP_PICKUP` sesudah `TITIP`, sebab mengambil dari titipan yang belum tercipta adalah 404 **permanen** — bukan gangguan yang membaik bila diulang. |
| **Alternative Flow D — Baris optimistic dan versi server** | Dokumen yang MEMPERBARUI sesuatu yang sudah dikenal server (ambil titipan, ambil cargo) ber-id server, jadi pembacaan berikutnya menimpanya. Dokumen yang LAHIR offline (biaya, top-up, penitipan) tidak punya id server — `POST`-nya tak menerima id dari klien — jadi barisnya ditautkan ke `clientId` entri outbox dan dibuang begitu entrinya tak lagi mengantre. |
| **Exception E1 — Server menolak 4xx (mis. stok kurang)** | Ditandai perlu ditinjau, **bukan** dicoba ulang lima kali. Penolakan 4xx tidak akan membaik dengan diulang. |
| **Exception E2 — Muatan antrean rusak** | Dilempar sebagai `PermanentDispatchError` → langsung `needs_review`, tanpa menghabiskan jatah percobaan yang pasti gagal. |
| **Exception E3 — Dikirim dua kali karena jaringan putus di tengah** | Server mengembalikan jawaban yang tersimpan (200/201 dengan badan yang sama). Aplikasi tidak menggandakan data lokal. |
| **Alternative Flow E — Sales salah mencatat (21 Agu 2026)** | Entri antrean bisa **DIBATALKAN**, lalu dicatat ulang lewat layar asalnya. Bentuknya batal-lalu-catat-ulang, **BUKAN pengeditan payload**: `idempotencyKey` lahir bersama entrinya dan merupakan janji kepada server bahwa percobaan berikutnya membawa badan yang SAMA — mengubah isi sambil mempertahankan kuncinya membuat server mengembalikan respons percobaan pertama untuk badan yang berbeda, sedangkan mengganti kuncinya membuang satu-satunya pengaman duplikat. Sebelum ini tab Sinkron baca-saja, dan saran "catat ulang saja" justru menggandakan: entri lamanya tetap mengantre. |
| **Alternative Flow F — "Coba lagi" hanya untuk entri MACET** | Entri yang menunggu memang akan dicoba sendiri; tombol yang menjanjikan sesuatu yang toh terjadi membuat sales mengira antreannya macet. Percobaan ulang **tidak mengganti `idempotencyKey`** — kunci yang sama itulah yang membuatnya aman, dan cache idempotency backend hanya menyimpan respons 2xx sehingga percobaan yang gagal tak meninggalkan jejak yang menelan kiriman berikutnya. |
| **Permission** | (mengikuti izin tiap endpoint tujuannya) |
| **Endpoint** | §15.2, §15.3 — endpoint mutasi biasa + `X-Idempotency-Key` |
| **Status** | 🟡 SEBAGIAN — outbox, `pushOutbox`, dan penanganan galat permanen sudah ada & ber-test. Empat entity §6 (`TOPUP_REQUEST`, `CARGO_PICKUP`, `TITIP`, `TITIP_PICKUP`) ditambahkan 13 Agu 2026 dan sudah punya layar pemakainya; **tab Sinkron jadi penuh 21 Agu 2026** (ringkasan isi tiap entri dalam bahasa orang yang mencatatnya + Batalkan + Coba lagi, usecase `core/usecases/{cancel,retry}-mutation.ts`); sisanya (penjualan) masih menunggu T-2 |

#### UC-S-04: Lihat Dashboard Sales

| Atribut | Nilai |
|---|---|
| **ID** | UC-S-04 |
| **Nama** | Lihat Dashboard Sales |
| **Aktor Primer** | Sales Staff |
| **Tujuan** | Mengetahui keadaan TRIP yang sedang dijalani: sudah berapa outlet didatangi, berapa yang keluar dari van, berapa tertagih, berapa kas di tangan, dan apa yang masih menunggu dikerjakan. |
| **Pre-condition** | Punya `dashboard:view_sales`. |
| **Main Flow** | 1. Sales membuka aplikasi; Beranda adalah tab **pertama** (Beranda · Trip · Sinkron · Profil).<br/>2. `GET /dashboard/sales` — **tanpa parameter apa pun**; identitas salesnya dari TOKEN.<br/>3. Ditampilkan: trip yang sedang dijalani (rute, hari ke-berapa), uang trip ini (penjualan, penagihan, kas di tangan, biaya), tagihan (piutang lintas trip + utang baru dari trip ini), kunjungan (outlet rute yang sudah didatangi berbanding jumlah outlet rute, plus angka hari ini), dan sisa outlet.<br/>4. Muatan van dibaca TERPISAH dari modul stok (`GET /stock/balances?locationId=`) lalu di-cache; Beranda memajang ringkasannya per kondisi beserta peringatan produk yang hampir habis.<br/>5. Pekerjaan yang menunggu — cargo siap diambil, top-up belum ditanggapi, titipan masih di loket — didatangkan sebagai baris yang menuju layarnya masing-masing. |
| **Alternative Flow A — Saat offline** | Respons terakhir **di-cache ke SQLite**, jadi angka yang tampil adalah angka terakhir yang diketahui, berlabel "belum tersinkron" — bukan layar kosong. Sales bekerja di daerah tanpa sinyal; dashboard yang hilang saat itu adalah dashboard yang hilang justru ketika dibutuhkan. Muatan van pun tersimpan lokal, sehingga isi van tetap terbaca saat menawarkan barang di depan outlet. |
| **Alternative Flow B — Hanya SATU pecahan di layar** | Kunjungan dipajang `outletsVisited/routeOutletCount`, keduanya se-trip; angka hari ini ditulis POLOS tanpa penyebut. Pecahan yang pembilangnya harian dan penyebutnya se-trip ("3 dari 30" pada sales yang sudah mendatangi 15 outlet) bukan sekadar membingungkan — ia salah, dan itulah yang membuat `?period=` dicabut 19 Agu 2026. |
| **Alternative Flow C — Kunjungan ke outlet di luar rute** | Sisa outlet dihitung sebagai **selisih himpunan** rute vs yang sudah dikunjungi, dan `outletsVisited` adalah IRISAN dengan rute — bukan pengurangan dua angka. Outlet baru (UC-S-05) yang dilayani tidak boleh mengurangi sisa rute yang belum satu pun disentuh. Invarian yang dijaga: `outletsVisited + outletsToVisit == routeOutletCount`. |
| **Alternative Flow D — Angka yang saling MEMUAT** | `cashOnHand` adalah bagian tunai dari `totalCollected`; `newDebt` adalah bagian dari `outstandingReceivablesOutlets` yang lahir di trip ini. Kartunya menyebut hubungan itu — dua angka bersebelahan yang saling memuat akan dijumlahkan pembacanya bila tidak dikatakan. |
| **Exception E1 — Tidak ada trip aktif** | Angka-angka trip bernilai 0 dan layar menampilkan keadaan kosong yang **menjelaskan trip belum dimulai**, bukan deretan nol polos. Piutang TETAP ditampilkan — ia saldo lintas trip, bukan angka trip. |
| **Exception E2 — Angka yang masih nol** | Penjualan, penagihan, kas, dan utang baru bernilai 0 selama sisi tulis penjualan belum ada (TECH_DEBT T-2). Layar mengatakan sebabnya, dan keterangan itu **hilang sendiri** begitu salah satu angkanya terisi. |
| **Permission** | `dashboard:view_sales`; muatan van memakai `stock:view` yang memang sudah dipegang sales (V003). |
| **Endpoint** | `GET /dashboard/sales` (§14.3) — **TERSEDIA (15 Agu 2026, dirombak 19 Agu 2026)**; muatan van lewat `GET /stock/balances?locationId=` (§5.3) |
| **Layar** | mobile — tab **Beranda**, dengan tautan ke Rencana kunjungan, Muatan van, dan Ajukan top-up |
| **Status** | ✅ TERSEDIA |

> **Jumlah antrean outbox sengaja TIDAK ada di dashboard ini** — baris "jumlah antrean yang
> belum terkirim" pada Main Flow versi lama dibuang 15 Agu 2026. Angka itu murni lokal di
> perangkat dan mustahil diketahui server, jadi menaruhnya di respons §14.3 hanya melahirkan
> angka kedua yang bisa berselisih dengan tab Sinkron di aplikasi yang sama. Yang berhak
> menjawabnya satu tempat: SQLite, lewat tab Sinkron (UC-S-03).

> **Owner juga berhak memanggil endpoint ini** (ia memegang seluruh izin) dan menerima
> dashboard atas dirinya sendiri — nol, tanpa trip. Bukan lubang: menolaknya menuntut gating
> lewat NAMA PERAN, sedangkan seluruh sistem ini menggating lewat izin granular.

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
| **Status** | ⏳ BELUM ADA — sisi TULIS-nya yang belum (T-2). **Sisi BACA-nya sudah dipakai sejak 19–21 Agu 2026**: layar Rencana kunjungan di mobile (`trip/outlets`) menandai outlet yang sudah dikunjungi dari `GET /activities?tripId=` (§7.5, `activity:read` yang memang dipegang sales). Penandanya dihitung `visit-status.ts` yang SAMA dengan kartu Beranda — dua cara menghitung berarti dua angka yang berselisih tanpa ada yang tampak salah |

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
| **Exception E2 — Activity sudah di-checkout** | **422 `ACTIVITY_ALREADY_COMPLETED`**. Yang sudah tuntas dikoreksi lewat swap (barang) atau void receipt (uang), bukan dibatalkan. |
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
| **Main Flow (quotation `SUCCESS`)** | Langkah 5 hanya mencatat retur & movement. Tidak ada invoice baru, dan **tidak ada jalur uang sama sekali** — barang yang sudah dibayar dan diretur diselesaikan lewat swap (UC-S-12). |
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
| **Alternative Flow A — Kenapa nol uang** | Tukar barang tidak mengubah uang. Menyatukannya dengan jalur uang akan membuat penukaran barang rusak tampak sebagai pengurangan penjualan. Sejak refund dicabut (14 Agu 2026) inilah SATU-SATUNYA jalan menyelesaikan retur direct-sale. |
| **Exception E1 — Tanpa foto** | Ditolak. Barang rusak yang tidak difoto tidak bisa dipertanggungjawabkan ke owner. |
| **Permission** | `quotation:create` |
| **Endpoint** | `POST /swaps`, `GET /swaps` (§11.5) |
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
| **Main Flow** | 1. Sales membuka Checkout — langkah TERAKHIR rantai kunjungan.<br/>2. Sales boleh menambahkan FOC: produk, jumlah, alasan (`SAMPLE`/`PROMO`/`BONUS`/`COMPLAINT_COMPENSATION`/`OTHER`), dan **foto**. Harga TIDAK diisi siapa pun di lapangan — server menstempelnya dari `products.base_price`.<br/>3. Dialog konfirmasi menyebut isi FOC-nya, lalu `POST /checkout` dengan kunci idempotensi.<br/>4. Kunjungan tuntas; sales kembali ke layar kunjungan dan melanjutkan ke outlet berikutnya. |
| **Alternative Flow A — Tanpa FOC** | Bentuk yang paling LAZIM. Checkout tetap dilakukan; ia yang menuntaskan kunjungan, dan tidak melahirkan dokumen apa pun. |
| **Alternative Flow B — Selalu dikirim TERAKHIR** | Dalam urutan pengurasan antrean, checkout paling belakang: ia menutup kunjungan, jadi mengirimnya lebih dulu akan menutup kunjungan yang isinya belum sampai. |
| **Alternative Flow C — Membatalkan dari tab Sinkron** | Selama entrinya belum terkirim, membatalkannya MENGEMBALIKAN kunjungan ke `STARTED`, membuang baris FOC optimistic, dan memulihkan saldo van. |
| **Exception E1 — FOC berisi barang tanpa foto** | **400 `FOC_PHOTO_REQUIRED`**. |
| **Exception E2 — Foto TANPA barang** | **400 `VALIDATION_FAILED`** — ia bukti atas sesuatu yang tak pernah diberikan. |
| **Exception E3 — Kunjungan sudah di-checkout** | **400 `ACTIVITY_ALREADY_COMPLETED`**, bukan no-op: menjawab "sudah tertutup, tidak apa-apa" akan MEMBUANG FOC yang menyertainya tanpa suara. |
| **Exception E4 — Id FOC dipakai dua kali** | **409 `DUPLICATE_RESOURCE`**. |
| **Exception E5 — Stok van kurang** | **422 `STOCK_INSUFFICIENT`**; layar sudah membatasi isian pada sisa muatan van, jadi ini pagar terakhir. |
| **Permission** | `activity:create` (konteks ACTIVITY) atau `walk_in_sale:create` (konteks WALK_IN) |
| **Endpoint** | `POST /checkout` (§10.A.1) |
| **Status** | ✅ TERSEDIA (24 Agu 2026) — konteks `ACTIVITY` terbukti lewat pemakaian; konteks `WALK_IN` ikut dibangun tetapi **belum bisa diverifikasi** sampai UC-S-15 ada |

> **Layarnya SATU, tanpa pasangan ringkasan** — berbeda dari balance stock, stock in slip, dan
> pembayaran (keputusan pemilik proyek, 24 Agu 2026). Langkah ringkasan ada supaya isian bisa
> diperiksa sebelum dikirim lalu dibuka lagi sesudahnya; di sini tak ada "sesudahnya": begitu
> terkirim kunjungannya tertutup dan sales kembali ke hub. Pemeriksaan terakhirnya cukup lewat
> dialog konfirmasi, yang menyebut isi FOC-nya apa adanya.
>
> **Tak ada satu pun angka rupiah di layar ini.** Nilai FOC (`totalValue`) adalah angka
> INFORMASI yang tak pernah masuk hitungan penjualan mana pun (§8.4b, §14.1) dan ditetapkan
> SERVER; angka yang dipajang klien tapi ditetapkan server hanya bisa berselisih — dan yang
> berselisih di sini akan dibacakan ke pemilik toko.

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

#### UC-S-24: Lihat Trip yang Sedang Dijalani

> Bernomor 24 meski letaknya di sini: penomoran UC tidak pernah diurutkan ulang, sebab
> nomornya dipakai matriks keterlacakan §9 dan dirujuk dari berkas lain. Letaknya di depan
> keempat use case di bawah karena ia PRASYARAT mereka.

| Atribut | Nilai |
|---|---|
| **ID** | UC-S-24 |
| **Nama** | Lihat Trip yang Sedang Dijalani |
| **Aktor Primer** | Sales Staff |
| **Tujuan** | Mengetahui trip mana yang sedang dijalani beserta statusnya — konteks WAJIB setiap mutasi lapangan, sebab semuanya membawa `tripId`. |
| **Trigger** | Sales membuka tab Trip. |
| **Pre-condition** | Punya `trip:read_own`. |
| **Post-condition** | Layar menampilkan rute, rencana tanggal, dan **status** trip; keempat pintu aksi (biaya, top-up, cargo, titipan) terbuka hanya bila `IN_PROGRESS`. |
| **Main Flow** | 1. Sales membuka tab Trip.<br/>2. Aplikasi menampilkan trip dari cache SQLite — segera, tanpa menunggu jaringan.<br/>3. Tarik-untuk-segarkan memanggil `GET /trips/current` lalu keempat daftar dokumen lapangan. |
| **Alternative Flow A — Trip masih `PLANNED`** | Layar menyebut "Menunggu muat van" dan MENUTUP keempat pintu aksinya. Status berpindah ke `IN_PROGRESS` sebagai AKIBAT gudang memuat van (UC-O-16 Alt-A), bukan karena sales menekan tombol — jadi tidak ada aksi "Mulai trip". Aksi yang pasti ditolak server tidak boleh ditawarkan. |
| **Alternative Flow B — Sales sedang antar-trip** | `data: null`, dan itu keadaan NORMAL setiap pergantian trip. Layar mengatakan "Belum ada trip", bukan menampilkan kesalahan. |
| **Alternative Flow C — Ada beberapa trip `PLANNED`** | Yang dibalas adalah `plannedStartDate` TERDEKAT, tie-break `id`. Aturan "satu sales satu trip" hanya berlaku untuk `IN_PROGRESS` (UC-O-16 E1); menjadwalkan trip berikutnya tetap boleh. |
| **Exception E1 — Offline** | Layar tetap terisi dari cache. Kegagalan penyegaran ditampilkan sebagai keterangan ("yang tampil adalah data terakhir yang tersimpan"), bukan layar kosong. |
| **Permission** | `trip:read_own` — izin **baru** (13 Agu 2026). Sengaja BUKAN `trip:read`: yang itu tak menyaring per-pemilik dan detailnya membawa kas & piutang SELURUH trip, dan V003 §9.11 menolaknya untuk sales dengan alasan itu. Endpoint baru menutup keduanya lewat BENTUK — pemiliknya dari token, responsnya tanpa `summary` |
| **Endpoint** | `GET /trips/current` (§6.1) |
| **Status** | ✅ SELESAI (13 Agu 2026) — endpoint + izin di `snack-trip`; layar tab Trip di `apps/mobile` |

#### UC-S-16: Catat Biaya Trip

| Atribut | Nilai |
|---|---|
| **ID** | UC-S-16 |
| **Nama** | Catat Biaya Trip |
| **Aktor Primer** | Sales Staff |
| **Tujuan** | Mencatat pengeluaran saat terjadi, agar tidak terlupa dan setoran akhir trip bisa dicocokkan. |
| **Pre-condition** | Punya `expense:create`; trip `IN_PROGRESS`. |
| **Post-condition** | (1) `TripExpense` tercatat dengan `doc_no` `EX-MMyy-NNNNNN`. (2) Ia **mengurangi** setoran yang seharusnya (UC-O-17). |
| **Main Flow** | 1. Sales membuka Trip → Biaya trip.<br/>2. Memilih kategori (`FUEL`/`FOOD`/`TOLL`/`PARKING`/`LODGING`/`CIGARETTE`/`OTHER`), jumlah, dan keterangan.<br/>3. `POST /expenses` dengan kunci idempotensi. |
| **Alternative Flow A — Offline** | Masuk antrean. Barisnya langsung tampil di riwayat bertanda "menunggu terkirim" — sales berdiri di depan bon yang baru dibayarnya, dan daftar yang kosong sampai ada sinyal akan membuatnya mencatat dua kali. Karena biaya ikut perhitungan setoran, ia harus sudah terkirim sebelum trip ditutup. |
| **Exception E1 — Trip sudah `CLOSED`** | **422 `TRIP_NOT_ACTIVE`**. Biaya yang datang setelah penutupan akan mengubah setoran yang sudah dicocokkan. |
| **Permission** | **Tulis** `expense:create` (sales). **Baca** `expense:read` — izin tersendiri sejak V003 §9.11, sebab yang membaca rekapnya adalah owner di layar detail trip, bukan yang mencatatnya |
| **Endpoint** | `POST /expenses` (`expense:create`), `GET /expenses` (`expense:read`) (§12) |
| **Status** | ✅ SELESAI (13 Agu 2026) — layar `apps/mobile` Trip → Biaya trip; usecase `core/usecases/record-expense.ts` (ber-test). Sisi BACA owner sudah ada sejak 12 Agu di `/owner/trips/{id}`. **Foto struk sengaja TIDAK dibuat**: backend JSON-only dan `photoUrl` selalu null (TECH_DEBT T-17) |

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
| **Alternative Flow B — Trip belum `IN_PROGRESS`** | Layar tidak menawarkan pengajuan sama sekali. Tab Trip menutup keempat pintu aksinya selama van belum dimuat dan MENJELASKAN sebabnya — aksi yang pasti ditolak server tidak boleh ditawarkan. |
| **Exception E1 — Ditolak gudang** | Status `REJECTED` beserta alasannya; sales bisa mengajukan ulang atau mengatur ulang rutenya. |
| **Exception E2 — Dipenuhi sebagian** | Status `PARTIALLY_FULFILLED`; sales tahu tidak semua yang diminta akan datang. |
| **Permission** | `topup:create` — izin **baru** (11 Agu 2026). Kontrak lama menuntut `trip:create` yang tidak pernah dimiliki sales |
| **Endpoint** | `POST /topup-requests`, `GET /topup-requests` (§6.3) |
| **Status** | ✅ SELESAI (13 Agu 2026) — layar `apps/mobile` Trip → Ajukan top-up. **Sengaja BUKAN usecase `core/`**: kriteria conventions.md §4.6 menuntut ketiganya sekaligus, dan pengajuan top-up tak memenuhi yang pertama — ia tidak menyentuh stok maupun uang. Cukup screen → dao |

#### UC-S-18: Ambil Cargo di Loket

| Atribut | Nilai |
|---|---|
| **ID** | UC-S-18 |
| **Nama** | Ambil Cargo di Loket |
| **Aktor Primer** | Sales Staff |
| **Tujuan** | Memindahkan barang kiriman ekspedisi ke van, sehingga ia terhitung sebagai muatan yang boleh dijual. |
| **Trigger** | Sales tiba di loket tujuan. |
| **Pre-condition** | Punya `cargo:pickup`; ada pengiriman berstatus `IN_TRANSIT`. |
| **Post-condition** | (1) Pengiriman berstatus `PICKED_UP`. (2) Movement `CARGO_IN_TRANSIT` → van, `refType = CARGO_PICKUP`. (3) **Jumlah yang benar-benar diterima TERSIMPAN** per (produk, kondisi) di `trip.cargo_pickup_items`, berikut `shippedQty` dan `variance` (21 Agu 2026). |
| **Main Flow** | 1. Sales membuka Cargo, memilih pengiriman yang menunggu.<br/>2. Mencocokkan fisik terhadap daftar muat.<br/>3. `POST /cargo/shipments/{id}/pickup` dengan kunci idempotensi. |
| **Alternative Flow A — Van sudah penuh** | Sisanya dititipkan (UC-S-19), bukan dipaksakan masuk. |
| **Alternative Flow B — Tidak ada status `ARRIVED`** | Disengaja: tidak ada pihak yang bisa memberitahu sistem kapan barang tiba di loket. Yang teramati adalah pengambilannya. |
| **Alternative Flow C — Fisik tidak sama dengan surat jalan** | Yang dicatat adalah yang benar-benar naik van. Per (produk, kondisi): `TRANSFER` transit→van sebesar `min(dikirim, diterima)`, lalu **`ADJUSTMENT` ber-`refType` `CARGO_PICKUP` untuk selisihnya** — kelebihan MASUK ke van, kekurangan KELUAR dari transit. Membesarkan transfernya BUKAN pilihan: lokasi transit hanya satu untuk seluruh sistem dan saldonya menumpuk lintas-kiriman tanpa sekat, jadi memindahkan lebih banyak daripada yang dikirim memakan jatah kiriman lain yang masih di jalan — dan bila tak ada kiriman lain, gerakannya gagal `STOCK_INSUFFICIENT`, sehingga sales tak bisa mencatat kenyataan. |
| **Exception E1 — Pengiriman sudah diambil** | Ditolak; layar menyegarkan statusnya. |
| **Permission** | `cargo:pickup` — izin **baru**; kontrak lama tidak menyebut izin apa pun untuk endpoint ini. Sisi BACA-nya `cargo:read_own` sejak 21 Agu 2026 (sebelumnya `cargo:read`, yang tidak menyaring per-pemilik) |
| **Endpoint** | `POST /cargo/shipments/{id}/pickup` (§6.2) |
| **Status** | ✅ SELESAI (13 Agu 2026; selisih terima ditambahkan 21 Agu 2026) — layar `apps/mobile` Trip → Ambil cargo; usecase `core/usecases/pickup-cargo.ts` (ber-test). Layar memajang pecahan "50 dari 60 pcs diterima" **hanya bila kedua sisinya ada**; kiriman tanpa data terima MENGAKU tidak tahu. Kurang dan lebih tidak pernah dijumlahkan jadi satu angka bersih — +10 dan −10 pada dua produk menghasilkan 0, dan "0" pada kiriman yang punya DUA kesalahan hitung menyembunyikan tepat apa yang dicari |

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
| **Permission** | `titip:create` — izin **baru**; kontrak lama menuntut `stock:movement` yang tidak dimiliki sales — dan izin itu juga membuka `POST /stock/movements` manual |
| **Endpoint** | `POST /stock/titips` (§6.4) |
| **Status** | ✅ SELESAI (13 Agu 2026; drafnya diperbaiki 21 Agu 2026) — layar `apps/mobile` Trip → Titipan; usecase `core/usecases/create-titip.ts` (ber-test). Draf ber-BARIS seperti packing list gudang: beberapa baris untuk produk yang sama adalah bentuk yang benar (dua kardus), dan penggabungannya jadi movement per (produk, kondisi) tetap urusan backend. Perbaikan 21 Agu: baris baru **mewarisi setelan baris terakhir** (dan itu DIKATAKAN di layar), kendali massal muncul hanya sejak baris kedua, aksi yang membuang ketikan lewat dialog konfirmasi sedangkan yang hanya menimpa setelan tidak, dan riwayat dibatasi 5 kartu dengan judul yang menyebut berapa yang disembunyikan. Pesan penolakan skema kini lewat `core/validation.ts` — layar ini yang dulu memajang *"Too small: expected string to have >=1 characters"* kepada sales |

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
| **Status** | ✅ SELESAI (13 Agu 2026) — di layar yang sama dengan UC-S-19; usecase `core/usecases/pickup-titip.ts` (ber-test, termasuk aritmetika sisa per baris). Daftarnya sengaja TIDAK disaring per trip |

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
| **Main Flow** | 1. Sales membuka outlet dari susunan rute.<br/>2. Ditampilkan invoice beredar, nilai beredar, dan jatuh tempo terlama.<br/>3. Sales menyiapkan penagihan (UC-S-11). |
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
| **Alternative Flow A — Saat offline** | Dibaca dari cache lokal: responsnya ditulis TEMBUS ke SQLite setiap kali berhasil ditarik. Sales membuka daftar ini justru saat berdiri di depan outlet, yaitu saat sinyal paling sering tidak ada — layar kosong tanpa jaringan berarti menawarkan barang dari ingatan. **Van kosong dibedakan dari van yang belum tertarik**: keduanya menghasilkan daftar kosong, tetapi hanya yang kedua bisa diperbaiki sales sendiri lewat tarik-untuk-segarkan. |
| **Alternative Flow B — `GOOD` tidak pernah digabung dengan `OBBF`/`SPOILED`** | Yang boleh ditawarkan ke outlet hanya `GOOD`; satu angka gabungan membuat sales menjanjikan barang yang tak boleh dijual — kesalahan yang baru ketahuan setelah kesepakatan dibuat di depan pemilik toko. |
| **Alternative Flow C — Saldo MINUS dipajang apa adanya** | Ia hasil sah opname selisih kurang (§5.4) dan justru baris yang paling perlu dilaporkan ke gudang; membulatkannya ke nol menyembunyikan selisih yang sedang dicari orang. |
| **Exception E1 — Tanpa `stock:view`** | **403 `PERMISSION_DENIED`**. Izin ini **baru diberikan** ke sales pada 11 Agu 2026; sebelumnya pembacaan stok van pasti gagal. |
| **Permission** | `stock:view` |
| **Endpoint** | `GET /stock/balances?locationId=<van>` (§5.3) |
| **Status** | ✅ SELESAI (19–21 Agu 2026) — layar `apps/mobile` Trip → Muatan van. **Dibaca dari modul STOK, bukan ditempelkan ke respons dashboard**: `snack-reporting` tidak perlu memikul dependensi baru ke `snack-stock` demi satu kartu (T-16), dan daftar barang yang diringkas jadi satu angka tak bisa dipakai menawarkan apa pun. `vanLocationId` datang dari cache trip; bila kosong (baris cache lama) layar DIAM alih-alih menebak lokasi — saldo lokasi yang salah lebih buruk daripada tidak ada saldo |

---

## 9. Matriks Keterlacakan

### 9.1 FR PRD → Use Case

Kolom kiri adalah kelompok FR di [PRD.md](PRD.md) §10 (146 FR dalam 27 kelompok).

| Kelompok FR | Use Case | Modul backend |
|---|---|---|
| FR-AUTH (§10.1) | UC-G-01, UC-G-02, UC-G-03, UC-G-04 | `snack-auth` |
| FR-RBAC (§10.2) | UC-O-14, UC-G-01 (FR-RBAC-06) | `snack-auth` |
| FR-DASH (§10.3) | UC-O-01, UC-W-01, UC-S-04 | `snack-reporting` |
| FR-MD (§10.4) | UC-O-02…UC-O-07, UC-O-10…UC-O-13, UC-S-05 | `snack-master` |
| FR-PRICE (§10.5) | UC-O-08, UC-O-09 | `snack-master` |
| FR-PROD (§10.6) | UC-W-02 | `snack-stock` |
| FR-WH (§10.7) | UC-W-03…UC-W-07, UC-W-10, UC-S-23 | `snack-stock` |
| FR-TRIP (§10.8) | UC-O-16, UC-O-17, UC-W-09, UC-W-11, **UC-S-24** | `snack-trip` |
| FR-CARGO (§10.9) | UC-W-12, UC-S-18, UC-S-19, UC-S-20 | `snack-trip` |
| FR-TOPUP (§10.9a) | UC-S-17, UC-W-13 | `snack-trip` |
| FR-SWAP (§10.9b) | UC-S-12 | `snack-sales` |
| FR-PACK (§10.9c) | UC-W-09, UC-W-12, UC-S-19 (daftar muat per bungkus) | `snack-trip` |
| FR-ACT (§10.10) | UC-S-06, UC-S-07, UC-S-08 | `snack-sales` |
| FR-SALES (§10.11) | UC-S-10, UC-S-15 | `snack-sales` |
| FR-BAL (§10.12) | UC-S-09 | `snack-sales` |
| FR-PAY (§10.13) | UC-S-11, **UC-O-28**, **UC-O-29** | `snack-sales` |
| FR-CHK (§10.13.A) | UC-S-14 | `snack-sales` |
| FR-FOC (§10.13.B) | UC-S-14, UC-O-22 | `snack-sales` |
| FR-RET (§10.14) | UC-S-09 | `snack-sales` |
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
| FR-IMPORT (§10.26) | — (di luar cakupan; entity `BulkImport` ada, endpoint tidak) | `snack-reporting` |
| FR-TRIPMON (§10.27) | UC-O-18 | `snack-trip` |

**Seluruh 26 kelompok FR yang masih berlaku terpetakan.** Yang ke-27, **FR-REFUND
(§10.15), dicabut seluruhnya 14 Agu 2026** dan karena itu tidak punya baris di tabel di
atas — bukan kelompok yang terlewat dipetakan. Retur diselesaikan lewat swap (UC-S-12),
konsinyasi tak laku lewat balance stock (UC-S-09), dan koreksi uang masuk lewat void
receipt (UC-O-28); deposit outlet memang tidak dikenal sistem ini.

Empat FR **sengaja tidak** menjadi use case tersendiri, karena bukan sesuatu yang
dilakukan aktor:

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
| `/owner/trips` (+ `[id]`) | UC-O-16, UC-O-17 | ✅ (UC-O-18 live-monitor di luar cakupan, T-12) |
| `/owner/forecast` | UC-O-21 | ✅ |
| `/owner/performance` (+ `[userId]`) | UC-O-23 | ✅ |
| `/owner/receivables` (+ `[outletId]`) | UC-O-20, UC-O-28, UC-O-29 | ✅ |
| `/owner/invoices` | — (daftar penjualan se-perusahaan, T-4) | `under-construction` |
| `/owner/reports` | UC-O-22 ✅, UC-O-26 ⏳ | sebagian: bagian FOC hidup, laporan lain menunggu modul reporting |
| `/owner/audit-logs` | UC-O-24 | `under-construction` |
| `/owner/settings` | UC-O-25 | `under-construction` |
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
| mobile — Trip → Biaya trip | UC-S-16 | ✅ (tanpa foto struk, T-17) |
| mobile — Trip → Ajukan top-up | UC-S-17 | ✅ |
| mobile — Trip → Ambil cargo | UC-S-18 | ✅ |
| mobile — Trip → Titipan | UC-S-19, UC-S-20 | ✅ |
| mobile — Trip → Muatan van | UC-S-23 | ✅ (19–21 Agu 2026) |
| mobile — Trip → Rencana kunjungan | UC-S-06 (sisi BACA saja) | 🟡 penanda kunjungan terbaca; mencatat kunjungan menunggu T-2 |
| mobile — tab Profil + Setelan | — (identitas, keadaan perangkat, keluar; tema/ukuran teks/sinkron otomatis/hapus data lokal) | ✅ (19 Agu 2026) |
| mobile — sisanya | UC-S-05, UC-S-07…UC-S-15, UC-S-21, UC-S-22 | belum ada layarnya |

**Peran GUDANG lengkap 9/9 sejak 13 Agu 2026** — peran pertama tanpa satu pun layar
`under-construction`. Placeholder yang tersisa semuanya milik owner, dan semuanya
menunggu BACKEND (bukan menunggu layar).

**Di sisi mobile, peta layar di atas disamakan dengan kenyataan 21 Agu 2026**: sebelumnya
ia meringkas seluruh tab Trip menjadi satu baris ber-UC-S-16/S-19 dan menyapu sisanya ke
"belum ada layarnya", padahal lima layar di bawah tab itu sudah jalan sejak 13 Agu dan dua
lagi menyusul 19–21 Agu.

Belum ada layar untuk UC-O-14 (Atur Izin Role) — endpointnya sudah jalan. **UC-S-04
(Dashboard Sales) turun dari daftar ini 15 Agu 2026**: `GET /dashboard/sales` (§14.3)
dibuat BERSAMA tab Beranda di mobile, melunasi TECH_DEBT T-11 yang menahannya justru karena
belum ada pemakainya. Ia jadi tab **pertama**, dan responsnya di-cache ke SQLite supaya
layar lapangan tetap terisi tanpa sinyal. **UC-O-23
(Performance per Sales) turun dari daftar ini 15 Agu 2026**: endpointnya dibuat
(§14.5 + §14.6) BERSAMA layarnya (`/owner/performance` + rincian per sales), urutan yang
sama dengan UC-O-20 — endpoint tanpa pemakai adalah kode yang tidak pernah dibuktikan
benar. **UC-O-22 (Laporan FOC) turun dari daftar ini
14 Agu 2026**: sisi BACA-nya dibuka (`GET /foc-transactions`) dan layarnya dibangun di
dalam `/owner/reports`, yang karenanya berhenti menjadi placeholder utuh — satu bagian
hidup, sisanya (penjualan, aging piutang, trip closure, ekspor) masih menunggu modul
reporting.

---

## 10. Lampiran

### A. Legenda status

| Simbol | Arti | Jumlah |
|---|---|---|
| ✅ TERSEDIA | Endpoint jalan **dan** ada layar yang memakainya | 46 |
| 🟡 SEBAGIAN | Satu sisi sudah ada, sisi lain belum | 6 |
| ⏳ BELUM ADA | Baru spesifikasi | 15 |

> Dihitung ulang 21 Agu 2026 dari tabel §4.1–§4.4 (67 use case), bukan dari angka yang
> diwariskan — angka sebelumnya (35/7/25) sudah tidak cocok dengan tabelnya sendiri.
> Keenam yang 🟡 dan sebabnya masing-masing: **UC-G-04** (mobile belum punya layar ganti
> password), **UC-O-14** (backend siap, layar belum — T-8), **UC-O-18** (live-monitor,
> T-12), **UC-S-03** (entity outbox dokumen penjualan menunggu T-2), **UC-S-05** &
> **UC-S-22** (backend siap, layar mobile belum).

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
| Activity | `STARTED` → `COMPLETED` / `CANCELED` | Tuntas lewat checkout; batal merontokkan transaksi di dalamnya |
| Quotation | `PENDING` → `SUCCESS` (+ `isReturned`) | `PENDING` = konsinyasi yang belum diakui sebagai penjualan |
| Invoice | `UNPAID` → `PARTIAL` → `PAID`; `VOID` | `VOID` hanya lewat pembatalan kunjungan |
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
