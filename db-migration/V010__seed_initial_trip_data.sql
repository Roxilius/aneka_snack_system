-- =====================================================================
-- V010__seed_initial_trip_data.sql
-- Sistem Inventory & Penjualan Aneka Snack Minang
--
-- Seed schema `trip`.
-- BUTUH: seed auth (sales & owner), master (rute), stock (lokasi van).
-- =====================================================================

-- 9.10 Data transaksional contoh (trip, kunjungan, quotation, invoice)
--
-- Sebelum ini seed sama sekali tidak punya baris transaksional, sehingga
-- halaman detail outlet kosong di mode backend nyata dan mustahil
-- diverifikasi. Sebarannya SENGAJA dirancang agar setiap keadaan kartu
-- bisa dilihat tanpa menyunting seed lebih dulu:
--
--   Toko Sumber Rejeki  : PAID + PARTIAL lewat jatuh tempo + 2 UNPAID  -> status OVERDUE
--   Toko Berkah Jaya    : 1 UNPAID belum jatuh tempo                   -> status PENDING
--   Kedai Uni Ros       : 1 PAID + kunjungan DIBATALKAN                -> status PAID
--   Toko Harapan Baru   : tanpa invoice, hanya saldo kredit            -> uji FULL OUTER JOIN view
--   Kedai Minang Saiyo  : tanpa transaksi apa pun                      -> uji keadaan kosong
--
-- Semua tanggal RELATIF terhadap CURRENT_DATE supaya status OVERDUE
-- (tagihan tertua > 30 hari, V004) tetap benar kapan pun database dibuat.
--
-- Harga unit mengikuti price code outletnya (9.6): A -> KSB 11.000 /
-- KKL 9.000; B -> KKL 11.500 / RDK 27.500; sisanya harga dasar produk.
-- ---------------------------------------------------------------------

-- Trip berjalan: Rute Aceh, dibawa sales Fajri, memakai VANNYA SENDIRI.
--
-- Vannya dipilih lewat `owner_user_id`, bukan lewat nama ('Van Sales A' dulu ditulis
-- literal di sini). Nama van boleh berubah kapan saja, dan ketika itu terjadi klausa
-- `l.name = '…'` tidak melempar error — ia hanya berhenti cocok, `INSERT … SELECT`
-- menghasilkan NOL baris, dan seluruh seed trip lenyap tanpa satu pun pesan. Sejak tiap
-- sales punya vannya sendiri (V008), kepemilikan adalah kunci yang benar.
-- `created_tz` ditulis eksplisit, bukan mengandalkan DEFAULT kolomnya, supaya baris
-- seed tetap terbaca sebagai gambaran utuh. 'Asia/Jakarta' bukan tebakan: Rute Aceh
-- (dan seluruh rute yang ada) berada di WIB.
INSERT INTO trip.trips (route_id, sales_user_id, van_location_id, planned_start_date,
                        planned_end_date, actual_start_at, status, created_by_user_id,
                        created_tz)
SELECT r.id, s.id, l.id, CURRENT_DATE - 20, CURRENT_DATE + 5,
       NOW() - INTERVAL '20 days', 'IN_PROGRESS', o.id, 'Asia/Jakarta'
FROM master.routes r
CROSS JOIN auth.users s
CROSS JOIN stock.stock_locations l
CROSS JOIN auth.users o
WHERE r.name = 'Rute Aceh'
  AND s.email = 'sales@anekasnack.com'
  AND l.type = 'VAN'
  AND l.owner_user_id = s.id
  AND o.email = 'owner@anekasnack.com';
