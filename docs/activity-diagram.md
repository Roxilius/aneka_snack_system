# Activity Diagram
## Sistem Inventory & Penjualan Aneka Snack Minang

| Atribut | Nilai |
|---|---|
| **Versi** | 2.0 |
| **Tanggal** | 12 September 2026 |
| **Penulis** | Fajri Khairan Masti (NIM 02032311021) |
| **Notasi** | UML Activity Diagram dengan *swimlane* — PlantUML (di berkas ini) dan draw.io ([diagrams/activity/](diagrams/activity/)) |
| **Sumber** | [USE_CASE_MODEL.md](USE_CASE_MODEL.md) v3.0 §4 |
| **Isi** | 65 diagram per use case + 1 diagram rangkaian kunjungan outlet |

### Riwayat Revisi

| Versi | Tanggal | Perubahan |
|---|---|---|
| 1.0 | 12 Sep 2026 | Terbitan pertama: diagram rinci per use case (endpoint & kode kesalahan). |
| 2.0 | 12 Sep 2026 | **Disederhanakan** menjadi alur aktivitas / proses bisnis dan interaksi pengguna–sistem saja — tanpa endpoint, kode kesalahan, maupun detail teknis API. Versi draw.io ditambahkan di [diagrams/activity/](diagrams/activity/); keduanya dibangkitkan dari definisi alur yang sama sehingga isinya identik. |

### Hubungan dengan dokumen lain

Berkas ini menggantikan §4 *Activity Diagram* di [PDD.md](PDD.md). Diagram di sini
menggambarkan **alur aktivitas**, bukan dokumentasi API: detail endpoint, kode kesalahan,
dan aturan teknis ada di [USE_CASE_MODEL.md](USE_CASE_MODEL.md) dan
[API_CONTRACT.md](API_CONTRACT.md). Bila alurnya berbeda dari USE_CASE_MODEL, yang berlaku
adalah USE_CASE_MODEL — perbaiki diagramnya.

### Cara membaca

| Unsur | Arti |
|---|---|
| Lajur aktor — `Pengguna`, `Owner`, `Warehouse Staff`, `Sales Staff` | Aksi yang dilakukan manusia |
| Lajur `Sistem` | Tanggapan aplikasi (web / mobile beserta server) |
| Keputusan `if … then (tidak)` → `stop` | Kondisi gagal: sistem menampilkan pesan lalu alur berhenti |
| `repeat … repeat while` | Langkah yang diulang sampai kondisinya terpenuhi |

**Merender:** blok ` ```plantuml ` bisa dilihat lewat ekstensi VS Code *PlantUML* atau
<https://www.plantuml.com/plantuml>. Versi draw.io (satu berkas `.drawio` per use case)
dibuka lewat ekstensi VS Code *Draw.io Integration* atau <https://app.diagrams.net>, dan
tata letaknya bisa dirapikan dengan tangan sebelum diekspor ke PNG untuk naskah skripsi.

**Cakupan.** Seluruh use case aktif di katalog USE_CASE_MODEL §2. Yang tidak digambar:
UC-O-06 & UC-O-07 (dicabut), UC-O-19, UC-O-27, UC-W-08, dan UC-S-13 (nomor tidak dipakai
atau dihapus). UC-G-05 dan UC-S-21 belum diimplementasi (⏳) tetapi tetap digambar dari
spesifikasinya.

---

## Daftar Isi

1. [UC-G — Use Case Umum](#1-uc-g--use-case-umum)
2. [UC-O — Use Case Owner](#2-uc-o--use-case-owner)
3. [UC-W — Use Case Warehouse Staff](#3-uc-w--use-case-warehouse-staff)
4. [UC-S — Use Case Sales Staff](#4-uc-s--use-case-sales-staff)
5. [Rangkaian Kunjungan Outlet](#5-rangkaian-kunjungan-outlet)

---


## 1. UC-G — Use Case Umum

### Gambar 1.1 — UC-G-01 Login

Versi draw.io: [UC-G-01-login.drawio](diagrams/activity/UC-G-01-login.drawio)

```plantuml
@startuml
title UC-G-01 Login

|Pengguna|
start
:Membuka aplikasi;
:Mengisi email dan password;
:Menekan tombol Masuk;

|Sistem|
:Memvalidasi data login;

if (Data valid?) then (tidak)
  :Menampilkan pesan validasi;
  stop
endif

:Memeriksa kredensial pengguna;

if (Kredensial valid?) then (tidak)
  :Menampilkan pesan login gagal;
  stop
endif

:Memeriksa hak akses platform;

if (Platform diizinkan?) then (tidak)
  :Menampilkan pesan akses ditolak;
  stop
endif

:Membuat sesi login;
:Mengarahkan pengguna ke dashboard;

|Pengguna|
:Melihat dashboard;
stop

@enduml
```

### Gambar 1.2 — UC-G-02 Perpanjang Sesi

Versi draw.io: [UC-G-02-perpanjang-sesi.drawio](diagrams/activity/UC-G-02-perpanjang-sesi.drawio)

```plantuml
@startuml
title UC-G-02 Perpanjang Sesi

|Sales Staff|
start
:Menggunakan aplikasi;

|Sistem|
:Mendeteksi sesi kedaluwarsa;
:Memperbarui sesi secara otomatis;

if (Berhasil?) then (gagal)
  :Mengarahkan ke halaman login (data antrean tetap tersimpan);
  stop
endif

:Melanjutkan permintaan yang tertunda;
stop

@enduml
```

### Gambar 1.3 — UC-G-03 Logout

Versi draw.io: [UC-G-03-logout.drawio](diagrams/activity/UC-G-03-logout.drawio)

```plantuml
@startuml
title UC-G-03 Logout

|Pengguna|
start
:Menekan tombol Keluar;

|Sistem|

if (Tidak ada data tertunda?) then (tidak)
else (ada data tertunda)
  :Menampilkan peringatan data belum terkirim;

|Pengguna|
  :Menegaskan keluar;
endif

|Sistem|
:Mengakhiri sesi pengguna;
:Menampilkan halaman login;
stop

@enduml
```

### Gambar 1.4 — UC-G-04 Ganti Password Sendiri

Versi draw.io: [UC-G-04-ganti-password-sendiri.drawio](diagrams/activity/UC-G-04-ganti-password-sendiri.drawio)

```plantuml
@startuml
title UC-G-04 Ganti Password Sendiri

|Owner|
start
:Memilih Ganti password saya di menu Pengguna;

|Sistem|
:Menampilkan form ganti password;

|Owner|
:Mengisi password lama dan password baru (dua kali);
:Menekan Simpan;

|Sistem|
:Memeriksa password lama dan password baru;

if (Data valid?) then (tidak)
  :Menampilkan pesan validasi;
  stop
endif

:Menyimpan password baru dan memutus sesi lain;
:Menampilkan pesan berhasil;
stop

@enduml
```

### Gambar 1.5 — UC-G-05 Lihat Notifikasi In-App ⏳

> ⏳ Belum diimplementasi — diagram mengikuti spesifikasinya.

Versi draw.io: [UC-G-05-lihat-notifikasi-in-app.drawio](diagrams/activity/UC-G-05-lihat-notifikasi-in-app.drawio)

```plantuml
@startuml
title UC-G-05 Lihat Notifikasi In-App

|Sistem|
start
:Memeriksa notifikasi baru secara berkala;
:Menampilkan jumlah notifikasi belum dibaca;

|Pengguna|
:Membuka daftar notifikasi;
:Memilih salah satu notifikasi;

|Sistem|
:Menandai notifikasi sudah dibaca;
:Membuka halaman terkait;
stop

@enduml
```


---


## 2. UC-O — Use Case Owner

### Gambar 2.1 — UC-O-01 Lihat Dashboard Owner

Versi draw.io: [UC-O-01-lihat-dashboard-owner.drawio](diagrams/activity/UC-O-01-lihat-dashboard-owner.drawio)

```plantuml
@startuml
title UC-O-01 Lihat Dashboard Owner

|Owner|
start
:Membuka menu Dashboard;
:Memilih periode;

|Sistem|
:Menghitung ringkasan penjualan, piutang, kas, trip, dan stok;

if (Berhasil?) then (gagal)
  :Menampilkan pesan gagal memuat;
  stop
endif

:Menampilkan KPI, grafik tren, dan daftar ringkas;

|Owner|
:Membaca ringkasan bisnis;
stop

@enduml
```

### Gambar 2.2 — UC-O-02 Kelola Kategori Produk

Versi draw.io: [UC-O-02-kelola-kategori-produk.drawio](diagrams/activity/UC-O-02-kelola-kategori-produk.drawio)

```plantuml
@startuml
title UC-O-02 Kelola Kategori Produk

|Owner|
start
:Membuka menu Kategori;

|Sistem|
:Menampilkan daftar kategori;

|Owner|
:Memilih Tambah / Ubah / Hapus;

if (Tambah / ubah?) then (tambah / ubah)
  :Mengisi nama kategori dan prefix SKU;
  :Menekan Simpan;

|Sistem|
  :Memvalidasi data;

  if (Data valid?) then (tidak)
    :Menampilkan pesan validasi;
    stop
  endif

  :Menyimpan kategori;
else (hapus)
  :Menampilkan konfirmasi hapus;

|Owner|
  :Menegaskan hapus;

|Sistem|
  :Menghapus kategori bila tidak dipakai produk;
endif

:Menampilkan daftar terbaru;
stop

@enduml
```

### Gambar 2.3 — UC-O-03 Kelola Produk

Versi draw.io: [UC-O-03-kelola-produk.drawio](diagrams/activity/UC-O-03-kelola-produk.drawio)

```plantuml
@startuml
title UC-O-03 Kelola Produk

|Owner|
start
:Membuka menu Produk;

|Sistem|
:Menampilkan daftar produk;

|Owner|
:Memilih Tambah / Ubah / Hapus;

if (Tambah / ubah?) then (tambah / ubah)
  :Mengisi nama, kategori, harga dasar, satuan, dan batas stok menipis;
  :Menekan Simpan;

|Sistem|
  :Memvalidasi data;

  if (Data valid?) then (tidak)
    :Menampilkan pesan validasi;
    stop
  endif

  :Membuat SKU otomatis dan menyimpan produk;
else (hapus)
  :Menampilkan konfirmasi hapus;

|Owner|
  :Menegaskan hapus;

|Sistem|
  :Menghapus produk (riwayat transaksi tetap tersimpan);
endif

:Menampilkan daftar terbaru;
stop

@enduml
```

### Gambar 2.4 — UC-O-04 Aktifkan / Nonaktifkan Produk

Versi draw.io: [UC-O-04-aktifkan-nonaktifkan-produk.drawio](diagrams/activity/UC-O-04-aktifkan-nonaktifkan-produk.drawio)

```plantuml
@startuml
title UC-O-04 Aktifkan / Nonaktifkan Produk

|Owner|
start
:Menggeser sakelar Aktif pada produk;

|Sistem|
:Mengubah status produk;

if (Berhasil?) then (gagal)
  :Mengembalikan sakelar dan tampil pesan;
  stop
endif

:Memperbarui status (produk nonaktif tidak dijual sales);
stop

@enduml
```

### Gambar 2.5 — UC-O-05 Kelola Outlet

Versi draw.io: [UC-O-05-kelola-outlet.drawio](diagrams/activity/UC-O-05-kelola-outlet.drawio)

```plantuml
@startuml
title UC-O-05 Kelola Outlet

|Owner|
start
:Membuka menu Outlet;

|Sistem|
:Menampilkan daftar outlet;

|Owner|
:Memilih Tambah / Ubah / Hapus;

if (Tambah / ubah?) then (tambah / ubah)
  :Mengisi nama, kode, alamat, provinsi, koordinat, dan golongan harga;
  :Menekan Simpan;

|Sistem|
  :Memvalidasi data;

  if (Data valid?) then (tidak)
    :Menampilkan pesan validasi;
    stop
  endif

  :Menyimpan outlet berstatus aktif;
else (hapus)
  :Menampilkan konfirmasi hapus;

|Owner|
  :Menegaskan hapus;

|Sistem|
  :Menghapus outlet bila tidak punya piutang dan tidak dalam trip berjalan;
endif

:Menampilkan daftar terbaru;
stop

@enduml
```

### Gambar 2.6 — UC-O-08 Kelola Golongan Harga

Versi draw.io: [UC-O-08-kelola-golongan-harga.drawio](diagrams/activity/UC-O-08-kelola-golongan-harga.drawio)

```plantuml
@startuml
title UC-O-08 Kelola Golongan Harga

|Owner|
start
:Membuka menu Harga Outlet;

|Sistem|
:Menampilkan daftar golongan harga;

|Owner|
:Memilih Tambah / Ubah / Hapus;

if (Tambah / ubah?) then (tambah / ubah)
  :Mengisi nama dan keterangan golongan;
  :Menekan Simpan;

|Sistem|
  :Memvalidasi data;

  if (Data valid?) then (tidak)
    :Menampilkan pesan validasi;
    stop
  endif

  :Menyimpan golongan harga;
else (hapus)
  :Menampilkan konfirmasi hapus;

|Owner|
  :Menegaskan hapus;

|Sistem|
  :Menghapus golongan bila tidak dipakai outlet;
endif

:Menampilkan daftar terbaru;
stop

@enduml
```

### Gambar 2.7 — UC-O-09 Susun Isi Golongan Harga

Versi draw.io: [UC-O-09-susun-isi-golongan-harga.drawio](diagrams/activity/UC-O-09-susun-isi-golongan-harga.drawio)

```plantuml
@startuml
title UC-O-09 Susun Isi Golongan Harga

|Owner|
start
:Membuka detail golongan harga;

|Sistem|
:Menampilkan seluruh produk beserta harganya;

|Owner|
:Mengubah harga produk;

|Sistem|
:Menahan perubahan sebagai draf;

|Owner|

if (Simpan?) then (batalkan)

|Sistem|
  :Membuang draf;
  stop
endif

:Memvalidasi harga;

if (Data valid?) then (tidak)
  :Menampilkan pesan validasi;
  stop
endif

:Menyimpan seluruh harga sekaligus;
:Menampilkan harga terbaru;
stop

@enduml
```

### Gambar 2.8 — UC-O-10 Kelola Rute

Versi draw.io: [UC-O-10-kelola-rute.drawio](diagrams/activity/UC-O-10-kelola-rute.drawio)

```plantuml
@startuml
title UC-O-10 Kelola Rute

|Owner|
start
:Membuka menu Rute;

|Sistem|
:Menampilkan daftar rute;

|Owner|
:Memilih Tambah / Ubah / Hapus;

if (Tambah / ubah?) then (tambah / ubah)
  :Mengisi nama dan keterangan rute;
  :Menekan Simpan;

|Sistem|
  :Memvalidasi data;

  if (Data valid?) then (tidak)
    :Menampilkan pesan validasi;
    stop
  endif

  :Menyimpan rute;
else (hapus)
  :Menampilkan konfirmasi hapus;

|Owner|
  :Menegaskan hapus;

|Sistem|
  :Menghapus rute bila tidak ada trip berjalan;
endif

:Menampilkan daftar terbaru;
stop

@enduml
```

### Gambar 2.9 — UC-O-11 Susun Urutan Outlet dalam Rute

Versi draw.io: [UC-O-11-susun-urutan-outlet-dalam-rute.drawio](diagrams/activity/UC-O-11-susun-urutan-outlet-dalam-rute.drawio)

```plantuml
@startuml
title UC-O-11 Susun Urutan Outlet dalam Rute

|Owner|
start
:Membuka detail rute;

|Sistem|
:Menampilkan susunan outlet;

|Owner|
:Menambah, membuang, dan menggeser urutan outlet;
:Menekan Simpan;

|Sistem|
:Memeriksa tidak ada outlet ganda;

if (Bebas outlet ganda?) then (ada outlet ganda)
  :Menampilkan pesan outlet ganda;
  stop
endif

:Menyimpan urutan kunjungan;
:Menampilkan susunan terbaru;
stop

@enduml
```

### Gambar 2.10 — UC-O-12 Kelola Pengguna

Versi draw.io: [UC-O-12-kelola-pengguna.drawio](diagrams/activity/UC-O-12-kelola-pengguna.drawio)

```plantuml
@startuml
title UC-O-12 Kelola Pengguna

|Owner|
start
:Membuka menu Pengguna;

|Sistem|
:Menampilkan daftar akun;

|Owner|
:Memilih Tambah / Ubah / Nonaktifkan;

if (Tambah / ubah?) then (tambah / ubah)
  :Mengisi nama, email, telepon, peran, dan password awal;
  :Menekan Simpan;

|Sistem|
  :Memvalidasi data;

  if (Data valid?) then (tidak)
    :Menampilkan pesan validasi;
    stop
  endif

  :Menyimpan akun beserta perannya;
else (nonaktifkan / hapus)
  :Menampilkan konfirmasi;

|Owner|
  :Menegaskan;

|Sistem|
  :Menonaktifkan / menghapus akun (bukan akun sendiri);
endif

:Menampilkan daftar terbaru;
stop

@enduml
```

### Gambar 2.11 — UC-O-13 Reset Password Pengguna

Versi draw.io: [UC-O-13-reset-password-pengguna.drawio](diagrams/activity/UC-O-13-reset-password-pengguna.drawio)

```plantuml
@startuml
title UC-O-13 Reset Password Pengguna

|Owner|
start
:Menerima laporan staf lupa password;
:Memilih Reset password pada akun staf;

|Sistem|
:Menampilkan dialog reset password;

|Owner|
:Mengetik password baru dua kali;
:Menekan Simpan;

|Sistem|
:Memeriksa kedua isian sama;

if (Kedua isian sama?) then (tidak)
  :Menampilkan pesan password tidak sama;
  stop
endif

:Menyimpan password baru dan memutus sesi staf;

|Owner|
:Menyampaikan password baru kepada staf;
stop

@enduml
```

### Gambar 2.12 — UC-O-14 Atur Izin Role

Versi draw.io: [UC-O-14-atur-izin-role.drawio](diagrams/activity/UC-O-14-atur-izin-role.drawio)

```plantuml
@startuml
title UC-O-14 Atur Izin Role

|Owner|
start
:Membuka menu Peran & Izin;

|Sistem|
:Menampilkan daftar peran;

|Owner|
:Memilih peran;

|Sistem|
:Menampilkan daftar izin per kelompok;

|Owner|
:Mencentang / mengosongkan izin;
:Menekan Simpan;

|Sistem|
:Memeriksa akses kelola pengguna masih ada pemegangnya;

if (Perubahan aman?) then (akses terkunci)
  :Menampilkan pesan akses akan terkunci;
  stop
endif

:Menyimpan izin dan mencatat riwayat perubahan;
:Izin baru langsung berlaku;
stop

@enduml
```

### Gambar 2.13 — UC-O-15 Lihat Detail & Riwayat Outlet

Versi draw.io: [UC-O-15-lihat-detail-dan-riwayat-outlet.drawio](diagrams/activity/UC-O-15-lihat-detail-dan-riwayat-outlet.drawio)

```plantuml
@startuml
title UC-O-15 Lihat Detail & Riwayat Outlet

|Owner|
start
:Memilih outlet di daftar;

|Sistem|
:Memuat data outlet;

if (Ditemukan?) then (tidak)
  :Menampilkan halaman tidak ditemukan;
  stop
endif

:Menampilkan identitas, penjualan, piutang, invoice, dan riwayat kunjungan;

|Owner|
:Membaca detail dan riwayat outlet;
stop

@enduml
```

### Gambar 2.14 — UC-O-16 Buat Trip

Versi draw.io: [UC-O-16-buat-trip.drawio](diagrams/activity/UC-O-16-buat-trip.drawio)

```plantuml
@startuml
title UC-O-16 Buat Trip

|Owner|
start
:Membuka menu Trip dan menekan Tambah;

|Sistem|
:Menampilkan form beserta pilihan rute, sales, dan van;

|Owner|
:Memilih rute, sales, van, dan tanggal;
:Menekan Simpan;

|Sistem|
:Memeriksa rute berisi outlet dan sales tidak sedang bertugas;

if (Data valid?) then (tidak)
  :Menampilkan pesan validasi;
  stop
endif

:Menyimpan trip berstatus direncanakan;
:Trip siap dimuat oleh gudang;
stop

@enduml
```

### Gambar 2.15 — UC-O-17 Tutup Trip & Rekonsiliasi Setoran

Versi draw.io: [UC-O-17-tutup-trip-dan-rekonsiliasi-setoran.drawio](diagrams/activity/UC-O-17-tutup-trip-dan-rekonsiliasi-setoran.drawio)

```plantuml
@startuml
title UC-O-17 Tutup Trip & Rekonsiliasi Setoran

|Warehouse Staff|
start
:Menghitung sisa van dan mengosongkan van;

|Sales Staff|
:Menyetorkan uang tunai kepada owner;

|Owner|
:Membuka trip yang akan ditutup;

|Sistem|
:Menghitung setoran seharusnya (penjualan tunai dikurangi biaya);

|Owner|
:Memasukkan jumlah uang yang diterima;

|Sistem|
:Menampilkan selisih setoran;

|Owner|
:Menegaskan penutupan trip;

|Sistem|
:Memeriksa van sudah kosong;

if (Kosong?) then (belum kosong)
  :Menampilkan pesan kosongkan van dulu;
  stop
endif

:Mencatat penutupan dan selisih setoran;
:Status trip menjadi selesai;
stop

@enduml
```

### Gambar 2.16 — UC-O-18 Monitor Trip Aktif

Versi draw.io: [UC-O-18-monitor-trip-aktif.drawio](diagrams/activity/UC-O-18-monitor-trip-aktif.drawio)

```plantuml
@startuml
title UC-O-18 Monitor Trip Aktif

|Owner|
start
:Membuka menu Trip dan memilih trip;

|Sistem|
:Menampilkan ringkasan trip dan lini masa kunjungan;

|Owner|

if (Pantau posisi?) then (lihat kunjungan)

|Sistem|
  :Menampilkan detail kunjungan: slip, tagihan, pembayaran, barang gratis;
  stop
endif

repeat
:Menampilkan peta rute dan posisi terakhir sales;
:Menampilkan umur data;

if (Trip berjalan?) then (tidak)
  :Penyegaran otomatis berhenti;
  stop
endif

:Menyegarkan data setiap 30 detik;

|Owner|
repeat while (Layar ditutup?) is (masih dibuka) not (layar ditutup)
stop

@enduml
```

### Gambar 2.17 — UC-O-20 Pantau Piutang & Umur Utang

Versi draw.io: [UC-O-20-pantau-piutang-dan-umur-utang.drawio](diagrams/activity/UC-O-20-pantau-piutang-dan-umur-utang.drawio)

```plantuml
@startuml
title UC-O-20 Pantau Piutang & Umur Utang

|Owner|
start
:Membuka menu Piutang;

|Sistem|
:Menghitung piutang dan umur utang per outlet;

if (Ada piutang?) then (tidak)
  :Menampilkan keterangan tidak ada piutang;
  stop
endif

:Menampilkan daftar outlet, paling mendesak di atas;

|Owner|
:Memilih outlet;

|Sistem|
:Menampilkan invoice yang belum lunas;

|Owner|
:Menyiapkan penagihan;
stop

@enduml
```

### Gambar 2.18 — UC-O-21 Lihat Forecast & Saran Reorder

Versi draw.io: [UC-O-21-lihat-forecast-dan-saran-reorder.drawio](diagrams/activity/UC-O-21-lihat-forecast-dan-saran-reorder.drawio)

```plantuml
@startuml
title UC-O-21 Lihat Forecast & Saran Reorder

|Owner|
start
:Membuka menu Forecast;
:Memilih periode 30 / 60 / 90 hari;

|Sistem|
:Menghitung rata-rata penjualan, sisa hari stok, dan urgensi;
:Menandai produk yang datanya belum cukup;
:Menampilkan daftar diurutkan menurut urgensi;

|Owner|
:Menentukan jumlah produksi;
stop

@enduml
```

### Gambar 2.19 — UC-O-22 Lihat Laporan FOC

Versi draw.io: [UC-O-22-lihat-laporan-foc.drawio](diagrams/activity/UC-O-22-lihat-laporan-foc.drawio)

```plantuml
@startuml
title UC-O-22 Lihat Laporan FOC

|Owner|
start
:Membuka menu Laporan bagian FOC;

|Sistem|
:Menampilkan data 30 hari terakhir;

|Owner|
:Menyaring periode dan alasan;

|Sistem|
:Menampilkan ringkasan dan daftar barang gratis;

|Owner|
:Mengevaluasi pemberian barang gratis;
stop

@enduml
```

### Gambar 2.20 — UC-O-23 Lihat Performance per Sales

Versi draw.io: [UC-O-23-lihat-performance-per-sales.drawio](diagrams/activity/UC-O-23-lihat-performance-per-sales.drawio)

```plantuml
@startuml
title UC-O-23 Lihat Performance per Sales

|Owner|
start
:Membuka menu Performance;
:Memilih periode dan urutan;

|Sistem|
:Menghitung kinerja setiap sales;
:Menampilkan peringkat dan grafik lima teratas;

|Owner|
:Memilih salah satu sales;

|Sistem|
:Menampilkan rincian kinerja sales;

|Owner|
:Menilai kinerja sales;
stop

@enduml
```

### Gambar 2.21 — UC-O-24 Lihat Audit Log

Versi draw.io: [UC-O-24-lihat-audit-log.drawio](diagrams/activity/UC-O-24-lihat-audit-log.drawio)

```plantuml
@startuml
title UC-O-24 Lihat Audit Log

|Owner|
start
:Membuka menu Audit Log;

|Sistem|
:Menampilkan catatan perubahan terbaru;

|Owner|
:Menyaring entitas, pengguna, dan tanggal;

|Sistem|

if (Ada data?) then (kosong)
  :Menampilkan keterangan kosong / di luar masa simpan;
  stop
endif

:Menampilkan daftar perubahan;

|Owner|
:Memilih satu catatan;

|Sistem|
:Menampilkan nilai sebelum dan sesudah perubahan;
stop

@enduml
```

### Gambar 2.22 — UC-O-25 Kelola Pengaturan Sistem

Versi draw.io: [UC-O-25-kelola-pengaturan-sistem.drawio](diagrams/activity/UC-O-25-kelola-pengaturan-sistem.drawio)

```plantuml
@startuml
title UC-O-25 Kelola Pengaturan Sistem

|Owner|
start
:Membuka menu Pengaturan;

|Sistem|
:Menampilkan pengaturan per kategori;

|Owner|
:Mengubah nilai pengaturan;

|Sistem|
:Menahan perubahan sebagai draf;

|Owner|
:Menekan Simpan;

|Sistem|
:Memvalidasi nilai yang berubah;

if (Data valid?) then (tidak)
  :Menampilkan pesan validasi;
  stop
endif

:Menyimpan perubahan dan mencatat riwayat;
:Pengaturan baru langsung berlaku;
stop

@enduml
```

### Gambar 2.23 — UC-O-26 Export Laporan

Versi draw.io: [UC-O-26-export-laporan.drawio](diagrams/activity/UC-O-26-export-laporan.drawio)

```plantuml
@startuml
title UC-O-26 Export Laporan

|Owner|
start
:Memilih jenis laporan, periode, dan format;
:Menekan Buat berkas;

|Sistem|
:Memeriksa periode;

if (Data valid?) then (tidak)
  :Menampilkan pesan validasi;
  stop
endif

:Mencatat permintaan ekspor;
:Menyusun berkas di latar belakang;
:Menampilkan status di riwayat ekspor;

if (Berhasil?) then (gagal)
  :Menampilkan status gagal beserta sebabnya;
  stop
endif

|Owner|
:Menekan Unduh;

|Sistem|
:Mengirim berkas laporan;
stop

@enduml
```

### Gambar 2.24 — UC-O-28 Batalkan Pembayaran (Void Receipt)

Versi draw.io: [UC-O-28-batalkan-pembayaran-void-receipt.drawio](diagrams/activity/UC-O-28-batalkan-pembayaran-void-receipt.drawio)

```plantuml
@startuml
title UC-O-28 Batalkan Pembayaran (Void Receipt)

|Sales Staff|
start
:Melaporkan pembayaran salah catat;

|Owner|
:Membuka riwayat pembayaran outlet;
:Menekan Batalkan Pembayaran;

|Sistem|
:Menampilkan dialog alasan;

|Owner|
:Mengisi alasan dan menegaskan;

|Sistem|
:Memeriksa alasan dan status kuitansi;

if (Valid?) then (tidak)
  :Menampilkan pesan kesalahan;
  stop
endif

:Membatalkan kuitansi dan mengembalikan sisa tagihan invoice;

|Owner|
:Meminta sales mencatat pembayaran yang benar;
stop

@enduml
```

### Gambar 2.25 — UC-O-29 Catat Pembayaran Masuk Rekening Owner

Versi draw.io: [UC-O-29-catat-pembayaran-masuk-rekening-owner.drawio](diagrams/activity/UC-O-29-catat-pembayaran-masuk-rekening-owner.drawio)

```plantuml
@startuml
title UC-O-29 Catat Pembayaran Masuk Rekening Owner

|Owner|
start
:Membuka piutang outlet;

|Sistem|
:Menampilkan tagihan yang belum lunas;

|Owner|
:Memilih invoice yang dilunasi;
:Mengisi metode, nominal, dan nomor referensi;

|Sistem|
:Menampilkan perkiraan invoice yang akan lunas;

|Owner|
:Menegaskan pembayaran;

|Sistem|
:Memeriksa nominal dan data transfer;

if (Data valid?) then (tidak)
  :Menampilkan pesan validasi;
  stop
endif

:Mengalokasikan pembayaran ke invoice terlama;
:Memperbarui status invoice dan piutang;
stop

@enduml
```


---


## 3. UC-W — Use Case Warehouse Staff

### Gambar 3.1 — UC-W-01 Lihat Dashboard Gudang

Versi draw.io: [UC-W-01-lihat-dashboard-gudang.drawio](diagrams/activity/UC-W-01-lihat-dashboard-gudang.drawio)

```plantuml
@startuml
title UC-W-01 Lihat Dashboard Gudang

|Warehouse Staff|
start
:Membuka menu Dashboard;

|Sistem|
:Menghitung ringkasan stok dan mutasi hari ini;
:Menampilkan antrean pekerjaan: top-up menunggu dan trip siap muat;
:Menampilkan KPI dan pergerakan stok terakhir;

|Warehouse Staff|
:Menindaklanjuti pekerjaan;
stop

@enduml
```

### Gambar 3.2 — UC-W-02 Catat Batch Produksi

Versi draw.io: [UC-W-02-catat-batch-produksi.drawio](diagrams/activity/UC-W-02-catat-batch-produksi.drawio)

```plantuml
@startuml
title UC-W-02 Catat Batch Produksi

|Warehouse Staff|
start
:Membuka Batch Produksi dan menekan Tambah;

|Sistem|
:Menampilkan form dengan usulan kode batch;

|Warehouse Staff|
:Memilih produk dan jumlah per kondisi;
:Menekan Simpan;

|Sistem|
:Memvalidasi jumlah;

if (Data valid?) then (tidak)
  :Menampilkan pesan validasi;
  stop
endif

:Mencatat batch dan menambah stok gudang;
:Menampilkan nomor batch;
stop

@enduml
```

### Gambar 3.3 — UC-W-03 Catat Pergerakan Stok Manual

Versi draw.io: [UC-W-03-catat-pergerakan-stok-manual.drawio](diagrams/activity/UC-W-03-catat-pergerakan-stok-manual.drawio)

```plantuml
@startuml
title UC-W-03 Catat Pergerakan Stok Manual

|Warehouse Staff|
start
:Membuka Pergerakan Stok dan menekan Tambah;
:Memilih maksud: pindah lokasi / barang masuk / penyesuaian;

|Sistem|
:Menampilkan isian lokasi yang sesuai;

|Warehouse Staff|
:Mengisi produk, kondisi, jumlah, lokasi, dan keterangan;
:Menekan Simpan;

|Sistem|
:Memeriksa stok di lokasi asal;

if (Stok cukup?) then (tidak)
  :Menampilkan pesan stok tidak cukup;
  stop
endif

:Mencatat pergerakan dan memperbarui saldo;
stop

@enduml
```

### Gambar 3.4 — UC-W-04 Lihat Saldo Stok per Lokasi & Kondisi

Versi draw.io: [UC-W-04-lihat-saldo-stok-per-lokasi-dan-kondisi.drawio](diagrams/activity/UC-W-04-lihat-saldo-stok-per-lokasi-dan-kondisi.drawio)

```plantuml
@startuml
title UC-W-04 Lihat Saldo Stok per Lokasi & Kondisi

|Warehouse Staff|
start
:Membuka menu Saldo Stok;

|Sistem|
:Menampilkan saldo per produk, lokasi, dan kondisi;

|Warehouse Staff|
:Menyaring produk / lokasi / kondisi;

|Sistem|
:Menampilkan saldo sesuai saringan;

|Warehouse Staff|
:Membaca saldo stok;
stop

@enduml
```

### Gambar 3.5 — UC-W-05 Pantau Produk Stok Menipis

Versi draw.io: [UC-W-05-pantau-produk-stok-menipis.drawio](diagrams/activity/UC-W-05-pantau-produk-stok-menipis.drawio)

```plantuml
@startuml
title UC-W-05 Pantau Produk Stok Menipis

|Warehouse Staff|
start
:Membuka Saldo Stok atau notifikasi stok menipis;

|Sistem|
:Memeriksa produk di bawah batas stok;

if (Ada?) then (tidak)
  :Tidak menampilkan peringatan;
  stop
endif

:Menampilkan peringatan produk stok menipis;

|Warehouse Staff|
:Berkoordinasi dengan bagian produksi;
stop

@enduml
```

### Gambar 3.6 — UC-W-06 Stock Opname Gudang

Versi draw.io: [UC-W-06-stock-opname-gudang.drawio](diagrams/activity/UC-W-06-stock-opname-gudang.drawio)

```plantuml
@startuml
title UC-W-06 Stock Opname Gudang

|Warehouse Staff|
start
:Membuka Opname, menekan Tambah, dan memilih lokasi;

|Sistem|
:Menampilkan stok menurut sistem;

|Warehouse Staff|
:Memasukkan hasil hitung fisik;

|Sistem|
:Menghitung selisih setiap baris;

|Warehouse Staff|

if (Selesai?) then (simpan draf)

|Sistem|
  :Menyimpan draf untuk dilanjutkan;
  stop
endif

:Memeriksa semua baris terisi;

if (Semua baris terisi?) then (ada yang kosong)
  :Menampilkan pesan masih ada baris kosong;
  stop
endif

:Mencatat opname dan menyesuaikan stok;
stop

@enduml
```

### Gambar 3.7 — UC-W-07 Lihat Riwayat Pergerakan & Opname

Versi draw.io: [UC-W-07-lihat-riwayat-pergerakan-dan-opname.drawio](diagrams/activity/UC-W-07-lihat-riwayat-pergerakan-dan-opname.drawio)

```plantuml
@startuml
title UC-W-07 Lihat Riwayat Pergerakan & Opname

|Warehouse Staff|
start
:Membuka Pergerakan Stok atau Opname;

|Sistem|
:Menampilkan riwayat terbaru;

|Warehouse Staff|
:Menyaring produk, lokasi, jenis, dan tanggal;

|Sistem|
:Menampilkan riwayat beserta nomor dokumen sumber;

|Warehouse Staff|
:Menelusuri asal-usul saldo;
stop

@enduml
```

### Gambar 3.8 — UC-W-09 Muat Van H-1 (Van Loading)

Versi draw.io: [UC-W-09-muat-van-h-1-van-loading.drawio](diagrams/activity/UC-W-09-muat-van-h-1-van-loading.drawio)

```plantuml
@startuml
title UC-W-09 Muat Van H-1 (Van Loading)

|Warehouse Staff|
start
:Membuka trip yang direncanakan dan menekan Muat Van;

|Sistem|
:Menampilkan daftar muat kosong;

|Warehouse Staff|
:Menambah baris muatan per kemasan;

|Sales Staff|
:Memeriksa fisik muatan terhadap daftar;

|Warehouse Staff|
:Menekan Simpan;

|Sistem|
:Memeriksa stok gudang;

if (Stok gudang cukup?) then (tidak)
  :Menampilkan pesan stok tidak cukup;
  stop
endif

:Memindahkan stok dari gudang ke van;
:Status trip menjadi berjalan;
stop

@enduml
```

### Gambar 3.9 — UC-W-10 Opname Van Akhir Trip

Versi draw.io: [UC-W-10-opname-van-akhir-trip.drawio](diagrams/activity/UC-W-10-opname-van-akhir-trip.drawio)

```plantuml
@startuml
title UC-W-10 Opname Van Akhir Trip

|Sales Staff|
start
:Kembali ke gudang;

|Warehouse Staff|
:Membuka Opname dan memilih lokasi van serta tripnya;

|Sistem|
:Menampilkan stok van menurut sistem;

|Warehouse Staff|
:Memasukkan hasil hitung fisik;
:Menekan Simpan;

|Sistem|
:Memeriksa trip belum ditutup;

if (Berjalan?) then (sudah ditutup)
  :Menampilkan pesan trip sudah ditutup;
  stop
endif

:Mencatat opname dan selisih van;
stop

@enduml
```

### Gambar 3.10 — UC-W-11 Kembalikan Sisa Stok Van ke Gudang

Versi draw.io: [UC-W-11-kembalikan-sisa-stok-van-ke-gudang.drawio](diagrams/activity/UC-W-11-kembalikan-sisa-stok-van-ke-gudang.drawio)

```plantuml
@startuml
title UC-W-11 Kembalikan Sisa Stok Van ke Gudang

|Warehouse Staff|
repeat
start
:Membaca hasil opname van;

if (Barang layak jual?) then (barang layak jual)
  :Mencatat pindah lokasi van ke gudang;

|Sistem|
  :Memindahkan stok ke gudang;
else (barang rusak)

|Warehouse Staff|
  :Mencatat penyesuaian kurang (hapus buku);

|Sistem|
  :Mengurangi stok rusak di van;
endif

:Memeriksa saldo van;
repeat while (Saldo van nol?) is (masih ada) not (nol)
:Van kosong, trip siap ditutup;
stop

@enduml
```

### Gambar 3.11 — UC-W-12 Kirim Cargo ke Titik Rute

Versi draw.io: [UC-W-12-kirim-cargo-ke-titik-rute.drawio](diagrams/activity/UC-W-12-kirim-cargo-ke-titik-rute.drawio)

```plantuml
@startuml
title UC-W-12 Kirim Cargo ke Titik Rute

|Warehouse Staff|
start
:Membuka Cargo dan menekan Tambah;

|Sistem|

if (Dari permintaan top-up?) then (dari permintaan top-up)
  :Mengisi daftar muat dari permintaan top-up;
else (kiriman langsung)
endif

|Warehouse Staff|
:Mengisi ekspedisi, resi, loket tujuan, dan daftar muat;
:Menekan Simpan;

|Sistem|
:Memeriksa stok gudang;

if (Stok cukup?) then (tidak)
  :Menampilkan pesan stok tidak cukup;
  stop
endif

:Memindahkan stok ke lokasi dalam perjalanan;
:Memperbarui status permintaan top-up terkait;
stop

@enduml
```

### Gambar 3.12 — UC-W-13 Tanggapi Permintaan Top-up

Versi draw.io: [UC-W-13-tanggapi-permintaan-top-up.drawio](diagrams/activity/UC-W-13-tanggapi-permintaan-top-up.drawio)

```plantuml
@startuml
title UC-W-13 Tanggapi Permintaan Top-up

|Sales Staff|
start
:Mengajukan permintaan top-up;

|Sistem|
:Mengirim notifikasi ke gudang;

|Warehouse Staff|
:Membuka Kotak Masuk Top-up;

|Sistem|
:Menampilkan permintaan yang menunggu;

|Warehouse Staff|
:Membaca permintaan;

if (Penuhi?) then (tolak)
  :Mengisi alasan penolakan;

|Sistem|
  :Menandai permintaan ditolak;
  stop
endif

|Warehouse Staff|
:Membuat cargo dari permintaan;

|Sistem|
:Menandai permintaan dipenuhi;
stop

@enduml
```


---


## 4. UC-S — Use Case Sales Staff

### Gambar 4.1 — UC-S-01 Lihat Katalog Produk & Harga Outlet

Versi draw.io: [UC-S-01-lihat-katalog-produk-dan-harga-outlet.drawio](diagrams/activity/UC-S-01-lihat-katalog-produk-dan-harga-outlet.drawio)

```plantuml
@startuml
title UC-S-01 Lihat Katalog Produk & Harga Outlet

|Sales Staff|
start
:Membuka tab Produk;

|Sistem|
:Memeriksa data katalog di perangkat;

if (Tersedia?) then (belum sinkron)
  :Mengarahkan ke tab Sinkron;
  stop
endif

:Menampilkan daftar produk;

|Sales Staff|
:Memilih outlet;

|Sistem|
:Menampilkan harga sesuai golongan harga outlet;
stop

@enduml
```

### Gambar 4.2 — UC-S-02 Tarik Data Sinkronisasi (Pull)

Versi draw.io: [UC-S-02-tarik-data-sinkronisasi-pull.drawio](diagrams/activity/UC-S-02-tarik-data-sinkronisasi-pull.drawio)

```plantuml
@startuml
title UC-S-02 Tarik Data Sinkronisasi (Pull)

|Sales Staff|
start
:Membuka aplikasi atau menekan Sinkron;

|Sistem|
:Memeriksa koneksi;

if (Ada sinyal?) then (tidak)
  :Memakai data terakhir dan tampil waktu sinkron;
  stop
endif

:Mengunduh data kerja trip;
:Menyimpan data ke perangkat;
:Menampilkan waktu sinkron terbaru;
stop

@enduml
```

### Gambar 4.3 — UC-S-03 Bekerja Offline & Kirim Antrian Outbox

Versi draw.io: [UC-S-03-bekerja-offline-dan-kirim-antrian-outbox.drawio](diagrams/activity/UC-S-03-bekerja-offline-dan-kirim-antrian-outbox.drawio)

```plantuml
@startuml
title UC-S-03 Bekerja Offline & Kirim Antrian Outbox

|Sales Staff|
start
:Mencatat transaksi;

|Sistem|
:Menyimpan transaksi ke perangkat dan antrean kirim;
:Menampilkan transaksi sebagai menunggu terkirim;
repeat
:Menunggu sinyal;
:Mengirim antrean secara berurutan;
repeat while (Terkirim?) is (jaringan gagal) not (terkirim)

if (Diterima?) then (ditolak server)
  :Menandai transaksi perlu ditinjau;

|Sales Staff|
  :Mencoba lagi atau membatalkan lalu mencatat ulang;
  stop
endif

|Sistem|
:Menandai transaksi terkirim;
stop

@enduml
```

### Gambar 4.4 — UC-S-04 Lihat Dashboard Sales

Versi draw.io: [UC-S-04-lihat-dashboard-sales.drawio](diagrams/activity/UC-S-04-lihat-dashboard-sales.drawio)

```plantuml
@startuml
title UC-S-04 Lihat Dashboard Sales

|Sales Staff|
start
:Membuka aplikasi (tab Beranda);

|Sistem|
:Mengambil ringkasan trip;

if (Online?) then (online)
  :Menyimpan ringkasan ke perangkat;
else (offline)
  :Memakai data tersimpan berlabel belum tersinkron;
endif

:Memeriksa trip aktif;

if (Ada trip?) then (tidak)
  :Menampilkan keterangan trip belum dimulai;
  stop
endif

:Menampilkan kunjungan, uang, tagihan, dan muatan van;
:Menampilkan pekerjaan yang menunggu;

|Sales Staff|
:Membuka pekerjaan yang perlu dikerjakan;
stop

@enduml
```

### Gambar 4.5 — UC-S-05 Daftarkan Outlet Baru dari Lapangan

Versi draw.io: [UC-S-05-daftarkan-outlet-baru-dari-lapangan.drawio](diagrams/activity/UC-S-05-daftarkan-outlet-baru-dari-lapangan.drawio)

```plantuml
@startuml
title UC-S-05 Daftarkan Outlet Baru dari Lapangan

|Sales Staff|
start
:Menemukan toko yang belum terdaftar;
:Membuka menu Outlet Baru;

|Sistem|
:Menampilkan form outlet baru;

|Sales Staff|
:Mengisi nama, alamat, kota, provinsi, dan golongan harga;

|Sistem|
:Mengambil lokasi GPS;

|Sales Staff|
:Menekan Simpan;

|Sistem|
:Memvalidasi data;

if (Data valid?) then (tidak)
  :Menampilkan pesan validasi;
  stop
endif

:Menyimpan outlet dan mengantre pengiriman;

if (Ada trip berjalan?) then (ada trip berjalan)
  :Menambahkan outlet ke rencana kunjungan;
else (tidak)
  :Menampilkan keterangan outlet belum masuk rencana kunjungan;
endif

:Membuka halaman kunjungan outlet;
stop

@enduml
```

### Gambar 4.6 — UC-S-06 Check-in Outlet

Versi draw.io: [UC-S-06-check-in-outlet.drawio](diagrams/activity/UC-S-06-check-in-outlet.drawio)

```plantuml
@startuml
title UC-S-06 Check-in Outlet

|Sales Staff|
start
:Memilih outlet di Rencana kunjungan;

|Sistem|
:Memeriksa keadaan kunjungan;

if (Belum ada kunjungan?) then (sedang berjalan)
  :Melanjutkan ke langkah terakhir;
  stop
endif

:Menampilkan form check-in dan mengambil GPS;

|Sales Staff|
:Memilih hasil: toko buka / toko tutup;
:Memotret bukti dan mengisi catatan (opsional);
:Menekan Mulai kunjungan;

|Sistem|
:Menyimpan kunjungan;

if (Toko buka?) then (toko tutup)
  :Kunjungan selesai, kembali ke halaman outlet;
  stop
endif

:Membuka langkah berikutnya;
stop

@enduml
```

### Gambar 4.7 — UC-S-07 Unggah Foto Bukti Kunjungan

Versi draw.io: [UC-S-07-unggah-foto-bukti-kunjungan.drawio](diagrams/activity/UC-S-07-unggah-foto-bukti-kunjungan.drawio)

```plantuml
@startuml
title UC-S-07 Unggah Foto Bukti Kunjungan

|Sales Staff|
start
:Memotret bukti di layar check-in;

|Sistem|
:Menyimpan foto di perangkat;

|Sales Staff|
:Menekan Mulai kunjungan;

|Sistem|
:Menyertakan foto bersama data kunjungan;
:Mengunggah foto saat ada sinyal;
:Foto tampil di riwayat kunjungan;
stop

@enduml
```

### Gambar 4.8 — UC-S-08 Batalkan Kunjungan

Versi draw.io: [UC-S-08-batalkan-kunjungan.drawio](diagrams/activity/UC-S-08-batalkan-kunjungan.drawio)

```plantuml
@startuml
title UC-S-08 Batalkan Kunjungan

|Sales Staff|
start
:Menekan Batalkan kunjungan;

|Sistem|
:Memeriksa antrean kirim dan sinyal;

if (Siap?) then (belum bisa)
  :Menampilkan sebab: data belum terkirim / offline;
  stop
endif

:Menampilkan dialog alasan;

|Sales Staff|
:Mengisi alasan dan menegaskan;

|Sistem|
:Memeriksa kunjungan dapat dibatalkan;

if (Dapat?) then (ditolak)
  :Menampilkan sebab penolakan;
  stop
endif

:Membatalkan seluruh transaksi kunjungan dan mengembalikan stok;

|Sales Staff|
:Check-in ulang bila diperlukan;
stop

@enduml
```

### Gambar 4.9 — UC-S-09 Balance Stock + Auto-Invoice

Versi draw.io: [UC-S-09-balance-stock-dan-auto-invoice.drawio](diagrams/activity/UC-S-09-balance-stock-dan-auto-invoice.drawio)

```plantuml
@startuml
title UC-S-09 Balance Stock + Auto-Invoice

|Sistem|
start
:Menampilkan barang titipan dari kunjungan sebelumnya;

|Sales Staff|
repeat
:Menghitung sisa barang per kondisi;

|Sistem|
:Menandai produk sudah dihitung;
repeat while (Semua dihitung?) is (masih ada) not (semua dihitung)
:Menampilkan ringkasan barang laku dan nilai tagihan;

|Sales Staff|
:Menekan Simpan hitungan;

|Sistem|
:Memeriksa jumlah retur;

if (Jumlah retur valid?) then (melebihi kiriman)
  :Menampilkan pesan retur melebihi kiriman;
  stop
endif

:Mencatat retur dan menerbitkan invoice barang laku;

|Sales Staff|
:Lanjut ke langkah berikutnya;
stop

@enduml
```

### Gambar 4.10 — UC-S-10 Stock In Slip

Versi draw.io: [UC-S-10-stock-in-slip.drawio](diagrams/activity/UC-S-10-stock-in-slip.drawio)

```plantuml
@startuml
title UC-S-10 Stock In Slip

|Sistem|
start
:Menampilkan produk di van beserta harga outlet;

|Sales Staff|
:Memilih produk dan jumlah;
:Menekan Periksa sebelum kirim;

|Sistem|
:Menampilkan ringkasan slip;
:Memeriksa stok van;

if (Stok cukup?) then (tidak)
  :Menampilkan pesan stok tidak cukup;
  stop
endif

|Sales Staff|
:Memilih penyerahan: konsinyasi / jual langsung;

|Sistem|
:Mencatat slip dan mengurangi stok van;

if (Jual langsung?) then (jual langsung)
  :Menerbitkan invoice;
else (konsinyasi)
  :Slip menunggu penghitungan pada kunjungan berikutnya;
endif

|Sales Staff|
:Lanjut ke langkah berikutnya;
stop

@enduml
```

### Gambar 4.11 — UC-S-11 Terima Pembayaran Multi-Invoice

Versi draw.io: [UC-S-11-terima-pembayaran-multi-invoice.drawio](diagrams/activity/UC-S-11-terima-pembayaran-multi-invoice.drawio)

```plantuml
@startuml
title UC-S-11 Terima Pembayaran Multi-Invoice

|Sales Staff|
start

if (Menerima pembayaran dari mana?) then (dalam kunjungan)

|Sistem|
  :Membuka langkah Pembayaran dalam rangkaian kunjungan (outlet sudah terpilih);
else (di luar kunjungan)

|Sales Staff|
  :Membuka menu Trip lalu Pembayaran;
  :Memilih outlet yang menunggak;
endif

|Sistem|
:Menampilkan invoice outlet yang belum lunas, terlama di atas;

|Sales Staff|
:Memasukkan jumlah tunai dan/atau transfer;

if (Ada transfer?) then (ada transfer)
  :Mengisi nomor referensi dan memotret bukti transfer;
else (tunai saja)
endif

:Menekan Simpan;

|Sistem|
:Memeriksa kelengkapan pembayaran;

if (Data valid?) then (tidak)
  :Menampilkan pesan validasi;
  stop
endif

:Mengalokasikan pembayaran ke invoice terlama;
:Memperbarui status invoice;
stop

@enduml
```

### Gambar 4.12 — UC-S-12 Tukar Barang (Swap)

Versi draw.io: [UC-S-12-tukar-barang-swap.drawio](diagrams/activity/UC-S-12-tukar-barang-swap.drawio)

```plantuml
@startuml
title UC-S-12 Tukar Barang (Swap)

|Sistem|
start
:Menampilkan slip yang pernah diserahkan ke outlet;

|Sales Staff|
:Memilih slip asal barang;

|Sistem|
:Menampilkan produk dalam slip dan sisa van;

|Sales Staff|
:Memilih produk, jumlah, dan kondisi barang;
:Memotret barang;
:Menekan Catat;

|Sistem|
:Memeriksa foto dan stok pengganti;

if (Data valid?) then (tidak)
  :Menampilkan pesan validasi;
  stop
endif

:Mencatat tukar barang: barang lama masuk van, pengganti keluar;

|Sales Staff|
:Lanjut ke langkah berikutnya;
stop

@enduml
```

### Gambar 4.13 — UC-S-14 Checkout Kunjungan + FOC

Versi draw.io: [UC-S-14-checkout-kunjungan-dan-foc.drawio](diagrams/activity/UC-S-14-checkout-kunjungan-dan-foc.drawio)

```plantuml
@startuml
title UC-S-14 Checkout Kunjungan + FOC

|Sales Staff|
start
:Membuka Checkout;

|Sistem|
:Menampilkan ringkasan kunjungan;

|Sales Staff|

if (Ada barang gratis?) then (ada barang gratis)
  :Mengisi produk, jumlah, alasan, dan foto barang gratis;
else (tidak)
endif

:Menekan Tutup kunjungan;

|Sistem|
:Menampilkan konfirmasi;

|Sales Staff|
:Menegaskan;

|Sistem|
:Memeriksa kelengkapan;

if (Data lengkap?) then (tidak)
  :Menampilkan pesan data belum lengkap;
  stop
endif

:Mencatat barang gratis dan menutup kunjungan;
:Kembali ke rencana kunjungan;
stop

@enduml
```

### Gambar 4.14 — UC-S-15 Walk-in Sale

Versi draw.io: [UC-S-15-walk-in-sale.drawio](diagrams/activity/UC-S-15-walk-in-sale.drawio)

```plantuml
@startuml
title UC-S-15 Walk-in Sale

|Sales Staff|
start
:Pembeli datang ke van;
:Memulai penjualan baru;

|Sistem|
:Mencatat kunjungan walk-in;

|Sales Staff|
:Memilih produk dan jumlah;
:Menekan Jual & terbitkan tagihan;

|Sistem|
:Mengeluarkan barang dari van dan menerbitkan tagihan;

|Sales Staff|
repeat
:Memilih cara bayar: tunai / transfer / gabungan;

if (Ada transfer?) then (ada transfer)
  :Mengisi nomor referensi dan memotret bukti transfer;
else (tunai saja)
endif

:Menekan Simpan pembayaran;

|Sistem|
:Memeriksa pembayaran sama dengan total tagihan;
repeat while (Pembayaran lunas?) is (kurang) not (lunas)
:Mencatat kuitansi;

|Sales Staff|
:Menutup penjualan;

|Sistem|
:Menyelesaikan kunjungan;
:Menawarkan cetak struk;
stop

@enduml
```

### Gambar 4.15 — UC-S-16 Catat Biaya Trip

Versi draw.io: [UC-S-16-catat-biaya-trip.drawio](diagrams/activity/UC-S-16-catat-biaya-trip.drawio)

```plantuml
@startuml
title UC-S-16 Catat Biaya Trip

|Sales Staff|
start
:Membuka Biaya trip;

|Sistem|
:Menampilkan riwayat biaya trip;

|Sales Staff|
:Mengisi kategori, jumlah, dan keterangan;
:Menekan Simpan;

|Sistem|
:Memvalidasi data;

if (Data valid?) then (tidak)
  :Menampilkan pesan validasi;
  stop
endif

:Mencatat biaya (mengurangi setoran);
:Menampilkan biaya sebagai menunggu terkirim;
stop

@enduml
```

### Gambar 4.16 — UC-S-17 Ajukan Permintaan Top-up

Versi draw.io: [UC-S-17-ajukan-permintaan-top-up.drawio](diagrams/activity/UC-S-17-ajukan-permintaan-top-up.drawio)

```plantuml
@startuml
title UC-S-17 Ajukan Permintaan Top-up

|Sales Staff|
start
:Membuka Ajukan top-up;

|Sistem|
:Memeriksa trip sedang berjalan;

if (Berjalan?) then (belum berjalan)
  :Menampilkan keterangan pengajuan belum tersedia;
  stop
endif

|Sales Staff|
:Mengisi tujuan, catatan, produk, dan jumlah;
:Menekan Ajukan;

|Sistem|
:Mencatat permintaan dan memberi tahu gudang;

|Warehouse Staff|
:Menanggapi permintaan;

|Sistem|
:Menampilkan status: dipenuhi / sebagian / ditolak;

|Sales Staff|
:Menunggu cargo atau mengajukan ulang;
stop

@enduml
```

### Gambar 4.17 — UC-S-18 Ambil Cargo di Loket

Versi draw.io: [UC-S-18-ambil-cargo-di-loket.drawio](diagrams/activity/UC-S-18-ambil-cargo-di-loket.drawio)

```plantuml
@startuml
title UC-S-18 Ambil Cargo di Loket

|Sales Staff|
start
:Tiba di loket dan membuka Cargo;

|Sistem|
:Menampilkan daftar muat kiriman;

|Sales Staff|
:Mencocokkan fisik dan mengisi jumlah diterima;

|Sistem|
:Menghitung selisih setiap baris;

|Sales Staff|

if (Van muat?) then (van muat)
else (van penuh)
  :Menitipkan sisanya (Titip Barang);
endif

:Menekan Simpan;

|Sistem|
:Memindahkan barang ke van dan mencatat selisih;
:Status kiriman menjadi diambil;
stop

@enduml
```

### Gambar 4.18 — UC-S-19 Titip Barang

Versi draw.io: [UC-S-19-titip-barang.drawio](diagrams/activity/UC-S-19-titip-barang.drawio)

```plantuml
@startuml
title UC-S-19 Titip Barang

|Sales Staff|
start
:Membuka Titipan;

|Sistem|
:Menampilkan form dan riwayat titipan;

|Sales Staff|
:Mengisi nama tempat, jenis tempat, dan catatan;
:Menambah baris muatan per kemasan;
:Menekan Simpan;

|Sistem|
:Memeriksa isian dan stok;

if (Data valid?) then (tidak)
  :Menampilkan pesan validasi;
  stop
endif

:Memindahkan barang ke lokasi titipan;
:Titipan berstatus terbuka;
stop

@enduml
```

### Gambar 4.19 — UC-S-20 Ambil Barang Titipan

Versi draw.io: [UC-S-20-ambil-barang-titipan.drawio](diagrams/activity/UC-S-20-ambil-barang-titipan.drawio)

```plantuml
@startuml
title UC-S-20 Ambil Barang Titipan

|Sales Staff|
start
:Membuka daftar titipan terbuka;

|Sistem|
:Menampilkan barang titipan dan sisanya;

|Sales Staff|
:Memilih barang dan jumlah yang diambil;
:Menekan Simpan;

|Sistem|
:Memeriksa jumlah tidak melebihi sisa;

if (Jumlah valid?) then (melebihi sisa)
  :Menampilkan pesan jumlah melebihi sisa;
  stop
endif

:Memindahkan barang ke van;

if (Semua habis?) then (masih ada sisa)
  :Titipan tetap terbuka;
  stop
endif

:Titipan selesai diambil;
stop

@enduml
```

### Gambar 4.20 — UC-S-21 Cetak Struk Thermal ⏳

> ⏳ Belum diimplementasi — diagram mengikuti spesifikasinya.

Versi draw.io: [UC-S-21-cetak-struk-thermal.drawio](diagrams/activity/UC-S-21-cetak-struk-thermal.drawio)

```plantuml
@startuml
title UC-S-21 Cetak Struk Thermal

|Sales Staff|
start
:Menekan ikon cetak;

|Sistem|
:Menampilkan daftar printer;

|Sales Staff|
:Memilih printer;

|Sistem|
:Menyusun struk sesuai lebar kertas;
:Mengirim struk ke printer;

if (Berhasil?) then (gagal)
  :Menampilkan pesan, cetak dapat diulang;
  stop
endif

|Sales Staff|
:Menyerahkan struk kepada pelanggan;
stop

@enduml
```

### Gambar 4.21 — UC-S-22 Lihat Piutang & Invoice Outlet

Versi draw.io: [UC-S-22-lihat-piutang-dan-invoice-outlet.drawio](diagrams/activity/UC-S-22-lihat-piutang-dan-invoice-outlet.drawio)

```plantuml
@startuml
title UC-S-22 Lihat Piutang & Invoice Outlet

|Sales Staff|
start
:Membuka outlet dari rencana kunjungan;

|Sistem|
:Menghitung tagihan outlet yang belum lunas;

if (Ada tagihan?) then (tidak)
  :Kartu piutang tidak ditampilkan;
  stop
endif

:Menampilkan jumlah, nilai, dan jatuh tempo terlama;

|Sales Staff|
:Menyiapkan penagihan;
stop

@enduml
```

### Gambar 4.22 — UC-S-23 Lihat Sisa Muatan Van

Versi draw.io: [UC-S-23-lihat-sisa-muatan-van.drawio](diagrams/activity/UC-S-23-lihat-sisa-muatan-van.drawio)

```plantuml
@startuml
title UC-S-23 Lihat Sisa Muatan Van

|Sales Staff|
start
:Membuka Muatan van;

|Sistem|
:Mengambil saldo van (data tersimpan saat offline);
:Menampilkan sisa per produk dan kondisi;

|Sales Staff|
:Menawarkan barang ke outlet;
stop

@enduml
```

### Gambar 4.23 — UC-S-24 Lihat Trip yang Sedang Dijalani

Versi draw.io: [UC-S-24-lihat-trip-yang-sedang-dijalani.drawio](diagrams/activity/UC-S-24-lihat-trip-yang-sedang-dijalani.drawio)

```plantuml
@startuml
title UC-S-24 Lihat Trip yang Sedang Dijalani

|Sales Staff|
start
:Membuka tab Trip;

|Sistem|
:Menampilkan trip dari data tersimpan;

|Sales Staff|
:Menarik layar untuk menyegarkan;

|Sistem|
:Mengambil data trip terkini;

if (Trip berjalan?) then (tidak)
  :Menampilkan keterangan dan menutup menu aksi;
  stop
endif

:Menampilkan rute, tanggal, serta menu biaya, top-up, cargo, dan titipan;
stop

@enduml
```


---

## 5. Rangkaian Kunjungan Outlet

Satu-satunya diagram lintas use case: kunjungan outlet bukan satu use case melainkan
**rangkaian** yang urutannya tetap (USE_CASE_MODEL Gambar 3.5). Setelah satu langkah
selesai, layar berikutnya dibuka sendiri; langkah yang tidak punya pekerjaan dilewati.
Selama kunjungan belum selesai, kunjungan yang keliru dapat dibatalkan (UC-S-08).

### Gambar 5.1 — Rangkaian Kunjungan Outlet

Versi draw.io: [Rangkaian-kunjungan-outlet.drawio](diagrams/activity/Rangkaian-kunjungan-outlet.drawio)

```plantuml
@startuml
title Rangkaian Kunjungan Outlet

|Sales Staff|
start

if (Jenis penjualan?) then (kunjungan outlet)
  :Memilih outlet dan melakukan check-in (UC-S-06);

|Sistem|

  if (Toko buka?) then (toko tutup)
    :Kunjungan selesai sebagai toko tutup;
    stop
  endif

  if (Ada titipan sebelumnya?) then (ada titipan sebelumnya)

|Sales Staff|
    :Menghitung sisa titipan / balance stock (UC-S-09);
  else (tidak)
  endif

|Sistem|

  if (Outlet pernah menerima slip?) then (pernah menerima slip)

|Sales Staff|
    :Tukar barang bila perlu (UC-S-12);
  else (belum pernah)
  endif

  :Menyerahkan barang / stock in slip (UC-S-10);

|Sistem|

  if (Ada tagihan beredar?) then (ada tagihan)

|Sales Staff|
    :Menerima pembayaran (UC-S-11);
  else (tidak)
  endif

else (walk-in di van)
  :Memulai penjualan walk-in (UC-S-15);

|Sistem|
  :Mencatat penjualan langsung dan tagihan;

|Sales Staff|
  :Menerima pembayaran lunas di van (UC-S-15);
endif

:Checkout dan barang gratis opsional (UC-S-14);

|Sistem|
:Menyelesaikan kunjungan dan kembali ke rencana kunjungan;
stop

@enduml
```
