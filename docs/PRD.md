# Product Requirements Document (PRD)
## Sistem Inventory & Penjualan Aneka Snack Minang

| Atribut | Nilai |
|---|---|
| **Versi** | 3.0 |
| **Tanggal** | 15 Juli 2026 |
| **Penulis** | Fajri Khairan Masti (NIM 02032311021) |
| **Program Studi** | Sistem Informasi, Universitas Pasundan Sukabumi (UNIPA Pasim) |
| **Status** | Final — Fase Elaboration RUP |
| **Pembimbing** | _(diisi oleh user)_ |

### Revision History

| Versi | Tanggal | Penulis | Catatan Perubahan |
|---|---|---|---|
| 1.0 | Mei 2026 | Fajri K. M. | Draft awal Inception/Elaboration |
| 2.0 | 27 Mei 2026 | Fajri K. M. | Rewrite total: penambahan konsep trip/cargo, document numbering, RBAC granular, refund approval, balance stock flow, walk-in sale, trip expense, GPS check-in, foto outlet, forecasting |
| 3.0 | 15 Juli 2026 | Fajri K. M. | Penetapan arsitektur final: backend **modular monolith** (Spring Boot 4.1 / Java 21 LTS + ArchUnit) — §13.A; klien web **Next.js** & mobile **React Native** — §13. Penambahan §12.3 Batasan Implementasi (pemisahan cakupan dirancang / diimplementasi / didemonstrasikan); penyusunan ulang §14 Roadmap; FR-CARGO-01/02/03 dinaikkan (S) → (M) agar Rumusan Masalah #3 terbukti penuh; penambahan risiko R-11…R-14. |
| 3.1 | 16 Juli 2026 | Fajri K. M. | Amandemen auth mengikuti implementasi FR-AUTH: refresh token di **Redis** (TTL otomatis); klien web memakai **opaque session backend** (cookie sid httpOnly `asnack_sid`, JWT server-side, transparent refresh — `/auth/refresh` mobile-only); login menerima `platform` + `rememberMe`. Detail: [API_CONTRACT.md](API_CONTRACT.md) v2.1 §2, [DB_SCHEMA.md](DB_SCHEMA.md) v1.1 §3.1, [PDD.md](PDD.md) v2.1 §10.6 |
| 3.2 | 19 Juli 2026 | Fajri K. M. | Hasil pendalaman alur bisnis bersama owner. Cargo, titip barang, biaya trip, dan tutup trip (opname + setoran) dipindah masuk MVP 1. Ditambah tiga fitur: permintaan top-up dari sales ke gudang, swap (tukar barang), dan pencatatan packing list per kardus/plastik. Diperjelas juga bahwa "konsinyasi" (sistem titip untuk dijual) berbeda dari "titip barang" (parkir stok), stok van dikosongkan tiap trip, dan pembayaran tidak terikat kunjungan. |

---

## 1. Executive Summary

Aneka Snack Minang adalah UMKM produsen makanan ringan tradisional Minangkabau di Kota Padang Panjang yang mendistribusikan produknya ke outlet ritel di tiga provinsi (Sumatera Barat, Sumatera Utara, Aceh) melalui sistem **mobile sales / van canvasing** sekaligus melayani pelanggan akhir (walk-in). Pencatatan operasional saat ini dilakukan manual (buku tulis & spreadsheet), tidak terintegrasi antar peran, tidak real-time, dan rawan kehilangan data. Sistem yang diusulkan mengintegrasikan tiga peran (Owner, Warehouse Staff, Sales Staff) ke dalam satu platform terdiri dari aplikasi mobile React Native (Android) untuk Sales dan aplikasi web Next.js untuk Owner & Warehouse, dengan backend REST API berbasis Spring Boot berarsitektur modular monolith dan basis data PostgreSQL. Fitur unggulan meliputi pencatatan transaksi offline dengan idempotency, pencetakan struk thermal multi-ukuran kertas, GPS check-in & foto outlet per kunjungan, alokasi pembayaran multi-invoice otomatis, manajemen refund dengan persetujuan owner, serta forecasting sederhana berbasis moving average.

---

## 2. Latar Belakang

### 2.1 Profil UMKM

| Atribut | Nilai |
|---|---|
| Nama | Aneka Snack Minang |
| Lokasi Utama | Kota Padang Panjang, Sumatera Barat |
| Berdiri Sejak | 2016 |
| Bidang Usaha | Produksi & distribusi makanan ringan tradisional Minangkabau |
| Produk Andalan | Keripik sanjai balado, karak kaliang, rendang kering, kerupuk jangek, dll. |
| Cakupan Distribusi | Multi-provinsi: Sumatera Barat, Sumatera Utara, Aceh |
| Model Penjualan | B2B (toko/warung ritel) + B2C (walk-in customer di van sales) |
| Jumlah Karyawan Aktif | < 10 (Owner, beberapa Warehouse Staff, beberapa Sales Staff) |

### 2.2 Permasalahan Saat Ini

1. **Pencatatan Manual & Terpisah** — pengeluaran barang, stok, dan penjualan dicatat di buku tulis (sales saat di lapangan) dan spreadsheet Excel (warehouse & owner) tanpa integrasi antar dokumen.
2. **Tidak Real-Time** — owner tidak bisa memantau perkembangan trip sales secara langsung; data baru diketahui setelah sales kembali (multi-hari hingga 2 minggu).
3. **Rawan Kehilangan & Kesalahan Data** — buku tulis bisa hilang/basah di perjalanan, spreadsheet rawan salah copy-paste atau ter-overwrite tanpa audit trail.
4. **Sulit Audit Trail** — sulit menelusuri sumber data ketika ada selisih: stok di gudang ≠ stok terjual ≠ uang masuk.
5. **Sulit Mengelola Piutang Multi-Outlet** — outlet yang kredit dicatat manual; sales sering lupa siapa yang harus ditagih saat kembali ke rute.
6. **Tidak Ada Dasar Pengambilan Keputusan Berbasis Data** — owner tidak punya laporan top product, sales trend, atau forecasting; pengambilan keputusan produksi & distribusi berbasis intuisi.

---

## 3. Rumusan Masalah

> **Hubungan dengan Usulan Penelitian.** Dokumen ini adalah **rancangan produk**, bukan dokumen penelitian. Cakupannya sengaja melampaui [Usulan Penelitian](../Final%20UP%20-%20Fajri.pdf) karena dimaksudkan menjadi peta jalan pengembangan sistem sampai lengkap. Rumusan masalah di bawah merumuskan persoalan **produk secara utuh**; **persoalan yang dijawab penelitian** adalah Identifikasi Masalah pada UP §1.2, dengan tujuan pada UP §1.3.2. Cakupan yang benar-benar diimplementasikan dan diuji dinyatakan pada **§12.3 Batasan Implementasi — MVP 1**, beserta pemetaannya ke setiap tujuan penelitian.

1. Bagaimana merancang sistem informasi terintegrasi yang menghubungkan tiga peran (Owner, Warehouse Staff, Sales Staff) dalam satu alur kerja end-to-end? *(dijawab MVP 1)*
2. Bagaimana aplikasi mobile Sales tetap dapat melakukan transaksi penjualan di rute terpencil tanpa koneksi internet, kemudian melakukan sinkronisasi data tanpa duplikat saat koneksi tersedia kembali? *(dijawab MVP 1)*
3. Bagaimana sistem dapat melacak stok di berbagai lokasi (gudang, van sales, cargo dalam perjalanan, cargo dititip di loket) secara akurat dan real-time? *(MVP 1 mencakup gudang & van; cargo pasca-penelitian)*
4. Bagaimana sistem mendukung alur dokumen penjualan yang fleksibel antara mode konsinyasi (Quotation pending) dan mode penjualan langsung (Quotation success + Invoice langsung)? *(dijawab MVP 1)*
5. Bagaimana sistem dapat mencetak struk transaksi melalui printer thermal dengan dukungan ukuran kertas yang beragam (58 mm dan 80 mm, dengan lebar 32/42/48 kolom sesuai DPI printer)? *(dijawab MVP 1)*

---

## 4. Tujuan & Sasaran

### 4.1 Tujuan Umum
Membangun sistem informasi inventory & penjualan yang terintegrasi, real-time, dan offline-capable untuk mendukung operasional distribusi UMKM Aneka Snack Minang yang multi-provinsi.

### 4.2 Sasaran (SMART)

| ID | Sasaran | Indikator |
|---|---|---|
| S-01 | Mengintegrasikan pencatatan tiga peran dalam satu platform | 100% transaksi sales tercatat digital pada akhir fase Construction |
| S-02 | Mengurangi waktu input transaksi sales di outlet | Dari ≥ 5 menit (manual) menjadi ≤ 2 menit per transaksi |
| S-03 | Mengeliminasi duplikat data akibat retry koneksi | 0 duplikat dengan idempotency key UUID v4 |
| S-04 | Memberi owner visibilitas real-time terhadap operasional | Dashboard owner refresh data ≤ 5 detik p95 |
| S-05 | Mendukung transaksi offline di rute terpencil | Mobile dapat membuat ≥ 50 transaksi tanpa internet sebelum sync |
| S-06 | Mempercepat penagihan piutang melalui sistem | Sales dapat melihat outstanding invoice per outlet sebelum kunjungan |

---

## 5. Manfaat

### 5.1 Bagi UMKM Aneka Snack Minang
- Visibilitas operasional real-time bagi owner di kantor pusat Padang Panjang.
- Pengurangan beban administrasi (rekap manual) sales setelah kembali dari trip.
- Audit trail digital sebagai bukti transaksi dan pertanggungjawaban stok.
- Basis data historis untuk pengambilan keputusan produksi & penambahan rute.

### 5.2 Bagi Peneliti (Akademik)
- Penerapan metodologi Rational Unified Process (RUP) pada studi kasus UMKM nyata.
- Eksperimen integrasi tiga peran dengan **arsitektur modular monolith (Spring Boot) + REST API + klien offline-first**, dengan **batas antar modul yang ditegakkan secara otomatis (ArchUnit)** sebagai bukti empiris konsistensi arsitektur.
- Implementasi pola **idempotency** dan **adapter** (thermal printer multi-driver) sebagai kontribusi praktis.

### 5.3 Bagi Pengembangan Ilmu
- Studi kasus sistem distribusi multi-provinsi dengan tantangan konektivitas internet yang tidak stabil.
- Model data untuk operasional van canvasing dengan dukungan cargo dititip di loket ekspedisi.

---

## 6. Ruang Lingkup

Setelah alur bisnis didalami lebih jauh bersama owner pada Juli 2026, cakupan MVP 1 disesuaikan supaya cocok dengan kondisi operasi sebenarnya — rute panjang lintas provinsi dengan sistem van canvasing. Beberapa hal yang semula ditunda ternyata dibutuhkan sejak awal, yaitu pengiriman dan penitipan barang cargo, pencatatan biaya trip, serta penutupan trip berikut opname van dan setoran uang. Selain itu ada tiga hal baru: permintaan tambahan stok dari sales ke gudang, tukar barang (swap), dan pencatatan muatan per kardus/plastik.

Dua istilah yang gampang tertukar sengaja dibedakan. "Konsinyasi" berarti menitipkan barang ke outlet untuk dijual, dan invoicenya terbit belakangan saat dihitung. "Titip barang" berarti memarkir stok sementara karena van penuh — bisa di loket, outlet, bahkan rumah kenalan — untuk diambil lagi nanti, dan bukan untuk dijual. Stok van juga dikosongkan setiap trip, dan pembayaran tidak lagi harus menempel pada satu kunjungan.

Forecasting berprioritas lebih rendah karena jarang terpakai. Refund & saldo kredit pelanggan **dicabut seluruhnya** (amandemen 14 Agu 2026, §10.15): retur diselesaikan lewat swap, dan sistem ini tak mengenal deposit outlet.

### 6.1 In-Scope MVP v1 (Elaboration & Construction Awal)
- Autentikasi (login, refresh, logout) dengan JWT.
- Manajemen pengguna & role berbasis tabel `roles` dan `permissions` (RBAC granular).
- Manajemen master data: produk, kategori, outlet (+ approval), route, harga per (outlet, produk).
- Dashboard per peran.
- Sales flow offline: trip → van loading → activity (GPS check-in + foto) → quotation (konsinyasi/direct) → balance stock → invoice → receipt (multi-invoice allocation) → cetak struk thermal.
- Walk-in sale 1-klik (auto-create Quotation + Invoice + Receipt; wajib full payment + evidence bila non-cash).
- Checkout transition page + FOC (Free of Charge) opsional dengan wajib foto bukti.
- Production input sederhana (tanggal + batch).
- Stock movement & balance per (lokasi, kondisi `GOOD/OBBF/SPOILED`).
- Sinkronisasi data mobile ↔ backend dengan idempotency.
- Pengiriman cargo lewat ekspedisi, pengambilannya di loket, dan titip barang ketika van penuh (lokasinya bebas, kondisi barang apa pun, boleh diambil sebagian, dan bisa melewati batas trip), termasuk permintaan tambahan stok dari sales ke gudang.
- Biaya trip dan penutupan trip: gudang menghitung opname van, mengembalikan barang yang masih layak ke gudang, mencatat barang rusak sebagai kerugian sehingga van kosong, lalu setoran uang dicocokkan (kas seharusnya = tunai penjualan dikurangi biaya).
- Tukar barang (swap) untuk retur penjualan langsung yang sudah dibayar, dengan foto bukti dan tanpa perubahan uang.

### 6.2 In-Scope v2 (Construction Lanjutan)
- ~~Refund (tunai atau kredit) dengan persetujuan owner.~~ **DICABUT 14 Agu 2026** (§10.15) — retur diselesaikan lewat swap atau balance stock.
- ~~Saldo kredit pelanggan.~~ **DICABUT 14 Agu 2026** — tak punya sumber setelah refund hilang; sistem ini tak mengenal deposit outlet.
- Forecasting dan saran pemesanan ulang (moving average).
- Laporan piutang lanjutan per outlet. Aging dasar sendiri sudah masuk MVP 1 lewat FR-AR.

### 6.3 Out-of-Scope
- Bill of Materials (resep produksi, tracking bahan baku).
- Integrasi marketplace (Shopee, Tokopedia, dll).
- Integrasi payment gateway (Midtrans, Xendit, dll).
- Sistem komisi & gaji sales otomatis.
- Notifikasi push (FCM) — direncanakan future work.
- Multi-currency atau multi-bahasa.
- Mobile iOS — hanya Android (untuk v1).

---

## 7. Stakeholder & Aktor

### 7.1 Stakeholder Matrix

| Stakeholder | Tipe | Interest | Influence |
|---|---|---|---|
| Owner UMKM | Primary | Visibilitas operasional, profit | High |
| Warehouse Staff | Primary | Akurasi stok | High |
| Sales Staff | Primary | Mudah catat transaksi, cepat tagih | High |
| Outlet (toko/warung) | Secondary | Faktur jelas, layanan cepat | Medium |
| Pelanggan walk-in | Secondary | Struk pembelian | Low |
| Dosen Pembimbing | External | Kualitas akademik | High (untuk skripsi) |

### 7.2 Aktor Sistem

| Aktor | Platform | Tugas Pokok |
|---|---|---|
| **Owner** | Web (Next.js) | Monitoring dashboard, approve outlet baru, void receipt salah catat, kelola master data, lihat forecasting & laporan |
| **Warehouse Staff** | Web (Next.js) | Input production, van loading H-1, kelola cargo shipment, stock movement & opname, low stock alert |
| **Sales Staff** | Mobile Android (React Native) | Eksekusi trip: check-in outlet (GPS + foto), quotation, balance stock, walk-in sale, payment, expense, cetak struk |

### 7.3 Persona

#### 7.3.1 Persona Owner — Bapak Hasan
- Usia ~50 tahun, pendidikan SMA, pemilik UMKM 10 tahun.
- Sangat menguasai operasional dan jaringan outlet, namun terbatas dengan tools digital kompleks.
- Pain: terlambat tahu kalau ada sales yang underperform; sulit lihat tren penjualan; sulit verifikasi setoran sales.
- Tujuan: dashboard sederhana yang bisa dibuka di laptop/web tanpa training rumit.

#### 7.3.2 Persona Warehouse Staff — Mas Andi
- Usia ~30 tahun, pendidikan SMK, sudah biasa pakai Excel.
- Pain: rekap manual stok keluar/masuk membutuhkan ½ hari per minggu; sering selisih kecil tanpa tahu sebabnya.
- Tujuan: input stock movement cepat, ada riwayat per transaksi, low-stock alert otomatis.

#### 7.3.3 Persona Sales Staff — Uda Budi
- Usia ~28 tahun, pendidikan SMA, sudah biasa pakai smartphone Android (HP entry-level).
- Lapangan: berkendara van Suzuki Carry, rute Aceh ~14 hari.
- Pain: di pelosok Aceh sinyal internet 1 bar / hilang; menulis di buku rentan basah/hilang; sering harus hitung manual sisa stok van.
- Tujuan: aplikasi yang tetap jalan tanpa sinyal, transaksi cepat, otomatis cetak struk; navigasi sederhana untuk satu tangan saat di mobil.

---

## 8. Domain Glossary

| Istilah | Definisi |
|---|---|
| **Activity** | Unit kerja sales di 1 outlet visit, dimulai dengan check-in (GPS+foto) dan diakhiri dengan checkout (lalu complete) atau cancel. |
| **Balance Stock** | Menu di aplikasi mobile untuk menyelesaikan barang konsinyasi pada kunjungan berikutnya (biasanya trip berikutnya). Sales mencatat retur menurut kondisi barang (kembali masuk ke van); yang laku dihitung sebagai jumlah titip dikurangi retur, lalu invoicenya terbit dan quotation menjadi sukses. |
| **Cargo Shipment** | Pengiriman barang lewat ekspedisi (Indah Cargo, JNT, JNE) dari gudang ke titik strategis di rute untuk menambah stok van. Dibuat ketika sales mengajukan permintaan top-up. |
| **Cargo Pickup** | Pengambilan barang oleh sales di loket cargo di tengah rute. |
| **Titip Barang (parkir stok)** | Memarkir stok untuk sementara karena van penuh — bisa di loket cargo, outlet, atau tempat lain seperti rumah kenalan, tanpa memandang kondisi barang. Barang diambil lagi belakangan, boleh sebagian dan boleh pada trip berikutnya. Ini bukan untuk dijual, jadi berbeda dari konsinyasi. |
| **Checkout** | Langkah penutup sebuah kunjungan (setelah dokumen penjualan dicetak) atau setelah walk-in. Berisi ringkasan transaksi, pemberian FOC bila ada, dan catatan, lalu kunjungan ditandai selesai. Bukan dokumen resmi. Pembayaran tidak menjadi syarat checkout — kunjungan boleh selesai walau invoice belum lunas. |
| **Direct Sale (mode)** | Penjualan ke outlet langsung jadi invoice (Quotation `SUCCESS` + Invoice + Stock Movement) dalam satu langkah. |
| **FOC** | Free of Charge. Barang yang diberikan gratis kepada outlet atau walk-in customer (sampel produk, bonus promo, kompensasi komplain). Mengurangi stok van tetapi bukan revenue. Wajib upload foto bukti pemberian. Punya `doc_no` prefix `FC`. |
| **doc_no** | Nomor dokumen yang di-generate backend dengan format `[PREFIX]-{MMyy}-{6DIGIT}`, reset per tahun. |
| **Idempotency Key** | UUID v4 yang dikirim mobile pada setiap mutating request (POST/PUT/PATCH/DELETE). Backend wajib return cached response bila key sudah ada. |
| **Invoice** | Dokumen tagihan ke outlet, immutable, punya line items snapshot. |
| **Karak Kaliang** | Camilan tradisional Minang berbentuk angka 8 dari tepung beras yang digoreng. |
| **Keripik Sanjai** | Keripik singkong khas Bukittinggi/Padang Panjang dengan balado pedas. |
| **Konsinyasi (mode)** | Penjualan dengan cara menitipkan barang ke outlet untuk dijual (quotation berstatus menunggu). Invoicenya terbit belakangan saat balance stock, biasanya pada trip berikutnya. Sering disebut "sistem titip", tetapi berbeda dari titip barang yang sekadar parkir stok. |
| **OBBF** | Out-of-Best-Before. Kondisi stok yang sudah lewat tanggal best-before tapi belum expired; layak konsumsi tetapi prioritas dijual segera atau didiskon. |
| **Quotation** | Dokumen barang masuk ke outlet, status `PENDING` (titip) atau `SUCCESS` (sudah jadi invoice). |
| **Receipt** | Bukti pembayaran outlet. 1 receipt dapat melunasi >1 invoice (alokasi otomatis FIFO oldest-first). |
| ~~**Refund**~~ | ~~Pengembalian uang/credit ke outlet untuk barang yang sudah lunas tapi diretur.~~ **DICABUT 14 Agu 2026** (§10.15). Retur diselesaikan lewat **swap**; salah-catat penerimaan uang lewat **void receipt** (FR-PAY-09). |
| **Route** | Kumpulan outlet di area geografis yang di-assign ke sales (mis. Rute Aceh: Sumbar–Sumut–Aceh). |
| **Stock Condition** | Status fisik barang: `GOOD` (bagus), `OBBF` (lewat best-before), `SPOILED` (rusak). |
| **Stock In Slip** | Menu di aplikasi mobile untuk mencatat barang yang keluar dari van ke outlet. Ada pertanyaan "pakai invoice?" — ya berarti penjualan langsung, tidak berarti konsinyasi. Modenya ditentukan tiap transaksi oleh outlet, jadi outlet yang sama bisa berbeda mode antar kunjungan. |
| **Sales Documentation** | Langkah mencetak struk quotation dan invoice lewat printer thermal Bluetooth, dilakukan sebelum checkout dalam satu kunjungan. |
| **Swap (Tukar Barang)** | Penukaran barang satu banding satu untuk retur penjualan langsung yang sudah dibayar: barang rusak masuk ke van, barang bagus keluar, tanpa perubahan uang, dan invoice asalnya tetap. Foto bukti wajib. Ini bukan stock in slip baru. (Refund sudah tidak ada sama sekali sejak 14 Agu 2026.) |
| **Permintaan Top-up** | Permintaan sales dari lapangan untuk menambah stok saat van menipis, berisi produk, jumlah, dan usulan tujuan. Gudang mendapat notifikasi lalu memenuhinya lewat kiriman cargo, boleh sebagian atau ditolak. |
| **Setoran** | Penyerahan uang tunai dari sales ke owner saat trip ditutup. Sistem menghitung jumlah yang seharusnya disetor (tunai penjualan dikurangi biaya trip), lalu owner mencocokkannya dengan uang fisik. |
| **Tutup Trip** | Prosedur akhir saat van kembali: gudang menghitung opname van, mengembalikan barang layak ke gudang, mencatat barang rusak sebagai kerugian sampai van kosong, lalu setoran dicocokkan dan trip ditutup. |
| **Trip** | Satu siklus perjalanan sales ke sebuah rute, bisa beberapa hari sampai sekitar dua minggu untuk rute Aceh. Stok van dikosongkan setiap trip sehingga tidak ada sisa yang terbawa ke trip berikutnya. |
| **Van Loading** | Kegiatan H-1 saat gudang memuat barang ke van dan mencatat stok awalnya. Jumlah tiap produk diisi bebas (hanya barang bagus) dan dibatasi stok gudang. |
| **Walk-in Sale** | Penjualan langsung ke pembeli yang datang ke van. Sekali klik langsung membuat quotation, invoice, dan struk pembayaran. Wajib lunas, dan pembelinya tidak perlu terdaftar. |

---

## 9. User Stories

> User story menyatakan **apa yang diinginkan** pengguna; langkah-langkah rincinya —
> pre-condition, alur utama, alur alternatif, dan penanganan kegagalan — ada di
> [USE_CASE_MODEL.md](USE_CASE_MODEL.md), yang memetakan tiap use case kembali ke US dan FR di sini.

### 9.1 Owner
| ID | User Story |
|---|---|
| US-O-01 | Sebagai Owner, saya ingin melihat dashboard ringkasan harian/bulanan agar saya tahu performa bisnis tanpa perlu tanya satu per satu. |
| US-O-02 | Sebagai Owner, saya ingin approve outlet baru yang didaftarkan sales di lapangan agar data outlet tetap valid. |
| ~~US-O-03~~ | ~~Sebagai Owner, saya ingin approve atau reject refund request agar pengembalian uang terkontrol.~~ **DICABUT 14 Agu 2026** (§10.15). Kebutuhan mengoreksi uang dijawab **void receipt** (FR-PAY-09). |
| US-O-04 | Sebagai Owner, saya ingin set harga unik per outlet × produk agar bisa menutupi cost-of-delivery ke outlet jauh. |
| US-O-05 | Sebagai Owner, saya ingin melihat top product, sales trend, dan low-stock alert agar bisa keputusan produksi. |
| US-O-06 | Sebagai Owner, saya ingin melihat saran reorder berbasis moving average agar produksi tidak kurang/lebih. |
| US-O-07 | Sebagai Owner, saya ingin lihat ringkasan trip (penjualan, expense, setoran) agar bisa verifikasi setoran sales. |

### 9.2 Warehouse Staff
| ID | User Story |
|---|---|
| US-W-01 | Sebagai Warehouse Staff, saya ingin input production batch saat barang jadi masuk gudang agar stok terupdate. |
| US-W-02 | Sebagai Warehouse Staff, saya ingin catat van loading H-1 bersama sales agar stok awal van akurat. |
| US-W-03 | Sebagai Warehouse Staff, saya ingin buat cargo shipment ke titik rute agar sales bisa top-up stok di perjalanan. |
| US-W-04 | Sebagai Warehouse Staff, saya ingin input stock movement (in/out/adjustment) dengan kondisi (good/obbf/spoiled) agar stok akurat per kondisi. |
| US-W-05 | Sebagai Warehouse Staff, saya ingin melakukan stock opname periodik dan input discrepancy agar stok fisik = stok sistem. |
| US-W-06 | Sebagai Warehouse Staff, saya ingin notifikasi low-stock agar bisa berkoordinasi produksi. |

### 9.3 Sales Staff
| ID | User Story |
|---|---|
| US-S-01 | Sebagai Sales Staff, saya ingin login di HP saya dan tetap valid selama trip berjalan (refresh token) tanpa perlu login ulang setiap hari. |
| US-S-02 | Sebagai Sales Staff, saya ingin lihat daftar outlet di rute saya beserta harga produk untuk masing-masing outlet agar tidak salah harga. |
| US-S-03 | Sebagai Sales Staff, saya ingin check-in di outlet dengan GPS + foto sebagai bukti kunjungan. |
| US-S-04 | Sebagai Sales Staff, saya ingin catat penjualan ke outlet baik mode konsinyasi maupun direct sale dengan satu workflow yang sama. |
| US-S-05 | Sebagai Sales Staff, saya ingin catat barang return dari outlet (good/obbf/spoiled) di kunjungan berikutnya dan sistem otomatis generate invoice yang laku. |
| US-S-06 | Sebagai Sales Staff, saya ingin terima pembayaran outlet yang melunasi >1 invoice sekaligus dengan alokasi otomatis. |
| ~~US-S-07~~ | ~~Sebagai Sales Staff, saya ingin request refund saat outlet retur barang yang sudah invoice.~~ **DICABUT 14 Agu 2026** — retur dijawab **swap** (tukar barang), bukan uang. |
| US-S-08 | Sebagai Sales Staff, saya ingin jual ke walk-in customer cepat dengan 1 klik dan cetak struk. |
| US-S-09 | Sebagai Sales Staff, saya ingin cancel activity bila outlet tutup (rest hour), data dirollback, saya pindah ke outlet lain. |
| US-S-10 | Sebagai Sales Staff, saya ingin catat pengeluaran trip (BBM, makan, parkir) langsung di HP agar tidak lupa. |
| US-S-11 | Sebagai Sales Staff, saya ingin tetap bisa catat transaksi tanpa sinyal dan otomatis sync saat ada sinyal — tidak boleh duplikat. |
| US-S-12 | Sebagai Sales Staff, saya ingin cetak struk thermal dengan profil kertas yang sesuai printer saya (58 mm atau 80 mm). |
| US-S-13 | Sebagai Sales Staff, saya ingin pickup cargo di loket di tengah rute dan catat masuk ke van; bila van penuh, titip cargo dulu. |
| US-S-14 | Sebagai Sales Staff, saya ingin daftarkan outlet baru di lapangan, dikirim ke owner untuk approval. |
| US-S-15 | Sebagai Sales Staff, saya ingin tutup trip dengan input opname akhir van + setor uang. |
| US-S-16 | Sebagai Sales Staff, saya ingin melewati halaman Checkout setelah payment/walk-in untuk review ringkasan transaksi dan opsional memberikan FOC (sampel/bonus) ke outlet/customer. |
| US-S-17 | Sebagai Sales Staff, saya ingin upload foto bukti pemberian FOC agar pertanggungjawaban ke owner jelas. |
| US-O-08 | Sebagai Owner, saya ingin melihat total FOC yang diberikan per trip / per sales / per outlet agar bisa kontrol pengeluaran tidak berlebihan. |
| US-O-09 | Sebagai Owner, saya ingin melihat audit log perubahan data sensitif (outlet, harga, receipt, user) untuk akuntabilitas dan investigasi dispute. |
| US-O-10 | Sebagai Owner, saya ingin mengelola konfigurasi global (logo, alamat UMKM, default threshold, dll) agar tidak perlu coding ulang setiap kali kebijakan berubah. |
| US-O-11 | Sebagai Owner, saya ingin melihat ranking performance sales dengan berbagai KPI agar bisa evaluasi periodik & rencanakan insentif. |
| US-O-12 | Sebagai Owner, saya ingin menerima notifikasi in-app untuk approval pending dan low stock agar bisa respons cepat tanpa harus klik menu satu per satu. |
| US-O-13 | Sebagai Owner, saya ingin export laporan ke PDF atau Excel untuk diserahkan ke akuntan / audit pajak. |
| US-O-14 | Sebagai Owner, saya ingin bulk import master data via CSV agar tidak input manual ratusan baris saat onboarding outlet/produk baru. |
| US-O-15 | Sebagai Owner, saya ingin monitor trip aktif secara real-time (lokasi GPS, aktivitas, dokumen baru) agar tahu progres sales tanpa harus menelepon. |

---

## 10. Persyaratan Fungsional

Setiap FR diberi prioritas MoSCoW: **(M)** Must-Have MVP v1, **(S)** Should-Have v2, **(C)** Could-Have, **(W)** Won't-Have (future).

Beberapa penyesuaian prioritas dan penambahan fitur menyusul pendalaman alur bisnis (Juli 2026). Yang dinaikkan menjadi wajib MVP 1: FR-CARGO (kirim/ambil cargo dan titip barang), FR-EXP (biaya trip), FR-TRIP-03 (tutup trip dan setoran), serta FR-WH-03 (opname gudang, plus opname van akhir trip yang dikerjakan gudang) — semuanya dibutuhkan untuk operasi rute panjang dan pencocokan setoran. FR-CARGO juga diperluas: titip barang kini bisa di tempat mana saja, kondisi barang apa pun, boleh diambil sebagian, dan bisa melewati batas trip; ini berbeda dari konsinyasi.

Ada tiga fitur baru. FR-TOPUP: sales meminta tambahan stok saat van menipis, gudang mendapat notifikasi lalu memenuhinya lewat kiriman cargo (bisa penuh, sebagian, atau ditolak). FR-SWAP: tukar barang satu banding satu untuk retur penjualan langsung yang sudah dibayar — barang rusak masuk van, barang bagus keluar, foto wajib, dan uang tidak berubah. FR-PACK: muatan dicatat sebagai packing list per kardus/plastik.

Beberapa klarifikasi lain: konsinyasi dihitung pada kunjungan berikutnya (biasanya trip berikutnya), stok van dikosongkan setiap trip, dan pembayaran berdiri sendiri sehingga boleh dilakukan sebelum atau sesudah kunjungan, bahkan pada kunjungan penagihan tersendiri. FR-REFUND **dicabut seluruhnya** 14 Agu 2026 (§10.15).

### 10.1 FR-AUTH — Autentikasi & Session
| ID | Deskripsi | Acceptance Criteria | MoSCoW |
|---|---|---|---|
| FR-AUTH-01 | Login dengan email + password | Given user terdaftar dengan email & password, When POST `/auth/login` dengan kredensial benar, Then return JWT access (TTL 1h) + refresh (TTL 30d) + profil user + role. | M |
| FR-AUTH-02 | Refresh token | Given refresh token valid, When POST `/auth/refresh`, Then return new access token + (rotation) new refresh token. | M |
| FR-AUTH-03 | Validasi session | Given access token valid, When GET `/auth/me`, Then return current user + role + permissions. | M |
| FR-AUTH-04 | Logout | Given access token, When POST `/auth/logout`, Then refresh token di-revoke server-side. | M |

### 10.2 FR-RBAC — Role-Based Access Control
| ID | Deskripsi | Acceptance Criteria | MoSCoW |
|---|---|---|---|
| FR-RBAC-01 | Tabel `roles` dengan 3 role default (OWNER, WAREHOUSE_STAFF, SALES_STAFF). | Role ter-seed via migration. | M |
| FR-RBAC-02 | Tabel `permissions` granular per `resource:action` (mis. `outlet:create`, `outlet:delete`, `receipt:void`). | Permissions ter-seed via migration. | M |
| FR-RBAC-03 | Mapping `role_permissions` (M:N) — owner punya semua, warehouse punya subset stock+production, sales punya subset trip+activity+sales. | Mapping ter-seed via migration. | M |
| FR-RBAC-04 | Backend enforce permission di endpoint via filter/interceptor. | Request tanpa permission → 403 Forbidden. | M |
| FR-RBAC-05 | Frontend route guard mengarahkan ke halaman yang sesuai izin. | Pengguna membuka URL yang izinnya tidak ia punya → `/403` (sesi sah, hanya kurang izin), bukan `/login`. Dikoreksi 11 Agu 2026: acceptance lama berbunyi "sales → redirect ke dashboard sales", padahal sales tidak punya layar web sama sekali (lihat FR-RBAC-06). | M |
| FR-RBAC-06 | Login menegakkan pasangan role × platform: OWNER & WAREHOUSE_STAFF hanya WEB, SALES_STAFF hanya MOBILE. | Given kredensial benar, When login dari platform yang tidak sesuai role, Then **403 `AUTH_PLATFORM_NOT_ALLOWED`** dan tidak ada sesi/token yang terbit. Diperiksa SESUDAH verifikasi kredensial agar beda pesan error tidak membocorkan role sebuah email. | M |

### 10.3 FR-DASH — Dashboard
| ID | Deskripsi | Acceptance Criteria | MoSCoW |
|---|---|---|---|
| FR-DASH-01 | Owner dashboard: total sales hari/bulan, top 5 product, sales trend chart 30 hari, recent orders, low-stock count, total outstanding receivables, trip aktif. | Endpoint `GET /dashboard/owner` return semua KPI dalam 1 response. | M |
| FR-DASH-02 | Warehouse dashboard: total products, stock value (qty × harga base), today's movements (in/out/adjust), low-stock items list, recent movements. | Endpoint `GET /dashboard/warehouse` return semua KPI. | M |
| FR-DASH-03 | Sales dashboard: capaian **trip yang sedang dijalani** pada periode terpilih (hari ini / trip ini / bulan ini) — penjualan, penagihan, biaya, top products by me, recent orders, ringkasan trip aktif; ditambah kunjungan hari ini vs rencana rute, sisa outlet, dan piutang saya (SALDO lintas trip, sengaja tidak ikut periode). | Endpoint `GET /dashboard/sales?period=today\|trip\|month` (baku `today`) return seluruh KPI dalam 1 response, dilingkupi trip berjalan milik sales yang login — identitas diambil dari token, bukan parameter. Dua angka terpisah "today/month" DIGANTI satu `totalSales` yang mengikuti `?period=`: dua mekanisme untuk hal yang sama membuat pembaca berikutnya tidak tahu mana yang menang. | M |

### 10.4 FR-MD — Master Data
| ID | Deskripsi | Acceptance Criteria | MoSCoW |
|---|---|---|---|
| FR-MD-01 | CRUD kategori produk. | **Owner** dapat create/update/delete; warehouse & sales hanya read. ~~Owner & warehouse~~ — **amandemen 13 Agu 2026**, satu paket dengan FR-MD-02 di bawah: gudang tak punya layar master data dan izinnya dicabut. | M |
| FR-MD-02 | CRUD produk (nama, SKU, kategori, base price, satuan, deskripsi). | **Owner** dapat create/update/delete; warehouse & sales hanya read. ~~Owner & warehouse~~ — **amandemen 13 Agu 2026**: hak create/update dicabut dari warehouse. Alasannya bukan kebijakan baru melainkan kenyataan yang tak berubah sejak awal — menu gudang tak pernah memuat Produk/Kategori/Outlet, dan shell `(owner)` menuntut `dashboard:view_owner` yang gudang tak punya, sehingga izin itu **tidak bisa dipakai dari mana pun**. Ikut dicabut: `category:create/update` dan `outlet:create/update` — yang terakhir bahkan tak pernah diminta FR mana pun (FR-MD-03 menyebut Owner & sales saja). UC-W-08 dihapus dari katalog use case bersama amandemen ini (USE_CASE_MODEL §2). | M |
| FR-MD-03 | CRUD outlet (nama, alamat, kota, provinsi, kontak, status). | Owner dapat create/update/delete; sales hanya create — dan sejak 2 Sep 2026 outletnya lahir langsung `ACTIVE` (persetujuan dicabut). | M |
| FR-MD-04 | Approve outlet (sales-created outlet) | Owner POST `/outlets/{id}/approve` → status `ACTIVE`. | M |
| FR-MD-05 | CRUD route + assign outlets + assign sales. | Owner only. | M |
| FR-MD-06 | CRUD users + assign role. | Owner only. | M |

### 10.5 FR-PRICE — Price Code (Harga per Golongan Pelanggan)

> **Revisi 9 Agu 2026.** Ketiga requirement di bawah semula menetapkan harga per
> pasangan (outlet, produk). Model itu diganti PRICE CODE — daftar harga bernama
> yang dipakai bersama banyak outlet — karena harga di lapangan ditetapkan per
> *golongan pelanggan* (grosir vs eceran), bukan per toko. Model lama memaksa owner
> menyalin angka yang sama ke puluhan outlet, dan menaikkan harga grosir berarti
> menyunting setiap outlet satu per satu — pekerjaan yang tidak akan pernah selesai
> konsisten.

| ID | Deskripsi | Acceptance Criteria | MoSCoW |
|---|---|---|---|
| FR-PRICE-01 | CRUD price code (daftar harga bernama) + isinya (harga per produk). Owner-only lewat keluarga permission `price_code:*`. | `master.price_codes` (kode unik antar baris aktif) + `master.price_code_items` (unique `price_code_id`+`product_id`). `PUT /price-codes/{id}/items` mengganti SELURUH isi; produk yang tidak dikirim kehilangan harga khususnya. Hapus DITOLAK 400 selama masih dipakai outlet. | M |
| FR-PRICE-02 | Bulk update harga via spreadsheet/CSV upload. | **DITUNDA** — endpoint bulk lama dihapus bersama modelnya. Bila digarap, targetnya `price_code_items` (kolom: price_code, product_sku, price), bukan lagi per outlet. | S |
| FR-PRICE-03 | Outlet di-assign ke SATU price code (boleh kosong); harga efektif jatuh ke `products.base_price` bila tak ditemukan. | `outlets.price_code_id` nullable. Resolusi `PriceClient.getEffectivePrice`: (1) produk terdaftar di price code outlet → harga code; (2) terdaftar-tidak → base_price; (3) outlet tanpa code → base_price untuk seluruh produk. Ketiga jalur ber-test. | M |

> **Tidak termasuk:** penjadwalan & riwayat harga. `price_code_items` sengaja tanpa
> dimensi waktu — invoice lama sudah menyimpan harganya sendiri (`quotation_items.unit_price`).

### 10.6 FR-PROD — Production
| ID | Deskripsi | Acceptance Criteria | MoSCoW |
|---|---|---|---|
| FR-PROD-01 | Input production batch: product, qty, batch_code, production_date. | Warehouse POST `/production-batches` → auto-generate `doc_no` prefix `PB`, stock movement IN ke warehouse. | M |
| FR-PROD-02 | List production batches dengan filter tanggal & produk. | Owner & warehouse dapat akses; sales tidak. | M |

### 10.7 FR-WH — Warehouse Stock
| ID | Deskripsi | Acceptance Criteria | MoSCoW |
|---|---|---|---|
| FR-WH-01 | Stock movement IN / OUT / ADJUSTMENT / TRANSFER antar `stock_locations` dengan kondisi (GOOD/OBBF/SPOILED). | Setiap movement punya `ref_type` dan `ref_id`; mengubah `stock_balances`. | M |
| FR-WH-02 | Lihat stock balance per (lokasi, produk, kondisi). | Endpoint `GET /stock/balances` paginated, filter location/product/condition. | M |
| FR-WH-03 | Stock opname di gudang: input qty fisik per produk per kondisi, sistem hitung discrepancy, generate adjustment. | Opname auto-generate `doc_no` prefix `OP`. | S |
| FR-WH-04 | Low-stock alert: bila qty good di warehouse < threshold per produk, tampilkan di dashboard warehouse & owner. | Threshold di-set per produk (kolom `low_stock_threshold`). | M |

### 10.8 FR-TRIP — Trip Lifecycle

Seluruh FR-TRIP termasuk MVP 1, dan FR-TRIP-03 (tutup trip, opname, setoran) kini berprioritas wajib. Stok van dikosongkan setiap trip, dan jumlah muatan diisi bebas dalam bentuk packing list per kardus/plastik (lihat FR-PACK). Saat trip ditutup, gudang menghitung opname van, mengembalikan barang layak ke gudang, dan mencatat barang rusak sebagai kerugian sehingga van kosong; owner lalu mencocokkan setoran (kas seharusnya = tunai penjualan dikurangi biaya) dan menutup trip.

| ID | Deskripsi | Acceptance Criteria | MoSCoW |
|---|---|---|---|
| FR-TRIP-01 | Owner create trip: pilih route, pilih sales, set tanggal berangkat. | Trip status `PLANNED`. Setiap trip terikat satu `stock_locations` bertipe `VAN` milik sales (dipakai ulang lintas-trip, dikosongkan tiap tutup). | M |
| FR-TRIP-02 | Van loading H-1 (Warehouse): input packing list (kardus/plastik) qty per produk (GOOD). | Stock movement `TRANSFER` (agregat pcs): OUT warehouse, IN van. Trip status → `IN_PROGRESS`. | M |
| FR-TRIP-03 | Tutup trip: **Warehouse** opname akhir van + transfer sisa layak balik gudang + write-off rusak (van=0); **Owner** verifikasi setoran (`Σ tunai − Σ expense`) & tutup. | Trip status → `CLOSED`. Auto-generate `doc_no` prefix `TR`. | **M** |
| FR-TRIP-04 | List trip per sales / per status. | Sales hanya lihat trip-nya sendiri. | M |

### 10.9 FR-CARGO — Cargo Handling & Titip Barang

Cargo dan titip barang kini menjadi fitur wajib MVP karena penting untuk rute panjang. Titip barang tidak lagi terbatas di loket cargo — sales bisa memarkir stok dengan kondisi apa pun di tempat mana saja, lalu mengambilnya lagi belakangan, bahkan pada trip berikutnya. Ini berbeda dari konsinyasi. Data cargo maupun titip dicatat dalam bentuk packing list (lihat FR-PACK).

| ID | Deskripsi | Acceptance Criteria | MoSCoW |
|---|---|---|---|
| FR-CARGO-01 | Warehouse create cargo shipment: pilih trip, ekspedisi, packing list (kardus/plastik) qty per produk, no resi, tujuan loket, berat total. | Stock movement OUT warehouse, IN `CARGO_IN_TRANSIT` (agregat pcs). `doc_no` prefix `CG`. | **M** |
| FR-CARGO-02 | Sales pickup cargo di loket: konfirmasi qty diterima per produk. | Stock movement OUT `CARGO_IN_TRANSIT`, IN van. Shipment → `PICKED_UP`. | **M** |
| FR-CARGO-03 | **Titip barang**: bila van penuh, sales titip stok (kondisi bebas) di tempat ad-hoc (loket/outlet/lainnya). | `stock_titips`(+items packing list); movement OUT van/cargo → IN lokasi titip `CARGO_TITIP` ad-hoc. | **M** |
| FR-CARGO-04 | Ambil kembali titip (sebagian/penuh), bisa lintas-trip. | Movement OUT lokasi titip, IN van; `picked_qty` naik; status `PICKED_UP` saat habis. | **M** |

### 10.9a FR-TOPUP — Permintaan Top-up
| ID | Deskripsi | Acceptance Criteria | MoSCoW |
|---|---|---|---|
| FR-TOPUP-01 | Sales buat permintaan top-up dari lapangan (produk + qty pcs + usulan tujuan) saat van menipis. | `topup_requests` status `PENDING`; notifikasi `TOPUP_PENDING` ke warehouse. | M |
| FR-TOPUP-02 | Warehouse memenuhi via cargo shipment (input tujuan aktual) — boleh sebagian atau tolak (alasan). | Request → `FULFILLED`/`PARTIALLY_FULFILLED`/`REJECTED`; tertaut `cargo_shipments`. | M |

### 10.9b FR-SWAP — Tukar Barang
| ID | Deskripsi | Acceptance Criteria | MoSCoW |
|---|---|---|---|
| FR-SWAP-01 | Sales rekam swap **1:1 produk yang sama** atas barang yang sudah **TERTAGIH** — dua sumbernya: retur penjualan langsung, dan **kelebihan retur konsinyasi** yang ditolak FR-BAL-05. X unit kondisi-retur masuk van + X `GOOD` keluar van; **foto bukti wajib**. | Movement pasangan `ref_type=SWAP` (nol uang, tagihan tetap, lokasi ledger outlet tak tersentuh); `swaps`(+items,+photos) menunjuk **slip** (`quotation_id`), bukan invoice. | M |

### 10.9c FR-PACK — Packing List Kardus/Plastik
| ID | Deskripsi | Acceptance Criteria | MoSCoW |
|---|---|---|---|
| FR-PACK-01 | Dokumen bulk (van loading, cargo, titip) dicatat sebagai **packing list**: per kardus/plastik → label, tipe (KARDUS/PLASTIK/LOOSE), produk, kondisi, qty (pcs), berat. | Boleh **multi-baris per produk** (isi kardus variatif); identitas kardus tak dilacak di stok. | M |
| FR-PACK-02 | Satuan akuntansi & **jual tetap pcs**; efek stok diagregasi per (produk, kondisi). | Kardus/plastik/berat hanya info logistik di dokumen bulk, bukan di `stock_balances`. | M |

### 10.10 FR-ACT — Activity
> **Activity** adalah unit kerja sales di satu kunjungan outlet — wadah bagi transaksi, retur, dan FOC yang terjadi di outlet tersebut. Skema mewajibkan keberadaannya bagi retur (`activity_stock_returns.activity_id` bersifat `NOT NULL`). Seluruh FR-ACT termasuk MVP 1.

| ID | Deskripsi | Acceptance Criteria | MoSCoW |
|---|---|---|---|
| FR-ACT-01a | Sales start activity di outlet: catat outlet, trip, waktu check-in, sales user. | Status activity → `STARTED`. | M |
| FR-ACT-01b | Capture GPS (lat/long) + foto bukti saat check-in. | Keduanya **opsional** (revisi 12 Agu 2026): bila device gagal *lock* GPS dalam 10 detik, `check_in_lat`/`check_in_lng` tetap `NULL`. **Foto juga tidak lagi wajib** — mewajibkannya menghalangi penjualan di tempat bersinyal buruk, persis tempat yang paling sering dikunjungi, dan `kind = WALK_IN` tak punya outlet untuk difoto. | M |
| FR-ACT-01c | Activity punya `kind` ∈ (`OUTLET_VISIT`, `WALK_IN`); walk-in ber-`outlet_id` NULL dan dibuat lewat **`POST /activities` ber-`kind`** (26 Agu 2026 — sebelumnya dijanjikan implisit dari `POST /walk-in-sales`, dan endpoint itu dicabut). `kind` disilang-validasi dengan `outletId`, tidak disimpulkan darinya. | Owner bisa melihat SATU lini masa per trip lewat `GET /activities?tripId=`, memuat kunjungan outlet dan walk-in berdampingan. | M |
| FR-ACT-01d | Sales memilih `service_type` ∈ (`NORMAL`, `CLOSED`) **saat check-in**. | `CLOSED` → activity langsung `COMPLETED` dan **tidak boleh punya transaksi apa pun** (quotation/retur/FOC/receipt ditolak). Wajib `NORMAL` bila `kind = WALK_IN`. | M |
| FR-ACT-02 | Sales complete activity setelah selesai semua transaksi di outlet. | Status → `COMPLETED`. | M |
| FR-ACT-03 | Sales cancel activity **karena catatannya keliru** (mis. salah pilih outlet, salah input): rollback total — anggap tidak terjadi. | Status → `CANCELED`. Quotation di-void, invoice direct → `VOID`, stock movement di-revert, FOC yang menempel ikut batal. Receipt ikut di-void **hanya bila** alokasinya tidak menyentuh invoice di luar activity ini; bila menyentuh → **422 `RECEIPT_SPANS_OTHER_INVOICES`**. | M |
| FR-ACT-04 | Satu outlet boleh punya **beberapa** activity dalam satu trip. | Tutup saat jalan pergi lalu buka saat jalan pulang → dua baris (`CLOSED` lalu `NORMAL`); begitu pula setelah cancel. Tiap activity independen; `CANCELED` & `COMPLETED` adalah status akhir, jadi check-in diulang. **Metrik "outlet dikunjungi" = outlet BERBEDA yang punya ≥1 activity `NORMAL`+`COMPLETED`**, bukan jumlah baris activity. | M |

> **Kenapa outlet tutup TIDAK memakai cancel** (revisi 12 Agu 2026). Alur lama adalah
> check-in lalu cancel. Itu keliru: outlet tutup adalah **hasil kunjungan yang sah dan
> benar-benar terjadi**, sedangkan `CANCELED` bermakna "catatan ini keliru, tiadakan".
> Menyatukan keduanya membuat satu status memikul dua arti, dan owner tak bisa membedakan
> sales yang mendatangi outlet tertutup dari sales yang salah input lalu membatalkan —
> padahal yang pertama adalah kerja yang patut dihargai. Check-in tetap dilakukan meski
> outletnya tutup: GPS & foto itulah bukti ia benar-benar mendatanginya.
| FR-ACT-05 | Upload foto outlet ke server (queue offline → sync). | Foto disimpan di storage (file system / S3-compatible); dikompresi < 500 KB sebelum upload (§11, R-07). | M |

### 10.11 FR-SALES — Sales Transaction
> **Seluruh FR-SALES termasuk MVP 1** — mencakup **kedua mode transaksi ke outlet** (konsinyasi & direct sale) serta penjualan ke konsumen akhir (walk-in), memenuhi Tujuan Penelitian #6: *"transaksi ke outlet maupun konsumen akhir"*.

| ID | Deskripsi | Acceptance Criteria | MoSCoW |
|---|---|---|---|
| FR-SALES-01 | **Stock In Slip menu**: sales input qty produk yang dimasukkan ke outlet, modal tanya "Confirm with invoice?". | Modal ada 2 opsi: YA / TIDAK. | M |
| FR-SALES-02 | **Konsinyasi** (*sistem titip* — untuk DIJUAL, beda dari "titip barang"/parkir): pilih TIDAK → create Quotation status `PENDING` + stock movement OUT dari van. Invoice belum terbit; diterbitkan saat Balance Stock (FR-BAL-03), umumnya **trip berikutnya** (Quotation PENDING lintas-trip). | Quotation auto-generate `doc_no` prefix `SI`. | M |
| FR-SALES-03 | **Direct sale** (invoice langsung): pilih YA → create Quotation `SUCCESS` + Invoice (items snapshot) + stock movement OUT dari van. | Quotation `doc_no` prefix `SI`; Invoice auto-generate `doc_no` prefix `IN`. | M |
| FR-SALES-04 | Invoice immutable, punya line items snapshot (product, qty, unit_price, subtotal). | Snapshot saat invoice dibuat. | M |
| FR-SALES-05 | List invoice outstanding per outlet (untuk payment menu). | Endpoint `GET /invoices?outletId=X&status=UNPAID,PARTIAL`. | M |
| FR-SALES-06 | Walk-in sale: `customer_name`/`customer_phone` (keduanya opsional), pilih produk + qty, terima tunai & transfer, upload bukti bila transfer > 0. **Bentuk 1-klik DICABUT 26 Agu 2026** — ia KUNJUNGAN ber-`kind = WALK_IN` yang memakai rantai dokumen yang sama dengan kunjungan outlet (`/activities` → `/quotations` → `/receipts` → `/checkout`). Rantai kedua yang mirip akan menyimpang dari yang pertama tepat pada aturan yang paling jarang disentuh, dan yang menyimpang di sana adalah uang. | Slip walk-in wajib langsung ditagihkan (konsinyasi ditolak), barangnya `OUT` keluar ledger, dan **wajib dibayar lunas** — ditegakkan pada kuitansi (tak boleh dicicil) DAN pada penutupannya (tak boleh ditutup selagi bersisa). Harga dari price code ber-`code` `Walk-In`, fallback `base_price`. | M |

### 10.12 FR-BAL — Balance Stock

> **Termasuk MVP 1.** Balance Stock adalah penutup alur konsinyasi (FR-SALES-02): tanpa ini, quotation berstatus `PENDING` tidak pernah menjadi invoice sehingga barang yang laku tidak tertagih dan tidak muncul pada debtor aging (Tujuan Penelitian #9). Retur dicatat pada `activity_stock_returns`, sehingga membutuhkan activity minimal (FR-ACT-01a) — bukan GPS/foto.

| ID | Deskripsi | Acceptance Criteria | MoSCoW |
|---|---|---|---|
| FR-BAL-01 | Sales akses Balance Stock menu untuk outlet yang punya slip terbuka. | Tampil **satu** slip outlet itu yang belum di-balance — invariannya paling banyak SATU slip terbuka per outlet, dan itulah yang membuat menu ini punya jawaban tunggal dan bisa benar-benar hilang. | M |
| FR-BAL-02 | Bila last quotation status `PENDING`: input return per item per kondisi (good/obbf/spoiled). | Sistem hitung qty laku = qty_quotation − qty_return. | M |
| FR-BAL-03 | Setelah submit balance stock pada quotation PENDING: auto-create Invoice untuk qty laku. Quotation status → `SUCCESS`, `is_returned=true`. Stock movement IN dari outlet ke van. | Invoice auto-generate `doc_no` prefix `IN`. | M |
| FR-BAL-04 | Bila last quotation status `SUCCESS`: hanya stock return (movement) IN ke van. **Tidak ada jalur uang** — refund dicabut (§10.15), jadi barang yang sudah dibayar dan diretur diselesaikan lewat **swap**. | Tidak ada perubahan invoice. | M |
| FR-BAL-05 | **Retur tidak boleh melebihi isi slip** per produk; kelebihannya diarahkan ke menu Swap (FR-SWAP-01). | Server menolak 422 `RETURN_EXCEEDS_QUOTATION`, dan layar mengatakan ke mana kelebihannya dicatat — bukan sekadar menolak angkanya. Sebabnya: barang yang dikembalikan lebih banyak daripada isi slip berasal dari tumpukan LAIN di toko yang sama — barang yang sudah TERTAGIH di kunjungan sebelumnya — dan memperlakukannya sebagai retur akan mengurangi tagihan atas uang yang sudah masuk. | M |

### 10.13 FR-PAY — Payment & Receipt Allocation
| ID | Deskripsi | Acceptance Criteria | MoSCoW |
|---|---|---|---|
| FR-PAY-01 | Payment menu: tampil daftar invoice outlet yang outstanding (UNPAID / PARTIAL). | Sales pilih ≥1 invoice. | M |
| FR-PAY-02 | Setelah pilih invoice, tampil total terutang. | Sistem hitung sum (sisa) invoice yang dipilih. | M |
| FR-PAY-03 | Input cash_amount + transfer_amount (boleh kombinasi). Bila transfer > 0 → wajib transfer_ref + upload evidence. | Validasi field. | M |
| FR-PAY-04 | Total bayar boleh < total terutang (partial). | Bila partial, alokasi FIFO oldest-first. | M |
| FR-PAY-05 | Sistem alokasi otomatis FIFO: invoice tertua dilunasi dulu sampai uang habis. Setiap alokasi tercatat di `receipt_invoice_allocations`. | Contoh: 3 invoice @ Rp 100k, bayar 250k → invoice 1 & 2 lunas, invoice 3 partial 50k. | M |
| FR-PAY-06 | Update invoice.status berdasarkan total allocated: UNPAID / PARTIAL / PAID. | Trigger di-handle service layer. | M |
| FR-PAY-07 | Receipt auto-generate `doc_no` prefix `OR`. | | M |
| FR-PAY-08 | Cetak struk thermal setelah receipt dibuat. | Opsional di mobile UX. | M |
| FR-PAY-09 | **Owner** bisa membatalkan receipt yang salah dicatat: `POST /receipts/{id}/void` (`receipt:void`), alasan **wajib**. | Given receipt `ACTIVE`, When owner void dengan alasan, Then `receipts.status = VOID` + `voided_at`/`voided_by_user_id`/`void_reason` terisi, **SELURUH** alokasinya dibalik (`invoices.paid_amount` dikurangi), dan status tiap invoice dihitung ulang: `0` → `UNPAID`, `0 < paid < total` → `PARTIAL`, `= total` → `PAID`. Void kedua → **422 `RECEIPT_ALREADY_VOID`**. | M |
| FR-PAY-10 | Void bersifat **lunak**: baris receipt & alokasinya tidak dihapus, dan receipt `VOID` diabaikan seluruh perhitungan uang. | Ringkasan penjualan (§8.4b), piutang (§13), dan setoran trip (§6.1) tidak menghitung receipt `VOID`; daftar & audit tetap menampilkannya. | M |

> **Kenapa FR-PAY-09 ada, dan kenapa Owner.** Sebelumnya `receipts` tak punya status sama
> sekali — sekali tertulis ia permanen, sehingga receipt yang salah input tidak punya jalan
> koreksi mana pun. Memakai refund sebagai gantinya keliru: ia mengarang kejadian "pelanggan
> bayar lalu kami kembalikan" yang tak pernah terjadi. (Refund sendiri dicabut 14 Agu 2026,
> §10.15 — FR-PAY-09 kini SATU-SATUNYA jalan koreksi uang masuk.)
>
> Wewenangnya Owner karena membatalkan penerimaan uang sama sensitifnya dengan
> mengembalikannya. Yang menentukan:
> void receipt **tidak menggerakkan stok**, jadi penyalahgunaannya tak tertangkap opname van,
> dan rekonsiliasi setoran pun buta terhadapnya sebab setoran-seharusnya ikut turun sebesar
> receipt yang di-void. Bandingkan dengan cancel activity `WALK_IN`, yang mengembalikan barang
> ke van sehingga selisihnya **tertangkap** opname — itulah sebabnya yang satu boleh dilakukan
> sales sendiri dan yang lain tidak.

### 10.13.A FR-CHK — Checkout (Mobile Transition Step)
| ID | Deskripsi | Acceptance Criteria | MoSCoW |
|---|---|---|---|
| FR-CHK-01 | Setelah payment di activity (atau setelah walk-in sale), mobile transisi ke halaman Checkout yang menampilkan ringkasan transaksi (quotation/invoice/receipt) dan opsi tambah FOC. | Halaman muncul otomatis setelah payment sukses. | M |
| FR-CHK-02 | Checkout tidak menulis dokumen sendiri (tidak ada `doc_no`); hanya UI transition. | Tidak ada tabel `checkouts`. | M |
| FR-CHK-03 | Dari Checkout, sales bisa: (a) skip → langsung complete activity, (b) tambah FOC → lanjut flow FR-FOC-*, (c) cetak ulang struk receipt. | UX clear: tombol "Selesai", "Tambah FOC", "Cetak Ulang". | M |

### 10.13.B FR-FOC — Free of Charge
| ID | Deskripsi | Acceptance Criteria | MoSCoW |
|---|---|---|---|
| FR-FOC-01 | Sales dapat memberikan FOC ke outlet (via activity) atau ke walk-in customer (via checkout walk-in). | Dua scope: B2B outlet (FK activity_id + outlet_id), walk-in (recipient_name opsional). | M |
| FR-FOC-02 | FOC `optional` — tidak ada FOC tetap valid untuk transaksi. Sales bisa skip checkout langsung complete. | UI tidak memaksa input FOC. | M |
| FR-FOC-03 | Bila ada FOC, sales pilih produk + qty (dari stok van yang tersedia). Sistem hitung total value berdasarkan unit_price snapshot (harga outlet atau base price). | Stok van dikurangi (movement OUT). | M |
| FR-FOC-04 | **Foto wajib bila ada FOC items**. Bila FOC kosong (sales skip FOC di checkout), foto tidak diperlukan. Bila ada minimal 1 FOC item → wajib upload minimal 1 foto bukti. | Validasi mobile + backend. Endpoint `/checkout` return 400 `FOC_PHOTO_REQUIRED` bila ada items tapi tanpa foto. | M |
| FR-FOC-05 | Reason opsional: `SAMPLE / PROMO / BONUS / COMPLAINT_COMPENSATION / OTHER`. Notes opsional. | Enum di model. | M |
| FR-FOC-06 | Sales langsung effective tanpa approval owner (untuk MVP). | Backend langsung commit stock movement. | M |
| FR-FOC-07 | FOC auto-generate `doc_no` prefix `FC`. | `FC-MMyy-NNNNNN`. | M |
| FR-FOC-08 | Dashboard owner menampilkan total nilai FOC per trip, per sales, per outlet sebagai laporan agar bisa kontrol pengeluaran. | Endpoint `GET /dashboard/owner` include FOC summary. | S |

### 10.14 FR-RET — Stock Return
| ID | Deskripsi | Acceptance Criteria | MoSCoW |
|---|---|---|---|
| FR-RET-01 | Setiap stock return mencatat 3 kolom qty: qty_good, qty_obbf, qty_spoiled. | Total return = sum of 3 kondisi. | M |
| FR-RET-02 | Stock movement IN ke van dengan kondisi sesuai. | Stock balance per kondisi terupdate. | M |
| FR-RET-03 | Sales bisa lihat detail return per quotation. | Endpoint `GET /quotations/{id}/returns`. | M |

### 10.15 FR-REFUND — Refund — **DICABUT (amandemen 14 Agu 2026)**

Seluruh FR-REFUND-01…04 **dicabut**, bukan ditunda. Yang dihapus bukan hanya layarnya:
tabel `sales.refunds`, `refund_items`, `refund_approvals`, dan `customer_credit_balances`
dibuang dari skema (DB_SCHEMA §3.9), izin `refund:create`/`refund:approve` dicabut dari
katalog permission, dan `NotificationType.REFUND_PENDING` serta
`ErrorCode.REFUND_NOT_PENDING` ikut hilang.

**Sebabnya berlapis, dan lapisan terakhirnya yang menentukan.** Refund sudah dikeluarkan
dari cakupan MVP pada 12 Agu 2026 karena retur penjualan langsung diselesaikan lewat
**swap** (FR-RET / §2.5 Glosarium) — tukar barang, tanpa perpindahan uang. Sisanya
dibiarkan berdiri sebagai kerangka. Yang membuat kerangka itu harus dibongkar bukan
kerapian melainkan **angka yang salah**: `customer_credit_balances` hanya bisa ditulis
oleh approve refund ber-metode `CREDIT` (FR-REFUND-02), sehingga tanpa refund ia
selamanya nol — tetapi `ReceivableRepository` tetap **mengurangkannya dari piutang**.
Sebaris data yang mustahil ada karenanya tetap sanggup memperkecil piutang yang dipajang
di layar detail outlet. Skema yang menyimpan keadaan tak tercapai bukan kerangka; ia
undangan bagi data yang tak bisa dijelaskan.

**Akibat yang diterima sadar.** Sistem ini tidak punya jalan mengembalikan UANG kepada
outlet. Retur diselesaikan dengan barang (swap), dan koreksi penerimaan uang yang salah
dicatat diselesaikan dengan **void receipt** (FR-PAY-09) — bukan dengan refund, sebab
keduanya menjawab pertanyaan yang berbeda. Sistem ini juga tidak mengenal deposit atau
penitipan uang dari outlet, sehingga tak ada sumber lain yang bisa melahirkan saldo
kredit.

**Bila kelak dibutuhkan lagi:** hidupkan blok DDL di V011 §3.9 beserta kedua izinnya,
kembalikan kolom `credit_balance`/`net_receivable` pada `ReceivableResponse`, lalu
kembalikan pengurangan kredit di `ReceivableRepository`. Ketiganya harus kembali
bersama-sama — mengembalikan tabelnya saja akan mengulang persis bug di atas.

### 10.16 FR-EXP — Trip Expense
Biaya trip kini berprioritas wajib karena ikut dihitung saat mencocokkan setoran (kas seharusnya = tunai penjualan dikurangi biaya).

| ID | Deskripsi | Acceptance Criteria | MoSCoW |
|---|---|---|---|
| FR-EXP-01 | Sales catat expense kapan saja selama trip aktif (`IN_PROGRESS`): kategori (FUEL/FOOD/TOLL/PARKING/LODGING/CIGARETTE/OTHER), amount, note, opsional foto struk. | Auto-generate `doc_no` prefix `EX`. | **M** |
| FR-EXP-02 | List expense per trip + total per kategori. | Sales lihat trip-nya sendiri; owner lihat semua. | **M** |
| FR-EXP-03 | Dashboard owner ringkasan total expense per trip → margin trip (sales − expense). | | **M** |

### 10.17 FR-AR — Receivable (Debtor Aging)

> **Prioritas (M)**: memenuhi Tujuan Penelitian #9 pada [UP §1.3.2](../Final%20UP%20-%20Fajri.pdf) — *"Menyediakan fitur pengelolaan debtor aging untuk memantau utang dari outlet atau mitra."* Termasuk cakupan MVP 1 (§12.3).

| ID | Deskripsi | Acceptance Criteria | MoSCoW |
|---|---|---|---|
| FR-AR-01 | Receivable per outlet = sum invoice outstanding − customer_credit_balances. | Computed view. | **M** |
| FR-AR-02 | Status receivable: PENDING / PARTIAL / PAID / OVERDUE (overdue jika invoice oldest > 30 hari). | Background job daily refresh. | **M** |
| FR-AR-03 | Owner & sales lihat daftar receivable per outlet. | Sales hanya outlet di rutenya. | **M** |
| FR-AR-04 | Tampilan *aging bucket* per outlet: 0–30 / 31–60 / 61–90 / > 90 hari sejak `invoices.issued_at`. | Owner dapat melihat sebaran umur piutang, bukan hanya total. | **M** |

### 10.18 FR-OFFLINE — Offline-First & Sync
| ID | Deskripsi | Acceptance Criteria | MoSCoW |
|---|---|---|---|
| FR-OFFLINE-01 | Mobile cache: products, outlets (yang assigned ke trip-nya), my outstanding invoices, my receivables → di-pull saat online. | Endpoint `GET /sync/pull` ringkas dalam 1 call. | M |
| FR-OFFLINE-02 | Pending queue di SQLite (op-sqlite + Drizzle ORM): setiap mutating action offline disimpan dengan timestamp & idempotency key. | Tabel local `pending_sync` di SQLite. | M |
| FR-OFFLINE-03 | Saat online: sync worker push queue ke backend, in-order, dengan header `X-Idempotency-Key`. | Per item: status DRAFT → PENDING → SYNCING → SYNCED / FAILED. | M |
| FR-OFFLINE-04 | Backend idempotent untuk POST/PUT/PATCH/DELETE: bila key sudah ada di `idempotency_keys`, return cached response. | TTL 24h. | M |
| FR-OFFLINE-05 | Conflict resolution: bila server tolak (mis. stok di gudang sudah berubah & validasi gagal), tandai item sebagai FAILED, tampilkan ke sales untuk retry/edit. | UI notifikasi error sync. | M |

### 10.19 FR-PRINT — Thermal Printer
| ID | Deskripsi | Acceptance Criteria | MoSCoW |
|---|---|---|---|
| FR-PRINT-01 | Pair printer Bluetooth / USB / Network. | Setting page list device, sales pilih. | M |
| FR-PRINT-02 | Pilih profil kertas: **58 mm (32 kolom)**, **80 mm–180 dpi (42 kolom)**, atau **80 mm–203 dpi (48 kolom)**. | Layout struk auto-adjust per profil. Hasil spike Elaboration Iterasi 2: pustaka encoder hanya menerima 32/35/42/44/48 kolom, dan tidak ada printer ESC/POS berkertas 72 mm — lebar kolom ditentukan (lebar kertas × DPI), bukan lebar kertas semata. | M |
| FR-PRINT-03 | Cetak **tiga jenis dokumen**: Quotation (`SI` — bukti titip konsinyasi), Invoice (`IN` — tagihan), Receipt (`OR` — bukti bayar) + test page. Menggantikan peran nota NCR 3-ply pada proses manual saat ini. | Print preview tersedia; template berbeda per jenis dokumen. | M |
| FR-PRINT-04 | Template dokumen: header (logo+nama UMKM+alamat), `doc_no`, tanggal, outlet name/walk-in, items table (product, qty, price, subtotal), total, payment (cash/transfer, khusus OR), footer. | | M |

> **Isu terbuka — strategi ketahanan cetakan (menunggu keputusan owner).** Cetakan thermal memudar (umumnya terbaca 6 bulan–2 tahun; dipercepat drastis oleh panas, matahari, dan minyak — kondisi khas warung), sementara siklus kunjungan per rute **±2 bulan** dan invoice partial-paid dapat hidup melewati beberapa siklus. Pada sistem baru, basis data menjadi sumber kebenaran sehingga kertas hanya berperan sebagai (a) pengingat outlet dan (b) bukti sengketa. Opsi yang dipertimbangkan: **(1)** thermal + tanda tangan outlet pada salinan sales + foto dokumen sebagai evidence activity (bukti digital permanen ber-GPS & waktu; tanpa perangkat tambahan — *direkomendasikan*); **(2)** printer dot matrix + kertas NCR roll (salinan permanen; konsekuensi: pita habis pakai, perangkat lebih besar, umumnya tanpa Bluetooth); **(3)** kertas thermal kualitas arsip (*top-coated*, lebih mahal per roll); **(4)** kombinasi 1+3. Keputusan ini memengaruhi template FR-PRINT-04 (baris tanda tangan) dan berpotensi menambah satu FR evidence. **Harus diputuskan sebelum Construction Iterasi 2.**

### 10.20 FR-FCST — Forecasting
| ID | Deskripsi | Acceptance Criteria | MoSCoW |
|---|---|---|---|
| FR-FCST-01 | Moving average penjualan per produk untuk 30/60/90 hari terakhir. | Endpoint `GET /forecast/products` return MA per produk. | C |
| FR-FCST-02 | Reorder suggestion: bila stok good di warehouse < MA 30 hari × leadtime, alert "perlu produksi". | Threshold per produk. | C |
| FR-FCST-03 | Visualisasi chart di owner dashboard. | Line chart Recharts. | C |

### 10.21 FR-AUDIT — Audit Log (Owner)
Detail flow lihat [OWNER_FLOW.md §F-16](OWNER_FLOW.md#f-16-audit-log-viewer).

| ID | Deskripsi | Acceptance Criteria | MoSCoW |
|---|---|---|---|
| FR-AUDIT-01 | Setiap perubahan pada entity sensitif (`outlets`, `price_codes`, `users`, `receipts`, `system_settings`, `products.base_price`) tercatat di tabel `audit_logs` dengan before & after JSON. | Service layer auto-log via interceptor atau explicit `AuditService.log()`. | S |
| FR-AUDIT-02 | Owner dapat membuka halaman Audit Log Viewer dengan filter: tanggal range, user, entity_type, action. | Paginated 50/page, sort `created_at DESC`. | S |
| FR-AUDIT-03 | Owner dapat membuka detail audit untuk lihat before/after JSON side-by-side. | Modal dengan highlight perbedaan. | S |
| FR-AUDIT-04 | Audit log retention 12 bulan (konfigurable via `system_settings.audit_log_retention_months`); auto-cleanup via cron monthly. | Background job DELETE WHERE created_at < NOW() - retention. | S |

### 10.22 FR-SET — System Settings (Owner)
Detail flow lihat [OWNER_FLOW.md §F-17](OWNER_FLOW.md#f-17-system-settings).

| ID | Deskripsi | Acceptance Criteria | MoSCoW |
|---|---|---|---|
| FR-SET-01 | Sistem menyimpan konfigurasi global dalam tabel `system_settings` (key-value + value_type). | Tabelnya di V014, 12 baris seed di **V015** — bukan V002; catatan lama di sini keliru dan sempat tersalin ke placeholder layarnya. | M |
| FR-SET-02 | Owner dapat read & update setting via halaman Settings (grouped: UMKM_INFO / DEFAULT_VALUES / OPERATIONAL). | UI inline edit per group. | M |
| FR-SET-03 | Setting `umkm_name`, `umkm_address`, `umkm_phone`, `umkm_logo_url` dipakai header struk thermal & laporan PDF. | Render template baca dari settings cache. | M |
| FR-SET-04 | Setting `default_low_stock_threshold` dipakai sebagai default saat create produk baru. | Form product → prefill threshold. | S |
| FR-SET-05 | Setting `default_invoice_due_days` dipakai untuk hitung `invoices.due_date` saat invoice dibuat. | Invoice issued_at + N hari. | M |
| FR-SET-06 | Setting `receivable_overdue_days` dipakai untuk hitung status OVERDUE di view `receivables`. | View pakai variable settings. | S |
| FR-SET-07 | Setting `notification_polling_interval_sec` dipakai FE untuk polling `/notifications`. | FE baca via `GET /system-settings` saat login. | S |
| FR-SET-08 | Setting `printer_default_paper_size` dipakai sebagai default paper size struk mobile. | Mobile baca via sync atau settings endpoint. | C |
| FR-SET-09 | Update setting tercatat di `audit_logs` (FR-AUDIT-01). | Auto-trigger audit log entry. | S |
| FR-SET-10 | Logo UMKM upload, max 1MB, format PNG/JPG, recommended 200×200. | **Bukan multipart** (3 Sep 2026): memakai presign yang sudah ada, `kind: "BRANDING"` tanpa `tripId` (§17.1). Tidak ada satu pun jalur multipart di sistem ini. Batas 1 MB ditegakkan klien; server memvalidasi bahwa nilai `umkm_logo_url` memang berkas di bucket kita berawalan `branding/`. | C |

### 10.23 FR-PERF — Performance per Sales (Owner)
Detail flow lihat [OWNER_FLOW.md §F-18](OWNER_FLOW.md#f-18-performance-per-sales).

| ID | Deskripsi | Acceptance Criteria | MoSCoW |
|---|---|---|---|
| FR-PERF-01 | Sistem menghitung KPI per sales per periode: Total Sales, Invoice Count, Outlet Visited, FOC Value, Expense Total, Margin Trip, Avg Activity Duration, Outstanding Receivable. | Aggregated query dari `invoices`, `activities`, `foc_transactions`, `trip_expenses`. | S |
| FR-PERF-02 | Owner dapat melihat ranking sales sortable per KPI dengan filter periode (hari ini / minggu / bulan / custom). | Endpoint `GET /performance/sales`. | S |
| FR-PERF-03 | Owner dapat drill-down per sales untuk lihat detail trip, dokumen, foto outlet. | Endpoint `GET /performance/sales/{userId}`. | S |
| FR-PERF-04 | Chart bar top-5 sales by Total Sales di owner dashboard. | Recharts bar chart. | C |

### 10.24 FR-NOTIF — Notifikasi In-App (Owner)
Detail flow lihat [OWNER_FLOW.md §F-19](OWNER_FLOW.md#f-19-notifikasi-in-app).

| ID | Deskripsi | Acceptance Criteria | MoSCoW |
|---|---|---|---|
| FR-NOTIF-01 | Sistem generate notifikasi otomatis untuk events: outlet pending, low stock, trip sync error, overdue receivable, top-up pending. (`REFUND_PENDING` dicabut 14 Agu 2026 bersama §10.15.) | Triggered di service layer saat event terjadi. | M |
| FR-NOTIF-02 | Notifikasi disimpan di tabel `notifications` dengan recipient_user_id (default ke role OWNER). | One notification per event per recipient. | M |
| FR-NOTIF-03 | FE polling `GET /notifications?status=unread` tiap N detik (N dari `system_settings`). | Default 30 detik. | M |
| FR-NOTIF-04 | Topbar tampil bell icon dengan badge jumlah unread; click → drawer slide-in. | Live update tanpa refresh. | M |
| FR-NOTIF-05 | Click notifikasi → navigasi ke link target + auto mark as read (PATCH `/notifications/{id}/read`). | Status read_at = NOW(). | M |
| FR-NOTIF-06 | Mark all as read button. | PATCH `/notifications/read-all`. | S |
| FR-NOTIF-07 | Notifikasi retention 30 hari; auto-cleanup via cron monthly. | Background DELETE. | S |

### 10.25 FR-EXPORT — Export Laporan (Owner)
Detail flow lihat [OWNER_FLOW.md §F-20](OWNER_FLOW.md#f-20-export-laporan).

> **Prioritas (M) untuk FR-EXPORT-01a…04**: memenuhi Tujuan Penelitian #8 pada [UP §1.3.2](../Final%20UP%20-%20Fajri.pdf) — *"Mempermudah pembuatan laporan inventory, penjualan, dan aktivitas operasional secara otomatis."* Termasuk cakupan MVP 1 (§12.3).

| ID | Deskripsi | Acceptance Criteria | MoSCoW |
|---|---|---|---|
| FR-EXPORT-01a | **Laporan Inventory** — stock movement & stock balance per produk, lokasi, kondisi. | Filter periode, produk, kategori. | **M** |
| FR-EXPORT-01b | **Laporan Penjualan** — invoice & receipt per periode, per outlet. | Filter periode, outlet. Termasuk total & rekap. | **M** |
| FR-EXPORT-01c | **Laporan Aktivitas Operasional** — riwayat pergerakan stok & transaksi per pengguna. | Filter periode, user, jenis aktivitas. | **M** |
| FR-EXPORT-01d | **Laporan Debtor Aging** — piutang outlet beserta *aging bucket* (FR-AR-04). | Filter periode, outlet. | **M** |
| FR-EXPORT-01e | Laporan Trip Closure, FOC, dan Performance Sales. | Bergantung FR-TRIP/FR-FOC/FR-PERF — di luar MVP 1. | S |
| FR-EXPORT-02 | Format export: PDF (untuk print) & Excel `.xlsx` (untuk analisa). | **OpenPDF** (PDF) + Apache POI (Excel) di backend — **bukan iText 7**, yang berlisensi AGPL dan tidak cocok untuk produksi komersial (catatan yang sudah ditulis OWNER_FLOW §F-24 sendiri). OpenPDF adalah fork iText 4 berlisensi LGPL/MPL. ✅ 5 Sep 2026 | **M** |
| FR-EXPORT-03 | Modal export menyediakan filter: periode (date range), outlet, sales, kategori. | UI consistent untuk semua laporan. | **M** |
| FR-EXPORT-04 | Header PDF menampilkan logo + nama + alamat UMKM dari `system_settings`. | Render via template + cache. | **M** |
| FR-EXPORT-05 | Excel punya 2 sheet: Data (detail row) + Summary (aggregate). | POI workbook 2 sheets. | C |
| FR-EXPORT-06 | Endpoint return file dengan `Content-Disposition: attachment` untuk auto-download. | Filename format: `<type>-<period>.<ext>`. | S |
| FR-EXPORT-07 | Export untuk laporan besar (>1000 rows) dilakukan async — server kirim job ID, FE polling status. | ✅ 5 Sep 2026, tetapi **SELURUH ekspor** async — bukan hanya yang >1000 baris. Dua jalur (sinkronus untuk yang pendek, latar untuk yang panjang) berarti dua bentuk kegagalan yang harus ditangani layar, dan ambang pemisahnya tak pernah bisa ditebak dari periode saja. Pemberitahuannya lewat daftar riwayat yang menyegar diri, bukan notifikasi. | C |

### 10.26 FR-IMPORT — Bulk Import Master Data (Owner)
Detail flow lihat [OWNER_FLOW.md §F-21](OWNER_FLOW.md#f-21-bulk-import-master-data).

| ID | Deskripsi | Acceptance Criteria | MoSCoW |
|---|---|---|---|
| FR-IMPORT-01 | Owner dapat bulk import master data untuk: `outlets`, `products`, `price_code_items` via CSV upload. | 3 entity supported. | S |
| FR-IMPORT-02 | Download template CSV per entity dengan header + 1-2 contoh row. | Endpoint `GET /bulk-imports/{entity}/template`. | S |
| FR-IMPORT-03 | Upload max 10MB, max 5000 row. | Validasi server-side. | S |
| FR-IMPORT-04 | Backend validasi per row: format kolom, FK exists, unique constraints. Return preview: total/valid/error dengan line number + alasan. | Endpoint `POST /bulk-imports/{entity}/upload` (multipart) return `importId`. | S |
| FR-IMPORT-05 | Owner review preview lalu confirm → partial commit (hanya row valid disimpan). | Endpoint `POST /bulk-imports/{id}/confirm`. | S |
| FR-IMPORT-06 | History import tersimpan di tabel `bulk_imports` dengan status DRAFT/CONFIRMED/FAILED/CANCELED. | List via `GET /bulk-imports`. | S |
| FR-IMPORT-07 | Owner dapat download CSV row-error untuk koreksi & re-upload. | Endpoint atau response inline. | C |

### 10.27 FR-TRIPMON — Trip Monitoring Real-Time (Owner)
Detail flow lihat [OWNER_FLOW.md §F-22](OWNER_FLOW.md#f-22-trip-monitoring-real-time).

| ID | Deskripsi | Acceptance Criteria | MoSCoW |
|---|---|---|---|
| FR-TRIPMON-01 | Owner dapat membuka halaman Pantau Trip. **Diamandemen 2 Sep 2026:** bukan hanya trip `IN_PROGRESS` — KETIGA status dilayani. Trip `PLANNED` menjawab rutenya dan menjelaskan bahwa trip belum berangkat; `CLOSED` menjawab potret terakhirnya. Tautannya berdiri di daftar trip yang memuat ketiganya, dan penolakan di halaman yang tautannya ditawarkan terbaca sebagai layar rusak. | Tautan di halaman detail trip → `/owner/trips/{id}/live-monitor`. **Bukan entri menu**: pemantauan selalu tentang SATU trip. ✅ | M |
| FR-TRIPMON-02 | Peta dengan penanda outlet rute (sudah/belum disinggahi) + posisi GPS check-in terakhir sales, berdampingan dengan lini masa kunjungan & dokumen. | `react-leaflet` (OpenStreetMap; TECH_DEBT T-20, T-21). Penanda dibuat `L.divIcon` bermarkup token — bukan PNG bawaan, yang mustahil mengikuti tema gelap. ✅ | S |
| FR-TRIPMON-03 | Satu endpoint mengembalikan bundel: trip, rute, outlet, posisi terakhir, kunjungan, dokumen, dan rekap. **Path-nya `GET /api/monitoring/trips/{id}`, BUKAN `GET /trips/{id}/live-monitor`** yang dijanjikan baris ini sampai 2 Sep 2026 — path lama tidak pernah dibuat. Sebabnya: ia bacaan lintas modul milik `snack-reporting`, dan prefiks `/monitoring` mengikuti modul pemiliknya seperti `/dashboard/*` & `/performance/*`. Muatannya pun berlingkup TRIP, bukan "hari ini". | Satu amplop dari satu `serverTime`, minim round-trip (API_CONTRACT §14.7). ✅ | M |
| FR-TRIPMON-04 | FE menyegarkan sendiri tiap 30 detik selama trip `IN_PROGRESS` dan tab terlihat. **Diamandemen 2 Sep 2026:** intervalnya **konstanta** `AUTO_REFRESH_INTERVAL_MS` (`shared/lib/auto-refresh.ts`), **bukan** "N detik dari settings" — modul pengaturan sistem (FR-SET) belum ada, dan janji setelan yang tak bisa diubah di mana pun lebih buruk daripada angka tetap yang tertulis terang. | Penyegaran berhenti saat tab tersembunyi; pada `PLANNED`/`CLOSED` mati sambil menyebut sebabnya. ✅ | M |
| FR-TRIPMON-05 | Owner dapat membuka rincian satu kunjungan dari lini masa. **TIDAK dibangun sebagai drawer** (2 Sep 2026): tautannya mengarah ke halaman detail kunjungan yang sudah ada (UC-O-18a), sebab drawer kedua atas data yang sama melahirkan dua tempat yang harus diperbaiki bersamaan. Foto bukti **dicacah, tidak dirender** di layar pantau. Bentuk drawer-nya sendiri belum diputuskan dicabut atau ditunda — status ⏳ sampai pemilik proyek memutuskan. | Tautan, bukan panel geser. ⏳ | S |
| FR-TRIPMON-06 | Saat trip `CLOSED`, halaman menjadi mode ringkasan: penyegaran berhenti dan menyebut sebabnya. | Diturunkan dari `status` di respons yang sama. ✅ | S |
| FR-TRIPMON-07 | Indikator umur data ("Diperbarui 12 detik lalu"), dan keterangan bila titik di peta bukan posisi terbaru. **Diamandemen 2 Sep 2026:** TANPA lampu "Online" — sistem tidak pernah tahu sales sedang daring; yang bisa dikatakannya hanya kapan terakhir ada kabar, dan lampu hijau pada sales yang ponselnya mati adalah kebohongan yang tampak meyakinkan. | Umur dihitung terhadap `serverTime` SERVER, bukan jam browser. ✅ | C |

---

## 11. Persyaratan Non-Fungsional

| Aspek | Target | Catatan |
|---|---|---|
| Platform Mobile | Android API 26+ (8.0 Oreo) | Coverage > 95% global per 2026; React Native mensyaratkan minSdk 24 sejak versi 0.76 — terpenuhi |
| Platform Web | Chrome / Edge / Safari (latest 2 versi) | Next.js build (SSR/CSR) |
| Response Time API (p95) | < 500 ms untuk endpoint dashboard & list | Optimasi via index DB + caching |
| Response Time API (p95) | < 1 detik untuk endpoint mutating | Termasuk validasi & doc_no generation |
| Offline Support | Mobile sales dapat membuat ≥ 50 transaksi tanpa internet | op-sqlite (SQLite), pending queue |
| Sync Idempotency | 0% duplikat untuk retry dengan idempotency key yang sama | TTL 24h di server |
| Security | HTTPS-only di production, TLS 1.2+; cleartext allowed hanya untuk dev `10.0.2.2` | Network Security Config |
| Auth | JWT bearer (mobile) / opaque session cookie (web), access TTL 1h, refresh TTL 30d, refresh rotation | Refresh token di `react-native-keychain` (mobile, Android Keystore) / server-side **Redis** `web:session:{sid}` dengan cookie sid httpOnly (web) — amandemen 16 Jul 2026 |
| Concurrency | Mendukung ≥ 10 user aktif bersamaan | Spring Boot default thread pool cukup |
| Availability | 99% uptime (server) | Single server VPS cukup untuk MVP |
| Storage Foto | < 500 KB per foto (compressed) | Image compression sebelum upload |
| Print Latency | < 3 detik dari trigger cetak hingga struk keluar | Tergantung printer hardware |
| Bahasa | Bahasa Indonesia | Istilah teknis tetap Inggris |
| Maintainability | Modular monolith — batas antar modul ditegakkan ArchUnit (build gagal bila dilanggar). ~~Code coverage unit test ≥ 50% di service layer~~ — **DICABUT, amandemen 13 Agu 2026** | Target coverage dilepas demi deadline: sejak 13 Agu 2026 fitur baru tidak menulis test (unit, slice, maupun IT). Yang DIPERTAHANKAN: ArchUnit, `SchemaValidationIT`, `SchemaBoundaryIT`, dan TDD `packages/calc`/`packages/contracts`. Verifikasi fungsional bersandar pada Black Box Testing di baris berikutnya — metode yang memang sudah jadi rencana pengujian §12.3.4, jadi pencabutan ini tidak meninggalkan FR tanpa cara pembuktian. |
| Pengujian Fungsional | **Black Box Testing** untuk seluruh FR dalam cakupan MVP 1, berdasarkan Acceptance Criteria §10 | Metode pengujian sesuai [UP](../Final%20UP%20-%20Fajri.pdf) fase Construction; lihat §12.3.4 |
| Backup | Database backup harian (pg_dump) | Manual cron di server |

---

## 12. Asumsi & Batasan

### 12.1 Asumsi
- Sales menggunakan smartphone Android (HP entry-level cukup).
- Setiap sales hanya pegang 1 device aktif (tidak multi-device login bersamaan).
- Trip aktif simultaneous per sales hanya 1 — sales tidak bisa di-assign 2 trip bersamaan.
- Koneksi internet di rute terkadang putus, tapi minimal ada di kota-kota transit untuk sync.
- Owner sebagai super admin, satu user owner aktif.
- Printer thermal kompatibel dengan ESC/POS standard.
- Sumber daya server: 1 VPS (4 vCPU / 8GB RAM / 100GB storage) cukup untuk skala 10 user.

### 12.2 Batasan
- Tidak ada integrasi marketplace, payment gateway, atau notifikasi push (FCM) di MVP.
- Tidak track bahan baku (no BoM).
- Tidak ada multi-currency (semua Rupiah, integer).
- Mobile hanya Android — iOS future work. _Catatan: React Native secara teknis memungkinkan build iOS dengan usaha minimal, namun iOS tetap di luar lingkup karena keterbatasan non-teknis (memerlukan perangkat macOS untuk build dan akun Apple Developer berbayar untuk distribusi)._
- Forecasting metode sederhana (moving average), bukan ML/AI.

### 12.3 Batasan Implementasi — MVP 1

Dokumen ini merancang sistem **secara penuh**, mencakup seluruh proses bisnis distribusi Aneka Snack Minang termasuk yang belum tersentuh sistem manapun saat ini (trip, cargo, transaksi luring, cetak struk lapangan). Rancangan penuh tersebut merupakan **peta jalan produk jangka panjang**, dan sengaja dipertahankan utuh agar pengembangan setelah penelitian selesai tidak perlu merancang ulang dari awal.

**Namun cakupan yang diimplementasikan dan diuji dalam penelitian ini dibatasi pada MVP 1**, yang isinya mengikuti **Batasan Masalah dan Tujuan Penelitian pada [Usulan Penelitian](../Final%20UP%20-%20Fajri.pdf) §1.3.2 & §1.4**. Pembatasan ini disengaja: usaha ini nyata menjalankan distribusi van canvasing multi-provinsi, namun mengimplementasikan seluruhnya melampaui cakupan yang wajar untuk satu penelitian.

| Kelompok FR | Dirancang | **MVP 1 — diimplementasi & diuji dalam penelitian** | Pasca-penelitian |
|---|:---:|:---:|:---:|
| FR-AUTH, FR-RBAC — autentikasi & 3 peran | ✓ | ✓ | — |
| FR-DASH — dashboard per peran | ✓ | ✓ | — |
| FR-MD — produk, kategori, outlet, route, user | ✓ | ✓ | — |
| FR-PRICE — harga per price code (golongan pelanggan) | ✓ | ✓ | — |
| FR-PROD — production batch (stock in) | ✓ | ✓ | — |
| FR-WH — stock movement, balance, low-stock alert | ✓ | ✓ | — |
| FR-SALES — penjualan ke outlet (konsinyasi & direct sale) + konsumen akhir | ✓ | ✓ | — |
| FR-BAL, FR-RET — balance stock & retur per kondisi | ✓ | ✓ | — |
| FR-ACT — kunjungan outlet + GPS check-in & foto bukti | ✓ | ✓ | — |
| FR-PAY — pembayaran & alokasi receipt | ✓ | ✓ | — |
| FR-AR — debtor aging / piutang outlet | ✓ | ✓ | — |
| FR-EXPORT — laporan inventory, penjualan, aktivitas | ✓ | ✓ | — |
| FR-NOTIF — notifikasi stok minimum & approval | ✓ | ✓ | — |
| FR-SET — konfigurasi sistem | ✓ | ✓ | — |
| FR-TRIP — trip minimal (buat trip, van loading) | ✓ | ✓ *(lihat §12.3.2)* | tutup trip & opname |
| **FR-OFFLINE — transaksi luring & sinkronisasi idempoten** | ✓ | **✓** | — |
| **FR-PRINT — cetak struk thermal 58/80 mm (32/42/48 kolom)** | ✓ | **✓** | — |
| **FR-CHK, FR-FOC — checkout & barang gratis (+ foto bukti)** | ✓ | **✓** | ringkasan FOC di dashboard |
| **FR-TRIPMON — monitor trip real-time** | ✓ | **✓** (peta ikut MVP 1 sejak 2 Sep 2026) | drill-down lanjutan (FR-TRIPMON-05) |
| FR-CARGO — cargo ekspedisi & titip barang | ✓ | ✓ | — |
| FR-EXP — biaya trip | ✓ | ✓ | — |
| FR-TRIP-03 — tutup trip, opname van & setoran | ✓ | ✓ | — |
| **FR-TOPUP — permintaan top-up sales→warehouse** | ✓ | **✓** | — |
| **FR-SWAP — tukar barang (swap) atas retur direct-sale** | ✓ | **✓** | — |
| **FR-PACK — packing list kardus/plastik (van loading/cargo/titip)** | ✓ | **✓** | — |
| ~~FR-REFUND~~ — **DICABUT** 14 Agu 2026 (§10.15); retur via swap/balance | — | — | — |
| FR-AUDIT, FR-PERF, FR-IMPORT, FR-FCST | ✓ | ✗ | ✓ |

> **Invarian dokumen ini:** setiap FR berprioritas **(M)** termasuk MVP 1, tanpa kecuali; setiap FR di luar MVP 1 berprioritas **(S)** atau **(C)**. Kolom MoSCoW pada §10 dan tabel di atas karena itu tidak pernah saling bertentangan, dan keduanya dapat diperiksa silang.

#### 12.3.1 Pemetaan Tujuan Penelitian → Implementasi MVP 1

Setiap tujuan pada [Usulan Penelitian](../Final%20UP%20-%20Fajri.pdf) §1.3.2 dipenuhi oleh FR berikut. Pemetaan ini adalah **kontrak kelulusan** dokumen ini: tidak ada tujuan penelitian yang tidak terpetakan ke fitur yang benar-benar dibangun, dan tidak ada fitur MVP 1 yang tidak menopang tujuan penelitian.

| # | Tujuan Penelitian (UP §1.3.2) | Dipenuhi oleh |
|:---:|---|---|
| 1 | Mengelola data inventory terpusat & real-time | FR-MD-01/02, FR-WH-02 |
| 2 | Owner memantau stok, penjualan, laporan lewat dashboard | FR-DASH-01, FR-TRIPMON-01/03/04 (monitor trip berjalan) |
| 3 | Mengurangi kesalahan pencatatan via sistem digital | FR-WH-01 (`ref_type`/`ref_id`), FR-AUDIT-01 |
| 4 | Stock in, stock out, stock adjustment terstruktur | FR-WH-01 |
| 5 | Notifikasi peringatan stok minimum | FR-WH-04, FR-NOTIF-01/03/04 |
| 6 | Penjualan ke outlet maupun konsumen akhir | **Outlet**: FR-SALES-01/02 (konsinyasi) + FR-BAL (penerbitan invoice saat balance stock) + FR-RET (retur per kondisi); FR-SALES-03 (direct sale); FR-SALES-04/05. **Konsumen akhir**: FR-SALES-06 (walk-in). **Penutup transaksi**: FR-CHK (checkout), FR-FOC (barang gratis: sampel/bonus/kompensasi) |
| 7 | Integrasi owner, warehouse staff, sales staff dalam satu sistem | FR-AUTH, FR-RBAC-01..05, FR-DASH-01/02/03 |
| 8 | Laporan inventory, penjualan, aktivitas otomatis | FR-EXPORT-01..04 |
| 9 | **Debtor aging** — pantau utang outlet/mitra | FR-AR-01/02/03 |
| 10 | Keamanan data: penyimpanan terpusat & backup | §11 NFR (HTTPS, JWT, RBAC, `pg_dump` harian) |
| **11** | **Mencatat transaksi tanpa koneksi internet di rute terpencil, lalu menyinkronkannya tanpa duplikasi data** | FR-OFFLINE-01…05 |
| **12** | **Mencetak struk transaksi melalui printer thermal dengan dukungan kertas 58 mm dan 80 mm (32/42/48 kolom sesuai DPI)** | FR-PRINT-01…04 |
| **13** | **Merekam bukti kunjungan sales ke outlet berupa lokasi GPS dan foto** | FR-ACT-01b, FR-ACT-05 |

> **Tindak lanjut wajib — revisi Usulan Penelitian.** Tujuan **#11, #12, dan #13** belum tercantum pada UP versi 29 Juni 2026; ketiganya ditambahkan melalui **revisi UP** yang sedang diajukan. Ketiganya menjawab kondisi lapangan yang nyata dan telah terdokumentasi pada §2.2: sales menempuh rute berhari-hari melewati wilayah tanpa sinyal, pelanggan membutuhkan bukti transaksi di tempat, dan owner tidak memiliki cara memverifikasi kunjungan sales di lapangan. Konsekuensi revisi ini:
>
> | Bagian UP | Yang perlu diperbarui |
> |---|---|
> | §1.2 Identifikasi Masalah | Tambah: transaksi terhambat di wilayah tanpa sinyal; tidak ada bukti transaksi tercetak; kunjungan sales tidak terverifikasi |
> | §1.3.2 Tujuan | Tambah tujuan #11, #12, #13 |
> | §1.4 Batasan Masalah | Sesuaikan cakupan teknologi (BLE thermal printer, GPS, kamera, penyimpanan luring) |
> | BAB 2 Landasan Teori | Tambah dasar teori: *offline-first*, *idempotency*, ESC/POS |
>
> **Tabel §12.3 ini belum sah sebagai kontrak kelulusan sampai revisi tersebut disetujui pembimbing.**

#### 12.3.2 Cakupan MVP 1 & Batasan yang Diketahui

MVP 1 mencakup **seluruh alur kerja lapangan**: trip, kunjungan outlet dengan bukti GPS & foto, kedua mode transaksi ke outlet, penjualan ke konsumen akhir, transaksi luring, dan cetak struk. Yang ditunda ke pasca-penelitian hanyalah lapisan di luar alur inti tersebut.

Sejak pendalaman alur bisnis pada Juli 2026, cakupan ini bertambah: cargo dan titip barang, biaya trip, serta tutup trip berikut opname dan setoran ikut masuk MVP 1 karena dibutuhkan operasi rute panjang, ditambah tiga fitur baru (permintaan top-up, swap, dan packing list). Rinciannya ada di §6.1 dan §10.

**Yang di luar MVP 1:**

| Kelompok | Alasan penundaan |
|---|---|
| **FR-REFUND** — **DICABUT seluruhnya** 14 Agu 2026 | Retur diselesaikan via **swap**/balance-stock; `customer_credit_balances` ikut dibuang karena tanpa refund ia tak punya penulis, sementara piutang tetap menguranginya. Tidak termasuk Tujuan Penelitian manapun |
| **FR-AUDIT, FR-PERF, FR-IMPORT, FR-FCST** | Fitur pendukung owner tingkat lanjut; tidak menopang Tujuan Penelitian |

**Dasar keterikatan pada skema.** Sebagian entitas wajib ada di MVP 1 bukan karena dipilih, melainkan karena diwajibkan struktur [DB_SCHEMA.md](DB_SCHEMA.md):

| Batasan skema | Akibat |
|---|---|
| `quotations.trip_id` — **NOT NULL** | Setiap dokumen penjualan wajib bernaung pada sebuah trip |
| `trips.van_location_id` — **NOT NULL**, tipe `VAN` | Setiap trip wajib punya lokasi stok VAN → MVP 1 memakai dua tipe lokasi: `WAREHOUSE` & `VAN` |
| `activity_stock_returns.activity_id` — **NOT NULL** | Retur wajib bernaung pada activity → Balance Stock menuntut adanya catatan kunjungan |
| `activities.check_in_lat` / `check_in_lng` — **nullable** | Memberi toleransi bila GPS gagal *lock* dalam 10 detik (R-06): kunjungan tetap tercatat, foto tetap wajib |

Van loading (FR-TRIP-02) adalah movement bertipe `TRANSFER` antar `stock_locations`, sehingga tercakup FR-WH-01 dan memenuhi Tujuan Penelitian #4 (*"stock in, stock out, dan stock adjustment secara terstruktur"*). Rute telah tercakup [UP §1.1](../Final%20UP%20-%20Fajri.pdf) yang menyebut *"manajemen outlet dan rute distribusi"*.

**Retur atas penjualan langsung — diselesaikan lewat BARANG, bukan uang.** Bila outlet meretur barang dari quotation berstatus `SUCCESS` (invoice sudah terbit), sistem tidak menyesuaikan sisi uang sama sekali: pengembalian dana (FR-REFUND) **dicabut seluruhnya** 14 Agu 2026, dan yang menggantikannya adalah **FR-SWAP-01** — barangnya ditukar dengan barang baru yang setara, nol uang, tagihan tetap. Sejak 29 Agu 2026 jalur itu benar-benar ada di sistem, sehingga kalimat lama di sini ("penyesuaian dilakukan di luar sistem hingga FR-REFUND dibangun") **tidak lagi berlaku**. Pilihan ini dapat diterima karena: (a) pengembalian dana tidak termasuk Tujuan Penelitian manapun, dan outlet tidak dirugikan sebab nilainya diganti barang; (b) mayoritas transaksi ke outlet berjalan melalui mode konsinyasi, yang penagihannya justru baru terbit **setelah** retur diperhitungkan (FR-BAL-03) sehingga tidak memerlukan penukaran maupun pengembalian dana sama sekali.

#### 12.3.3 Alur Demonstrasi MVP 1

```
[Warehouse]  Input production batch (PB)        → stock IN ke WAREHOUSE
     ↓       Stock adjustment                   → koreksi selisih stok fisik
     ↓       Stok < threshold                   → notifikasi stok minimum
[Owner]      Buat trip: route + sales + tgl     → status PLANNED
[Warehouse]  Van loading                        → TRANSFER: WAREHOUSE → VAN, trip IN_PROGRESS
[Sales]      Check-in outlet A                  → Activity STARTED + GPS lat/lng + foto outlet
     ↓       [LURING — tanpa sinyal]
     ↓       Stock In Slip → "invoice?" TIDAK   → KONSINYASI: Quotation PENDING (SI)
     ↓                                             tersimpan di pending_sync, stock OUT dari VAN
     ↓       Complete activity                  → Activity COMPLETED
     ↓       Check-in outlet B                  → Activity STARTED + GPS + foto
     ↓       Stock In Slip → "invoice?" YA      → DIRECT SALE: Quotation SUCCESS + Invoice (IN)
     ↓       Terima pembayaran                  → Receipt (OR)
     ↓       Halaman Checkout                   → ringkasan transaksi
     ↓         tambah FOC (sampel/bonus)        → FOC (FC) + foto bukti wajib, stock OUT dari VAN
     ↓       Cetak struk thermal                → 58 / 80 mm via BLE
     ↓       Penjualan ke konsumen akhir        → walk-in: Quotation + Invoice + Receipt (OR)
     ↓       [DARING kembali] auto-sync         → push antrean in-order + X-Idempotency-Key
     ↓         retry pada koneksi terputus      → 0 duplikat (idempotency)
     ↓         upload foto outlet & FOC         → storage server
     ↓       ── kunjungan berikutnya ke outlet A ──
     ↓       Balance Stock atas Quotation PENDING
     ↓         input retur per kondisi          → good / OBBF / spoiled, stock IN ke VAN
     ↓         qty laku = qty titip − qty retur → Invoice (IN) terbit, Quotation → SUCCESS
     ↓       Terima pembayaran outlet           → Receipt (OR), alokasi FIFO ke invoice tertua
     ↓       Cetak struk pembayaran             → thermal
[Owner]      Live Monitor trip berjalan         → posisi GPS terakhir + activity feed
     ↓       Dashboard                          → stok, penjualan, low-stock
     ↓       Debtor aging per outlet            → outstanding + bucket 0-30/31-60/61-90/>90
     ↓       Export laporan                     → inventory / penjualan / aktivitas / piutang
```

#### 12.3.4 Pengujian

Sesuai metodologi pada [Usulan Penelitian](../Final%20UP%20-%20Fajri.pdf), pengujian fungsionalitas MVP 1 menggunakan **Black Box Testing** — setiap FR pada tabel §12.3.1 diuji berdasarkan Acceptance Criteria yang tercantum pada §10, tanpa memeriksa struktur internal kode. Pengujian unit pada service layer (≥ 50%, §11) bersifat pelengkap dan bukan pengganti Black Box Testing.

---

## 13. Tech Stack & Arsitektur (Singkat)

### 13.1 Backend

| Layer | Teknologi | Versi Target |
|---|---|---|
| Framework | Spring Boot | **4.1** |
| Java | OpenJDK LTS | **21** |
| Arsitektur | **Modular monolith** (Maven multi-module, pola `-client` / `-impl`) | — |
| Penegakan batas modul | **ArchUnit** | 1.4.x |
| Security | Spring Security + JWT (jjwt) | latest |
| ORM | Spring Data JPA + Hibernate | latest |
| Migration | Flyway | latest |
| Database | PostgreSQL | 14+ |
| API Docs | springdoc-openapi | **3.x** (jalur yang mendukung Spring Boot 4.x) |

**Dasar pemilihan versi (per 15 Juli 2026).** Spring Boot 4.1 dipilih karena seluruh jalur Spring Boot 3.x telah mencapai *end-of-life*: 3.5 — rilis terakhir pada jalur tersebut — berakhir dukungannya pada **30 Juni 2026** (dukungan lanjutan hanya tersedia secara komersial). Membangun sistem baru di atas versi yang tidak lagi menerima pembaruan keamanan tidak dapat dipertanggungjawabkan, terlebih sistem ini direncanakan *go-live* pada Desember 2026. Spring Boot 4.1 didukung hingga **31 Juli 2027**, melampaui seluruh rentang penelitian.

Java **21 LTS** dipertahankan meskipun Java 25 LTS telah tersedia: Spring Boot 4.1 mendukung Java 17 hingga 26, sehingga Java 21 sepenuhnya kompatibel, sementara ketersediaan referensi dan kematangan pustaka pendukung pada Java 21 jauh lebih luas — pertimbangan yang menentukan pada pengerjaan berjadwal ketat oleh satu orang.

### 13.2 Frontend Web — Owner & Warehouse

| Layer | Teknologi | Versi Target |
|---|---|---|
| Framework | **Next.js (App Router) + TypeScript** | 16.x |
| Server state | **TanStack Query** | 5.x |
| Client state | **Zustand** | 5.x |
| Routing & guard | Next.js file-based routing + **middleware** (role guard) | — |
| UI | **Tailwind CSS + shadcn/ui** | latest |
| Chart | **Recharts** | 3.x |
| Map | **react-leaflet** (OpenStreetMap) | 5.x |
| HTTP Client | **axios** + interceptor chain | 1.x |
| Token storage | **Cookie sid httpOnly** (`asnack_sid`) — sesi opaque dikelola backend, JWT tidak pernah ke browser (amandemen 16 Jul 2026) | — |

### 13.3 Frontend Mobile — Sales Staff

| Layer | Teknologi | Versi Target |
|---|---|---|
| Framework | **React Native (Expo + Dev Client)** | 0.8x |
| Local DB | **op-sqlite + Drizzle ORM** | latest |
| HTTP Client | **axios** + interceptor (auth + idempotency) | 1.x |
| Secure storage | **react-native-keychain** (Android Keystore) | latest |
| Thermal printer | **react-native-ble-plx** (transport BLE) + **@point-of-sale/receipt-printer-encoder** (encoder ESC/POS) | 3.5.x / 3.0.x |
| GPS | **expo-location** | latest |
| Kamera | **react-native-vision-camera** | 5.x |
| Kompresi foto | **react-native-compressor** | latest |

> **Catatan**: Expo **Dev Client** (bukan Expo Go) diperlukan karena BLE thermal printer & vision-camera membutuhkan native module.

### 13.4 Justifikasi Dua Pilihan Kritis

**a. op-sqlite + Drizzle ORM, bukan WatermelonDB.**
WatermelonDB membawa protokol sinkronisasi bawaan yang bersifat *opinionated*. Protokol tersebut bertabrakan dengan rancangan sinkronisasi pada FR-OFFLINE-02/03, yang menuntut kendali penuh atas antrean: tabel `pending_sync` dengan status `DRAFT → PENDING → SYNCING → SYNCED/FAILED`, pengiriman berurutan, dan header `X-Idempotency-Key` yang dibawa dari baris antrean saat retry. Drizzle memberikan type-safety di atas SQLite tanpa memaksakan protokol tertentu, sehingga desain idempotency pada FR-OFFLINE-04 dapat diterapkan utuh.

**b. react-native-ble-plx + @point-of-sale/receipt-printer-encoder, bukan pustaka printer siap pakai.**

Pustaka pembungkus printer yang populer di React Native sudah lama berhenti dipelihara. Kondisi per 15 Juli 2026 (sumber: registry npm):

| Pustaka | Versi terakhir | Rilis terakhir | Keterangan |
|---|---|---|---|
| `react-native-bluetooth-escpos-printer` | 0.0.5 | 5 Januari 2019 | Tidak pernah mencapai versi 0.1 dalam 7 tahun |
| `react-native-thermal-receipt-printer` | 1.2.0-rc.2 | 6 Desember 2023 | Berhenti pada tahap *release candidate* |

Menggantungkan fitur cetak — yang menopang Rumusan Masalah #5 — pada pustaka sekadar itu adalah risiko yang tidak perlu diambil. Pendekatan yang dipilih memisahkan **penyusunan byte** dari **pengirimannya**: `@point-of-sale/receipt-printer-encoder` menghasilkan byte ESC/POS, lalu `react-native-ble-plx` mengirimkannya lewat BLE. Keduanya berstatus aktif (encoder v3.0.3 rilis April 2025; ble-plx v3.5.x dengan commit terakhir Maret 2026). Pemisahan ini juga membuat dukungan transport baru (USB, Network) cukup menambah adapter tanpa menyentuh logika struk. Risiko dan mitigasi lengkap lihat **R-11** (§15).

Detail arsitektur lihat [PDD.md](PDD.md) §3.

---

## 13.A Arsitektur Backend — Modular Monolith

### 13.A.1 Prinsip

Sistem dibangun sebagai **satu unit deployment** (satu `.jar`), namun dengan **batas antar domain (bounded context) yang ditegakkan secara fisik** melalui pemisahan modul Maven:

| Jenis Modul | Isi | Aturan |
|---|---|---|
| `<domain>-client` | Interface kontrak + DTO (Java `record`) | **Satu-satunya** modul yang boleh di-`import` oleh modul domain lain |
| `<domain>` (impl) | Controller, Service, Repository, JPA Entity | Disembunyikan dari modul lain; tidak boleh di-`import` lintas domain |

Karena Maven menolak kelas yang tidak ada di *classpath*, batas ini ditegakkan oleh **compiler**, bukan sekadar konvensi. **ArchUnit** menjadi lapis pertahanan kedua: percobaan mem-*bypass* interface `-client` menyebabkan *build failure*.

### 13.A.2 Pemetaan 49 Tabel → Modul

Target: **8 modul impl + 6 modul client + 1 modul app = 15 modul Maven.**

| Modul impl | Tabel yang dikelola | Butuh `-client`? |
|---|---|---|
| `snack-platform` | `document_sequences`, `idempotency_keys` + `ApiResponse<T>`, `@RestControllerAdvice`, paging wrapper | **Ya** — generator `doc_no` dipanggil hampir semua modul |
| `snack-auth` | `roles`, `permissions`, `role_permissions`, `users`, `refresh_tokens` | **Ya** — `created_by_user_id` dibutuhkan lintas modul |
| `snack-master` | `categories`, `products`, `outlets`, `price_codes`, `price_code_items`, `routes`, `route_outlets` | **Ya** — lookup produk / outlet / harga |
| `snack-auth` | `users`, `roles`, `permissions` | **Ya** — `UserClient`: mengubah `sales_user_id` / `created_by_user_id` (UUID polos) jadi nama yang bisa dibaca di layar |
| `snack-stock` | `stock_locations`, `production_batches`, `stock_movements`, `stock_balances`, `stock_opnames`, `stock_opname_items` | **Ya** — `reduceStock` / `restoreStock` |
| `snack-trip` | `trips`, `trip_van_loadings(+items)`, `trip_expenses`, `trip_closures`, `cargo_shipments(+items)`, `cargo_pickups`, `cargo_titip_balances` | Ya (tipis) — validasi `trip_id` |
| `snack-sales` | `quotations(+items)`, `invoices(+items)`, `receipts(+allocations, evidences)`, `foc_*`, `activities(+photos, stock_returns)` | Tidak — tidak ada modul yang memanggilnya |
| `snack-notification` | `notifications` | **Ya** — *event-driven* via `ApplicationEventPublisher` |
| `snack-reporting` | `audit_logs`, `system_settings`, `bulk_imports` + dashboard, performance, forecast, export | Tidak — bergantung ke semua, dipanggil nol |

`activities` sengaja **digabung ke `snack-sales`** karena terikat erat pada quotation/invoice — keduanya satu alur kerja sales di lapangan. Memisahkannya hanya menambah modul tanpa memberi manfaat batas.

### 13.A.3 Dua Aturan Wajib

**Aturan 1 — Modul `-client` dibuat HANYA bila domain tersebut benar-benar dipanggil domain lain.**
Tanpa aturan ini, 10 kelompok domain × 2 modul akan menghasilkan ~21 modul Maven, sebagian di antaranya kosong. Aturan ini menekan jumlah modul ke angka yang realistis dikerjakan (14).

**Aturan 2 — Kompromi Foreign Key: FK dipertahankan di DDL, `@ManyToOne` lintas modul dilarang di JPA.**

Terdapat konflik nyata antara dua kebutuhan:
- [DB_SCHEMA.md](DB_SCHEMA.md) bersifat FK-berat lintas domain (`quotations.outlet_id → outlets(id)`, `quotations.trip_id → trips(id)`, dst.) demi integritas referensial.
- Arsitektur modular monolith melarang relasi ORM lintas modul.

**Jalan tengah yang diambil:**

| Lapis | Keputusan |
|---|---|
| DDL PostgreSQL | **FK tetap ada** — integritas data terjaga di level basis data |
| JPA Entity | **`@ManyToOne` lintas modul dilarang** — cukup simpan `UUID` polos (`private UUID outletId;`) |
| Relasi internal modul | `@ManyToOne` / `@OneToMany` **tetap boleh** (mis. `Invoice` ↔ `InvoiceItem`) |
| Akses data lintas modul | **Wajib** melalui interface `-client`, bukan repository modul lain |

Kompromi ini memenuhi semangat arsitektur modular **tanpa mengorbankan integritas data** dan **tanpa mengubah [DB_SCHEMA.md](DB_SCHEMA.md) sama sekali**. ArchUnit bertugas menjaga agar aturan JPA ini tidak dilanggar (lihat R-14, §15).

---

## 14. Roadmap RUP

| Fase | Periode | Deliverable | Milestone |
|---|---|---|---|
| **Inception** | April 2026 | Wawancara stakeholder, observasi lapangan, problem statement, scoping | ✔ DONE |
| **Elaboration — Iterasi 1** | Mei 2026 | Model domain, DB_SCHEMA v1.0, API_CONTRACT v2.0, OWNER_FLOW v1.0; wireframe & alur kerja per peran | ✔ DONE |
| **Elaboration — Iterasi 2** | **Juli – Agustus 2026 (sekarang)** | **PRD v3.0 + PDD v2.0** — arsitektur backend modular monolith & klien Next.js/React Native; penetapan cakupan **MVP 1** (§12.3); **revisi UP** (tujuan #11 & #12). **Spike wajib**: (a) cetak struk ESC/POS di React Native (R-11), (b) antrean luring op-sqlite + Drizzle (R-12) | **Deadline dokumen** |
| **Construction — Iterasi 1** | September – Oktober 2026 | Backend modul `snack-platform`/`auth`/`master`/`stock`/`sales` + Next.js (owner & warehouse). Fokus: FR-AUTH, FR-RBAC, FR-MD, FR-PRICE, FR-PROD, FR-WH, FR-DASH | Fondasi MVP 1 |
| **Construction — Iterasi 2** | November 2026 | Modul `snack-trip`: FR-TRIP (trip, van loading, **cargo**, **titip barang**, **FR-EXP**, tutup-trip+opname+setoran), **FR-TOPUP**, **FR-PACK**. React Native (sales): FR-ACT (GPS + foto), FR-SALES (konsinyasi & direct), FR-BAL, FR-RET, FR-PAY, FR-CHK, FR-FOC, **FR-SWAP**, **FR-OFFLINE**, **FR-PRINT**. Modul `snack-notification`/`snack-reporting`: FR-AR (debtor aging), FR-EXPORT (laporan), FR-NOTIF, FR-SET, FR-TRIPMON. Target: **seluruh 13 tujuan penelitian §12.3.1 terpenuhi** | **MVP 1 lengkap** |
| **Transition** | Desember 2026 | Black Box Testing seluruh FR MVP 1, UAT dengan owner UMKM, training, dokumentasi user manual | **Sidang akhir** & go-live |
| **Pasca-penelitian** | 2027 → | **FR-AUDIT**, **FR-PERF**, **FR-IMPORT**, **FR-FCST** (forecasting) — fitur pendukung owner tingkat lanjut. *(Amandemen 18–19 Jul: trip/cargo/titip, expense/setoran, offline, print, GPS, konsinyasi/balance, FOC kini di MVP 1 — dipindah dari daftar ini.)* | Fitur lanjutan |

**Dasar penjadwalan.** Sistem terdiri atas tiga basis kode (Spring Boot, Next.js, React Native) yang dikerjakan satu orang, sehingga jadwal disusun dengan mendahulukan jalur kritis: backend menjadi prasyarat kedua klien. Cakupan MVP 1 (§12.3) ditetapkan lebih dulu agar penambahan fitur di luar tujuan penelitian tidak menggerus waktu yang tersedia (R-09, R-13).

**Spike R-11 & R-12 dijadwalkan pada Elaboration Iterasi 2 — bukan saat Construction.** Keduanya menopang Tujuan Penelitian #12 (cetak struk) dan #11 (transaksi luring), dan keduanya berada pada ekosistem yang belum terbukti: pustaka pembungkus printer di React Native sudah bertahun-tahun tidak dipelihara, sedangkan antrean sinkronisasi harus ditulis sendiri. Keduanya kini **berada di dalam MVP 1**, sehingga kegagalannya berdampak langsung pada kelulusan. Memvalidasinya sekarang menyisakan ruang untuk mengganti pendekatan; kegagalan yang baru ditemukan pada November tidak menyisakan waktu perbaikan sama sekali.

**Fitur di luar MVP 1 tetap dirancang lengkap** dalam dokumen ini dan diletakkan pada fase pasca-penelitian. Rancangan tersebut bukan pelengkap dokumen: usaha ini nyata menjalankan distribusi van canvasing multi-provinsi dengan cargo ekspedisi dan rute berhari-hari tanpa sinyal, sehingga sistem baru benar-benar melayani seluruh proses bisnisnya setelah fase tersebut rampung. Merancangnya sekarang — selagi hasil observasi lapangan masih segar — menghindarkan perancangan ulang di kemudian hari.

---

## 15. Risk Register

| ID | Risiko | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| R-01 | Sales offline saat transaksi penting → kehilangan data | Medium | High | SQLite lokal (op-sqlite) + pending queue + auto-sync; FR-OFFLINE-* |
| R-02 | Stok dimodifikasi warehouse saat sales sedang transaksi offline → konflik sync | Medium | Medium | Server validate stok saat sync; FAILED status + UX retry; FR-OFFLINE-05 |
| R-03 | Duplikat data akibat retry koneksi lambat | High | High | Idempotency key UUID v4 wajib di setiap mutating request; FR-OFFLINE-04 |
| R-04 | Printer thermal tidak kompatibel dengan device HP murah | Medium | Medium | Bluetooth thermal printer umum di UMKM; uji minimal 3 merek. Risiko pada sisi pustaka ditangani terpisah di **R-11** |
| R-05 | Doc_no race condition (2 sales generate bareng) | Low | High | `SELECT FOR UPDATE` di `document_sequences` per (prefix, year); transaksional dengan create dokumen |
| R-06 | GPS check-in di pelosok tidak akurat / off | Medium | Low | Toleransi (allow null lat/long bila device gagal lock GPS dalam 10 detik); tetap foto wajib |
| R-07 | Storage foto outlet membludak | Medium | Medium | Compress sebelum upload (< 500KB); rotation/cleanup tahunan |
| ~~R-08~~ | ~~Refund disetujui owner tapi sales sudah pulang~~ | — | — | **Risiko HILANG** sejak refund dicabut 14 Agu 2026 (§10.15): tak ada lagi alur persetujuan uang yang bisa selesai setelah sales pulang. |
| R-09 | Scope creep skripsi → mahasiswa kelelahan | High | High | MoSCoW prioritization; **§12.3 Batasan Implementasi** membatasi cakupan yang didemonstrasikan secara tertulis sehingga scope tidak melebar diam-diam; finalisasi cakupan bersama pembimbing di Elaboration Iterasi 2 |
| R-10 | UMKM tidak adopt sistem setelah deploy | Medium | High | UAT awal di Construction Iterasi 1 dengan owner; training intensif di Transition |
| **R-11** | **Pustaka pembungkus thermal printer di React Native tidak terpelihara** — `react-native-bluetooth-escpos-printer` berhenti di v0.0.5 (Jan 2019); `react-native-thermal-receipt-printer` berhenti di v1.2.0-rc.2 (Des 2023). **Mengancam Tujuan Penelitian #12 & FR-PRINT-*** — termasuk MVP 1, sehingga menjadi **risiko kelulusan** | **High** | **High** | Tidak bergantung pada pembungkus: susun byte ESC/POS via `@point-of-sale/receipt-printer-encoder` (aktif, v3.0.3 Apr 2025) + transport BLE via `react-native-ble-plx` (aktif, commit Mar 2026), dengan Adapter Pattern memisahkan penyusunan struk dari pengiriman (§13.4b). **Spike wajib pada Elaboration Iterasi 2 — sebelum Construction dimulai**, selagi masih tersedia ruang mengganti pendekatan |
| **R-12** | **Antrean sinkronisasi offline harus ditulis sendiri** — tidak ada pustaka React Native yang menyediakan type-safety, reaktivitas, dan protokol antrean sekaligus tanpa memaksakan skema sync-nya sendiri. **Mengancam Tujuan Penelitian #11 & FR-OFFLINE-*** — termasuk MVP 1 | Medium | **High** | op-sqlite + Drizzle ORM untuk type-safety; antrean & status transisi ditulis sendiri sesuai FR-OFFLINE-02/03, sehingga desain idempotency FR-OFFLINE-04 dapat dipenuhi utuh (§13.4a). **Spike bersamaan dengan R-11** |
| **R-13** | **Tiga basis kode (Spring Boot + Next.js + React Native) dikerjakan satu orang** | High | High | Kunci kontrak `ApiResponse<T>` di awal (sudah terdefinisi, [API_CONTRACT.md](API_CONTRACT.md)) agar ketiga basis kode dapat maju tanpa saling menunggu; kerjakan alur MVP 1 §12.3.3 secara end-to-end tipis lebih dulu, baru melebar per fitur; §12.3 membatasi cakupan implementasi secara eksplisit |
| **R-14** | Konflik FK lintas domain di [DB_SCHEMA.md](DB_SCHEMA.md) vs larangan relasi lintas modul pada modular monolith | Medium | Medium | Kompromi §13.A.3 Aturan 2: FK dipertahankan di DDL PostgreSQL, `@ManyToOne` lintas modul dilarang di JPA (simpan UUID polos), akses lintas modul wajib via interface `-client`. ArchUnit sebagai penjaga otomatis |

---

## 16. Success Metrics (KPI)

| KPI | Baseline (Manual) | Target Sistem |
|---|---|---|
| Waktu input 1 transaksi penjualan ke outlet | ≥ 5 menit (catat manual + hitung) | ≤ 2 menit (mobile form + auto-doc_no) |
| Waktu rekap harian warehouse | ≥ 2 jam (sort spreadsheet) | ≤ 15 menit (lihat dashboard + export) |
| Selisih stok fisik vs catatan | tidak terukur | ≤ 2% per opname bulanan |
| Hari delay info penjualan ke owner | rata-rata ≥ 14 hari (saat sales pulang) | < 1 hari (sync harian saat sinyal ada) |
| Akurasi penagihan piutang | sering lupa | 100% tertagih atau ditandai overdue |
| Adopsi sistem oleh user | 0% (baseline) | 100% transaksi via sistem pada bulan ke-3 setelah deploy |

---

## 17. Lampiran

- **DB Schema lengkap**: [DB_SCHEMA.md](DB_SCHEMA.md)
- **API Contract**: [API_CONTRACT.md](API_CONTRACT.md)
- **PDD (Product Design Document)**: [PDD.md](PDD.md)
- **Owner Flow End-to-End**: [OWNER_FLOW.md](OWNER_FLOW.md) — detail 22 fitur owner + user journey + wireframe
- **Usulan Penelitian (UP)**: [`Final UP - Fajri.pdf`](../Final%20UP%20-%20Fajri.pdf) — dokumen penelitian yang mengikat. §1.2 Identifikasi Masalah, §1.3.2 Tujuan, dan §1.4 Batasan Masalah menjadi dasar penetapan cakupan **MVP 1** pada §12.3.
