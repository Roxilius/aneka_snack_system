-- =====================================================================
-- V006__seed_initial_master_data.sql
-- Sistem Inventory & Penjualan Aneka Snack Minang
--
-- Seed schema `master`.
-- BUTUH: seed auth (outlet menyimpan `created_by_user_id` milik owner).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 9.4 Categories & Products
-- ---------------------------------------------------------------------
INSERT INTO master.categories (name, sku_prefix) VALUES
  ('Keripik', 'KRP'), ('Karak Kaliang', 'KKL'), ('Rendang Kering', 'RDK');

INSERT INTO master.products (sku, name, category_id, base_price, low_stock_threshold) VALUES
  ('KSB-100G', 'Keripik Sanjai Balado 100g', (SELECT id FROM master.categories WHERE name='Keripik'), 12000, 50),
  ('KKL-100G', 'Karak Kaliang 100g', (SELECT id FROM master.categories WHERE name='Karak Kaliang'), 10000, 30),
  ('RDK-100G', 'Rendang Kering 100g', (SELECT id FROM master.categories WHERE name='Rendang Kering'), 25000, 20);

-- ---------------------------------------------------------------------
-- 9.5 Provinsi, Routes & Outlets (5 outlet dummy sepanjang Rute Aceh)
-- ---------------------------------------------------------------------
-- Seluruh 38 provinsi di-seed, bukan hanya tiga wilayah operasi (Sumbar,
-- Sumut, Aceh): owner harus bisa mendaftarkan outlet di provinsi baru tanpa
-- menunggu migrasi berikutnya. Kode = kode wilayah BPS.
INSERT INTO master.provinces (code, name) VALUES
  ('11', 'Aceh'),
  ('12', 'Sumatera Utara'),
  ('13', 'Sumatera Barat'),
  ('14', 'Riau'),
  ('15', 'Jambi'),
  ('16', 'Sumatera Selatan'),
  ('17', 'Bengkulu'),
  ('18', 'Lampung'),
  ('19', 'Kepulauan Bangka Belitung'),
  ('21', 'Kepulauan Riau'),
  ('31', 'DKI Jakarta'),
  ('32', 'Jawa Barat'),
  ('33', 'Jawa Tengah'),
  ('34', 'DI Yogyakarta'),
  ('35', 'Jawa Timur'),
  ('36', 'Banten'),
  ('51', 'Bali'),
  ('52', 'Nusa Tenggara Barat'),
  ('53', 'Nusa Tenggara Timur'),
  ('61', 'Kalimantan Barat'),
  ('62', 'Kalimantan Tengah'),
  ('63', 'Kalimantan Selatan'),
  ('64', 'Kalimantan Timur'),
  ('65', 'Kalimantan Utara'),
  ('71', 'Sulawesi Utara'),
  ('72', 'Sulawesi Tengah'),
  ('73', 'Sulawesi Selatan'),
  ('74', 'Sulawesi Tenggara'),
  ('75', 'Gorontalo'),
  ('76', 'Sulawesi Barat'),
  ('81', 'Maluku'),
  ('82', 'Maluku Utara'),
  ('91', 'Papua Barat'),
  ('92', 'Papua Barat Daya'),
  ('94', 'Papua'),
  ('95', 'Papua Selatan'),
  ('96', 'Papua Tengah'),
  ('97', 'Papua Pegunungan');

-- Rute kedua SENGAJA tanpa outlet dan tanpa trip (V010 hanya membuat trip di
-- Rute Aceh). Dua jalur baru bisa dilihat karenanya tanpa menyiapkan data lebih
-- dulu: penyusun urutan dalam keadaan kosong, dan hapus rute yang BERHASIL —
-- Rute Aceh selalu ditolak selama tripnya masih berjalan (RouteServiceImpl.delete).
INSERT INTO master.routes (name, description) VALUES
  ('Rute Aceh', 'Sumbar - Sumut - Aceh, ~14 hari'),
  ('Rute Sumbar', 'Padang - Bukittinggi - Payakumbuh, ~5 hari');

-- Price codes di-seed SEBELUM outlets: outlet menunjuk price code, bukan sebaliknya.
--
-- 'Walk-In' (26 Agu 2026) BUKAN golongan pelanggan seperti dua di atasnya: ia dikenali
-- SERVER dari kodenya untuk menghargai penjualan langsung di depan van, yang tak punya
-- outlet sama sekali sehingga tak punya price code untuk ditanyakan. Sengaja tanpa kolom
-- penanda — konsekuensinya diterima sadar: ia ikut muncul sebagai pilihan biasa di layar
-- price code dan di dropdown outlet, dan bila owner menghapus/menonaktifkannya penjualan
-- van jatuh ke products.base_price (dicatat log WARN, bukan menggagalkan penjualan).
INSERT INTO master.price_codes (code, name, description) VALUES
  ('A', 'Harga Grosir', 'Toko yang mengambil dalam jumlah besar — di bawah harga dasar'),
  ('B', 'Harga Eceran', 'Kios & warung yang menjual satuan — di atas harga dasar'),
  ('Walk-In', 'Harga Walk-in', 'Penjualan langsung ke pembeli perorangan di depan van');

INSERT INTO master.outlets (name, address, city, province_id, price_code_id, status, created_by_user_id)
SELECT v.name, v.address, v.city, p.id, pc.id, 'ACTIVE', u.id
FROM (VALUES
  ('Toko Sumber Rejeki',   'Jl. Cut Nyak Dien No. 12',  'Banda Aceh',    'Aceh',           'A'),
  ('Toko Berkah Jaya',     'Jl. Merdeka No. 45',        'Lhokseumawe',   'Aceh',           'B'),
  ('Kedai Uni Ros',        'Jl. Sisingamangaraja No. 8','Medan',         'Sumatera Utara', 'B'),
  ('Toko Harapan Baru',    'Jl. Imam Bonjol No. 21',    'Pematangsiantar','Sumatera Utara','A'),
  -- Satu outlet SENGAJA tanpa price code: jalur "seluruh produk memakai harga dasar"
  -- harus bisa dilihat di layar & diuji tanpa menyunting seed lebih dulu.
  ('Kedai Minang Saiyo',   'Jl. Sudirman No. 3',        'Bukittinggi',   'Sumatera Barat', NULL)
) AS v(name, address, city, province, price_code)
JOIN master.provinces p ON p.name = v.province
LEFT JOIN master.price_codes pc ON pc.code = v.price_code
CROSS JOIN auth.users u
WHERE u.email = 'owner@anekasnack.com';

-- Susunan kunjungan Rute Aceh (urutan geografis dari titik terjauh):
INSERT INTO master.route_outlets (route_id, outlet_id, sequence_order)
SELECT r.id, o.id, v.seq
FROM (VALUES
  ('Toko Sumber Rejeki', 1),
  ('Toko Berkah Jaya',   2),
  ('Kedai Uni Ros',      3),
  ('Toko Harapan Baru',  4),
  ('Kedai Minang Saiyo', 5)
) AS v(outlet_name, seq)
JOIN master.outlets o ON o.name = v.outlet_name
CROSS JOIN master.routes r
WHERE r.name = 'Rute Aceh';

-- ---------------------------------------------------------------------
-- 9.6 Isi price code (4 baris) — SENGAJA tidak lengkap
--
-- Tiap code hanya memuat SEBAGIAN produk supaya jalur fallback ke
-- products.base_price benar-benar terlihat begitu database di-seed:
--   A (grosir, di bawah dasar) : KSB-100G, KKL-100G   → RDK-100G pakai dasar
--   B (eceran, di atas dasar)  : KKL-100G, RDK-100G   → KSB-100G pakai dasar
--   Walk-In (paling mahal)     : KSB-100G, KKL-100G   → RDK-100G pakai dasar
--
-- Walk-In pun sengaja tidak lengkap dengan alasan yang sama: jalur fallback §4.6 aturan 2
-- berlaku untuk penjualan di van juga, dan yang tak pernah terlihat tak pernah teruji.
-- ---------------------------------------------------------------------
INSERT INTO master.price_code_items (price_code_id, product_id, price)
SELECT pc.id, p.id, v.price
FROM (VALUES
  ('A', 'KSB-100G', 11000::BIGINT),
  ('A', 'KKL-100G',  9000::BIGINT),
  ('B', 'KKL-100G', 11500::BIGINT),
  ('B', 'RDK-100G', 27500::BIGINT),
  ('Walk-In', 'KSB-100G', 13000::BIGINT),
  ('Walk-In', 'KKL-100G', 12500::BIGINT)
) AS v(code, sku, price)
JOIN master.price_codes pc ON pc.code = v.code
JOIN master.products p ON p.sku = v.sku;
