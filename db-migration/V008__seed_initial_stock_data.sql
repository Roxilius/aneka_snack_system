-- =====================================================================
-- V008__seed_initial_stock_data.sql
-- Sistem Inventory & Penjualan Aneka Snack Minang
--
-- Seed schema `stock`.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 9.3 Stock locations
-- ---------------------------------------------------------------------
-- CARGO_IN_TRANSIT ada TEPAT SATU dan disediakan sejak seed: barang yang sudah keluar
-- gudang tetapi belum sampai van harus punya tempat di ledger, kalau tidak ia lenyap
-- dari pembukuan selama berhari-hari di perjalanan. Tanpa baris ini POST /cargo/shipments
-- menolak setiap kiriman (§6.2) — lokasinya tidak bisa dibuat on-demand seperti lokasi
-- titip, sebab ia bukan tempat nyata melainkan satu keranjang "sedang di jalan".
--
-- Lokasi CARGO_TITIP sengaja TIDAK di-seed: tempat titip bersifat arbitrer dan lahir
-- bersama dokumennya lewat StockClient.findOrCreateTitipLocation (§6.4).
--
-- SATU VAN PER SALES (13 Agu 2026). Sebelumnya hanya ada satu van untuk seluruh
-- instalasi, dan itu bukan sekadar kurang data: saldo van disimpan PER LOKASI, jadi dua
-- sales yang berbagi satu baris van akan mencampur stok mereka menjadi satu angka yang
-- tidak bisa dipisahkan lagi — muat van sales A menambah "isi van" sales B, dan guard
-- "van harus kosong" saat tutup trip membaca barang milik orang lain.
--
-- `owner_user_id` diisi lewat subquery ke `auth.users`. Itu BUKAN foreign key (FK lintas
-- modul dilepas, conventions.md §5) melainkan pencarian sekali-jalan saat seed; V008
-- berjalan setelah V003, jadi barisnya sudah ada. Kolom ini yang membuat "van milik
-- siapa" bisa dijawab tanpa menebak dari namanya.
INSERT INTO stock.stock_locations (type, name, owner_user_id) VALUES
  ('WAREHOUSE', 'Gudang Utama Padang Panjang', NULL),
  ('VAN', 'Van Sales Fajri', (SELECT id FROM auth.users WHERE email = 'sales@anekasnack.com')),
  ('VAN', 'Van Sales Najmi', (SELECT id FROM auth.users WHERE email = 'sales2@anekasnack.com')),
  ('CARGO_IN_TRANSIT', 'Cargo Dalam Perjalanan', NULL);
