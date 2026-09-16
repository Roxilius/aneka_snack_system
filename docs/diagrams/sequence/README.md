# Sequence Diagram — draw.io

Satu berkas `.drawio` per use case, gaya **BCE** (Boundary–Control–Entity). Dibuka lewat
ekstensi VS Code *Draw.io Integration* atau <https://app.diagrams.net>; tata letak boleh
dirapikan dengan tangan, lalu ekspor ke PNG (*File → Export as → PNG*).

## Cara membaca

| Unsur | Isinya |
|---|---|
| Aktor | Owner, Warehouse Staff, Sales Staff, Pengguna |
| Boundary | Halaman web (`CategoriesPage`, …) atau layar mobile (`CheckInScreen`, …) — nama dari kode `apps/web` / `apps/mobile` |
| Control | Controller & Service backend (`AuthController` → `LoginService`) — nama kelas asli di `aneka-snack-system` |
| Entity | Entity JPA (`User`, `Receipt`, …) atau penyimpanan lokal (`… (SQLite)`, `Outbox (SQLite)`) |
| Panah penuh | Pemanggilan method — nama method sesuai kode; pada Entity yang tertulis adalah method repository-nya |
| Panah putus-putus | Nilai balik |
| `alt` / `opt` / `loop` | Percabangan, langkah opsional, perulangan |
| `:NamaKelas` bergaris bawah | Objek (instance) dari kelas itu; aktor ditulis tanpa titik dua |
| Nomor `1:`, `2:` … | Urutan pesan panggil. Di dalam `alt`, tiap cabang mulai dari nomor yang sama dengan akhiran huruf (`9a`, `10a` … / `9b` …); pesan balik tidak dinomori |
| Bingkai luar `SD …` | Membungkus satu sequence diagram utuh |

**Mutasi mobile lewat `Outbox (SQLite)`**: layar menulis entri antrean lalu langsung selesai;
panggilan ke Controller terjadi belakangan saat sinyal ada (UC-S-03), membawa `X-Idempotency-Key`.
Lifeline bertanda **(rencana)** adalah kelas yang belum ada karena use case-nya belum
diimplementasi (UC-G-05, UC-S-21).

**Bila kode berubah, perbarui diagramnya** — nama method di sini disalin dari kode per 12 Sep 2026.

| Kode | Use Case | Berkas |
|---|---|---|
| UC-G-01 | Login | [UC-G-01-login.drawio](UC-G-01-login.drawio) |
| UC-G-02 | Perpanjang Sesi | [UC-G-02-perpanjang-sesi.drawio](UC-G-02-perpanjang-sesi.drawio) |
| UC-G-03 | Logout | [UC-G-03-logout.drawio](UC-G-03-logout.drawio) |
| UC-G-04 | Ganti Password Sendiri | [UC-G-04-ganti-password-sendiri.drawio](UC-G-04-ganti-password-sendiri.drawio) |
| UC-G-05 | Lihat Notifikasi In-App | [UC-G-05-lihat-notifikasi-in-app.drawio](UC-G-05-lihat-notifikasi-in-app.drawio) |
| UC-O-01 | Lihat Dashboard Owner | [UC-O-01-lihat-dashboard-owner.drawio](UC-O-01-lihat-dashboard-owner.drawio) |
| UC-O-02 | Kelola Kategori Produk | [UC-O-02-kelola-kategori-produk.drawio](UC-O-02-kelola-kategori-produk.drawio) |
| UC-O-03 | Kelola Produk | [UC-O-03-kelola-produk.drawio](UC-O-03-kelola-produk.drawio) |
| UC-O-04 | Aktifkan / Nonaktifkan Produk | [UC-O-04-aktifkan-nonaktifkan-produk.drawio](UC-O-04-aktifkan-nonaktifkan-produk.drawio) |
| UC-O-05 | Kelola Outlet | [UC-O-05-kelola-outlet.drawio](UC-O-05-kelola-outlet.drawio) |
| UC-O-08 | Kelola Golongan Harga | [UC-O-08-kelola-golongan-harga.drawio](UC-O-08-kelola-golongan-harga.drawio) |
| UC-O-09 | Susun Isi Golongan Harga | [UC-O-09-susun-isi-golongan-harga.drawio](UC-O-09-susun-isi-golongan-harga.drawio) |
| UC-O-10 | Kelola Rute | [UC-O-10-kelola-rute.drawio](UC-O-10-kelola-rute.drawio) |
| UC-O-11 | Susun Urutan Outlet dalam Rute | [UC-O-11-susun-urutan-outlet-dalam-rute.drawio](UC-O-11-susun-urutan-outlet-dalam-rute.drawio) |
| UC-O-12 | Kelola Pengguna | [UC-O-12-kelola-pengguna.drawio](UC-O-12-kelola-pengguna.drawio) |
| UC-O-13 | Reset Password Pengguna | [UC-O-13-reset-password-pengguna.drawio](UC-O-13-reset-password-pengguna.drawio) |
| UC-O-14 | Atur Izin Role | [UC-O-14-atur-izin-role.drawio](UC-O-14-atur-izin-role.drawio) |
| UC-O-15 | Lihat Detail & Riwayat Outlet | [UC-O-15-lihat-detail-dan-riwayat-outlet.drawio](UC-O-15-lihat-detail-dan-riwayat-outlet.drawio) |
| UC-O-16 | Buat Trip | [UC-O-16-buat-trip.drawio](UC-O-16-buat-trip.drawio) |
| UC-O-17 | Tutup Trip & Rekonsiliasi Setoran | [UC-O-17-tutup-trip-dan-rekonsiliasi-setoran.drawio](UC-O-17-tutup-trip-dan-rekonsiliasi-setoran.drawio) |
| UC-O-18 | Monitor Trip Aktif | [UC-O-18-monitor-trip-aktif.drawio](UC-O-18-monitor-trip-aktif.drawio) |
| UC-O-20 | Pantau Piutang & Umur Utang | [UC-O-20-pantau-piutang-dan-umur-utang.drawio](UC-O-20-pantau-piutang-dan-umur-utang.drawio) |
| UC-O-21 | Lihat Forecast & Saran Reorder | [UC-O-21-lihat-forecast-dan-saran-reorder.drawio](UC-O-21-lihat-forecast-dan-saran-reorder.drawio) |
| UC-O-22 | Lihat Laporan FOC | [UC-O-22-lihat-laporan-foc.drawio](UC-O-22-lihat-laporan-foc.drawio) |
| UC-O-23 | Lihat Performance per Sales | [UC-O-23-lihat-performance-per-sales.drawio](UC-O-23-lihat-performance-per-sales.drawio) |
| UC-O-24 | Lihat Audit Log | [UC-O-24-lihat-audit-log.drawio](UC-O-24-lihat-audit-log.drawio) |
| UC-O-25 | Kelola Pengaturan Sistem | [UC-O-25-kelola-pengaturan-sistem.drawio](UC-O-25-kelola-pengaturan-sistem.drawio) |
| UC-O-26 | Export Laporan | [UC-O-26-export-laporan.drawio](UC-O-26-export-laporan.drawio) |
| UC-O-28 | Batalkan Pembayaran (Void Receipt) | [UC-O-28-batalkan-pembayaran-void-receipt.drawio](UC-O-28-batalkan-pembayaran-void-receipt.drawio) |
| UC-O-29 | Catat Pembayaran Masuk Rekening Owner | [UC-O-29-catat-pembayaran-masuk-rekening-owner.drawio](UC-O-29-catat-pembayaran-masuk-rekening-owner.drawio) |
| UC-W-01 | Lihat Dashboard Gudang | [UC-W-01-lihat-dashboard-gudang.drawio](UC-W-01-lihat-dashboard-gudang.drawio) |
| UC-W-02 | Catat Batch Produksi | [UC-W-02-catat-batch-produksi.drawio](UC-W-02-catat-batch-produksi.drawio) |
| UC-W-03 | Catat Pergerakan Stok Manual | [UC-W-03-catat-pergerakan-stok-manual.drawio](UC-W-03-catat-pergerakan-stok-manual.drawio) |
| UC-W-04 | Lihat Saldo Stok per Lokasi & Kondisi | [UC-W-04-lihat-saldo-stok-per-lokasi-dan-kondisi.drawio](UC-W-04-lihat-saldo-stok-per-lokasi-dan-kondisi.drawio) |
| UC-W-05 | Pantau Produk Stok Menipis | [UC-W-05-pantau-produk-stok-menipis.drawio](UC-W-05-pantau-produk-stok-menipis.drawio) |
| UC-W-06 | Stock Opname Gudang | [UC-W-06-stock-opname-gudang.drawio](UC-W-06-stock-opname-gudang.drawio) |
| UC-W-07 | Lihat Riwayat Pergerakan & Opname | [UC-W-07-lihat-riwayat-pergerakan-dan-opname.drawio](UC-W-07-lihat-riwayat-pergerakan-dan-opname.drawio) |
| UC-W-09 | Muat Van H-1 (Van Loading) | [UC-W-09-muat-van-h-1-van-loading.drawio](UC-W-09-muat-van-h-1-van-loading.drawio) |
| UC-W-10 | Opname Van Akhir Trip | [UC-W-10-opname-van-akhir-trip.drawio](UC-W-10-opname-van-akhir-trip.drawio) |
| UC-W-11 | Kembalikan Sisa Stok Van ke Gudang | [UC-W-11-kembalikan-sisa-stok-van-ke-gudang.drawio](UC-W-11-kembalikan-sisa-stok-van-ke-gudang.drawio) |
| UC-W-12 | Kirim Cargo ke Titik Rute | [UC-W-12-kirim-cargo-ke-titik-rute.drawio](UC-W-12-kirim-cargo-ke-titik-rute.drawio) |
| UC-W-13 | Tanggapi Permintaan Top-up | [UC-W-13-tanggapi-permintaan-top-up.drawio](UC-W-13-tanggapi-permintaan-top-up.drawio) |
| UC-S-01 | Lihat Katalog Produk & Harga Outlet | [UC-S-01-lihat-katalog-produk-dan-harga-outlet.drawio](UC-S-01-lihat-katalog-produk-dan-harga-outlet.drawio) |
| UC-S-02 | Tarik Data Sinkronisasi (Pull) | [UC-S-02-tarik-data-sinkronisasi-pull.drawio](UC-S-02-tarik-data-sinkronisasi-pull.drawio) |
| UC-S-03 | Bekerja Offline & Kirim Antrian Outbox | [UC-S-03-bekerja-offline-dan-kirim-antrian-outbox.drawio](UC-S-03-bekerja-offline-dan-kirim-antrian-outbox.drawio) |
| UC-S-04 | Lihat Dashboard Sales | [UC-S-04-lihat-dashboard-sales.drawio](UC-S-04-lihat-dashboard-sales.drawio) |
| UC-S-05 | Daftarkan Outlet Baru dari Lapangan | [UC-S-05-daftarkan-outlet-baru-dari-lapangan.drawio](UC-S-05-daftarkan-outlet-baru-dari-lapangan.drawio) |
| UC-S-06 | Check-in Outlet | [UC-S-06-check-in-outlet.drawio](UC-S-06-check-in-outlet.drawio) |
| UC-S-07 | Unggah Foto Bukti Kunjungan | [UC-S-07-unggah-foto-bukti-kunjungan.drawio](UC-S-07-unggah-foto-bukti-kunjungan.drawio) |
| UC-S-08 | Batalkan Kunjungan | [UC-S-08-batalkan-kunjungan.drawio](UC-S-08-batalkan-kunjungan.drawio) |
| UC-S-09 | Balance Stock + Auto-Invoice | [UC-S-09-balance-stock-dan-auto-invoice.drawio](UC-S-09-balance-stock-dan-auto-invoice.drawio) |
| UC-S-10 | Stock In Slip | [UC-S-10-stock-in-slip.drawio](UC-S-10-stock-in-slip.drawio) |
| UC-S-11 | Terima Pembayaran Multi-Invoice | [UC-S-11-terima-pembayaran-multi-invoice.drawio](UC-S-11-terima-pembayaran-multi-invoice.drawio) |
| UC-S-12 | Tukar Barang (Swap) | [UC-S-12-tukar-barang-swap.drawio](UC-S-12-tukar-barang-swap.drawio) |
| UC-S-14 | Checkout Kunjungan + FOC | [UC-S-14-checkout-kunjungan-dan-foc.drawio](UC-S-14-checkout-kunjungan-dan-foc.drawio) |
| UC-S-15 | Walk-in Sale | [UC-S-15-walk-in-sale.drawio](UC-S-15-walk-in-sale.drawio) |
| UC-S-16 | Catat Biaya Trip | [UC-S-16-catat-biaya-trip.drawio](UC-S-16-catat-biaya-trip.drawio) |
| UC-S-17 | Ajukan Permintaan Top-up | [UC-S-17-ajukan-permintaan-top-up.drawio](UC-S-17-ajukan-permintaan-top-up.drawio) |
| UC-S-18 | Ambil Cargo di Loket | [UC-S-18-ambil-cargo-di-loket.drawio](UC-S-18-ambil-cargo-di-loket.drawio) |
| UC-S-19 | Titip Barang | [UC-S-19-titip-barang.drawio](UC-S-19-titip-barang.drawio) |
| UC-S-20 | Ambil Barang Titipan | [UC-S-20-ambil-barang-titipan.drawio](UC-S-20-ambil-barang-titipan.drawio) |
| UC-S-21 | Cetak Struk Thermal | [UC-S-21-cetak-struk-thermal.drawio](UC-S-21-cetak-struk-thermal.drawio) |
| UC-S-22 | Lihat Piutang & Invoice Outlet | [UC-S-22-lihat-piutang-dan-invoice-outlet.drawio](UC-S-22-lihat-piutang-dan-invoice-outlet.drawio) |
| UC-S-23 | Lihat Sisa Muatan Van | [UC-S-23-lihat-sisa-muatan-van.drawio](UC-S-23-lihat-sisa-muatan-van.drawio) |
| UC-S-24 | Lihat Trip yang Sedang Dijalani | [UC-S-24-lihat-trip-yang-sedang-dijalani.drawio](UC-S-24-lihat-trip-yang-sedang-dijalani.drawio) |
