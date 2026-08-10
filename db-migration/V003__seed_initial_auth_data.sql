-- =====================================================================
-- V003__seed_initial_auth_data.sql
-- Sistem Inventory & Penjualan Aneka Snack Minang
--
-- Seed schema `auth`.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 9.1 Roles & Permissions
-- ---------------------------------------------------------------------
INSERT INTO auth.roles (id, name, description) VALUES
  (gen_random_uuid(), 'OWNER', 'Pemilik UMKM, full access'),
  (gen_random_uuid(), 'WAREHOUSE_STAFF', 'Staf gudang'),
  (gen_random_uuid(), 'SALES_STAFF', 'Staf penjualan lapangan');

INSERT INTO auth.permissions (resource, action, description) VALUES
  ('outlet', 'create', 'Membuat outlet'),
  ('outlet', 'read', 'Melihat outlet'),
  ('outlet', 'update', 'Mengubah outlet'),
  ('outlet', 'approve', 'Approve outlet baru'),
  ('outlet', 'delete', 'Menghapus outlet'),
  ('route', 'create', 'Membuat route'),
  ('route', 'read', 'Melihat route'),
  ('route', 'update', 'Mengubah route'),
  ('route', 'delete', 'Menghapus route'),
  ('product', 'create', 'Membuat produk'),
  ('product', 'read', 'Melihat produk'),
  ('product', 'update', 'Mengubah produk'),
  ('product', 'delete', 'Menghapus produk'),
  -- Keluarga TERSENDIRI, bukan menumpang product:* — WAREHOUSE_STAFF memegang
  -- product:create/read/update (aturan di bawah), sehingga price code yang ikut
  -- keluarga produk berarti gudang bisa menaikkan harga jual. Penetapan harga
  -- adalah wewenang Owner (PRD §10.5 FR-PRICE-01).
  ('price_code', 'create', 'Membuat price code'),
  ('price_code', 'read', 'Melihat price code & isinya'),
  ('price_code', 'update', 'Mengubah price code & harganya'),
  ('price_code', 'delete', 'Menghapus price code'),
  ('stock', 'movement', 'Catat stock movement'),
  ('stock', 'opname', 'Stock opname'),
  ('stock', 'view', 'Lihat stok, mutasi & balance'),
  ('trip', 'create', 'Membuat trip'),
  ('trip', 'close', 'Tutup trip'),
  ('activity', 'create', 'Memulai activity'),
  ('activity', 'cancel', 'Cancel activity'),
  -- Sisi BACA modul penjualan (§7, §8, §13). Keluarga TERSENDIRI, bukan menumpang
  -- dashboard:view_owner: sales lapangan perlu membaca invoice & kunjungannya sendiri
  -- di mobile, sedangkan dashboard:view_owner definitif owner-only.
  ('activity', 'read', 'Melihat kunjungan outlet'),
  ('invoice', 'read', 'Melihat invoice, penjualan & piutang outlet'),
  ('quotation', 'create', 'Membuat quotation'),
  ('balance_stock', 'create', 'Catat balance stock & generate invoice'),
  ('receipt', 'create', 'Catat pembayaran'),
  ('refund', 'create', 'Request refund'),
  ('refund', 'approve', 'Approve / reject refund'),
  ('walk_in_sale', 'create', 'Walk-in sale'),
  ('expense', 'create', 'Catat expense trip'),
  ('dashboard', 'view_owner', 'Lihat owner dashboard'),
  ('dashboard', 'view_warehouse', 'Lihat warehouse dashboard'),
  ('dashboard', 'view_sales', 'Lihat sales dashboard'),
  ('forecast', 'view', 'Lihat forecasting'),
  ('user', 'manage', 'Manage user');

-- Map permissions ke role (owner = semua):
INSERT INTO auth.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM auth.roles r CROSS JOIN auth.permissions p WHERE r.name = 'OWNER';

-- WAREHOUSE_STAFF: stock/product/outlet + dashboard gudang.
-- Koreksi PRD FR-MD-04: outlet:approve & product:delete TIDAK diberikan
-- ke warehouse (approve outlet & hapus produk = wewenang Owner).
INSERT INTO auth.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM auth.roles r CROSS JOIN auth.permissions p
WHERE r.name = 'WAREHOUSE_STAFF'
  AND (p.resource IN ('stock', 'product', 'outlet') OR p.action IN ('view_warehouse', 'read'))
  AND p.action NOT IN ('approve', 'delete')
  -- DIKECUALIKAN eksplisit: klausa `p.action IN (…,'read')` di atas akan menyapu
  -- ketiganya ikut masuk. Penetapan harga jual & angka penjualan/piutang adalah
  -- wewenang Owner; gudang tak punya satu pun layar yang membutuhkannya.
  AND p.resource NOT IN ('price_code', 'invoice', 'activity');

-- SALES_STAFF: alur penjualan lapangan + dashboard sales.
-- Koreksi PRD FR-REFUND-02: refund:approve TIDAK diberikan ke sales
-- (approve/reject refund = wewenang Owner); sales hanya refund:create.
-- Koreksi API_CONTRACT §4.5 / FR-MD-04: sales BOLEH outlet:create —
-- outlet buatannya lahir PENDING_APPROVAL menunggu approve Owner.
INSERT INTO auth.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM auth.roles r CROSS JOIN auth.permissions p
WHERE r.name = 'SALES_STAFF'
  AND (p.resource IN ('activity', 'quotation', 'balance_stock', 'receipt', 'refund', 'walk_in_sale', 'expense')
       OR p.action IN ('view_sales', 'read')
       OR (p.resource = 'outlet' AND p.action = 'create'))
  AND p.action <> 'approve'
  -- price_code tersapu `p.action IN (…,'read')` kalau tidak dikecualikan. Sales tidak
  -- pernah membaca price code — /sync/pull mengirim harga yang SUDAH diratakan server
  -- per (outlet, produk), bukan daftar harga beserta aturannya.
  -- `invoice:read` & `activity:read` SENGAJA dibiarkan masuk lewat klausa itu: sales
  -- memang perlu membaca invoice dan riwayat kunjungannya sendiri.
  AND p.resource <> 'price_code';

-- ---------------------------------------------------------------------
-- 9.2 Users (1 per role)
-- Password seed = 'password123', di-hash bcrypt oleh pgcrypto saat
-- migration jalan (gen_salt('bf', 10) menghasilkan hash $2a$10$...,
-- kompatibel dengan Spring Security BCryptPasswordEncoder).
-- GANTI SEGERA di production: login sebagai user ybs lalu ubah password,
-- atau generate hash baru via `new BCryptPasswordEncoder().encode("...")`
-- dan UPDATE auth.users SET password_hash = '<hash-baru>' WHERE email = '...';
-- ---------------------------------------------------------------------
INSERT INTO auth.users (email, password_hash, full_name, role_id)
VALUES
  ('owner@anekasnack.com',     crypt('password123', gen_salt('bf', 10)), 'Bapak Hasan', (SELECT id FROM auth.roles WHERE name='OWNER')),
  ('warehouse@anekasnack.com', crypt('password123', gen_salt('bf', 10)), 'Mas Andi',    (SELECT id FROM auth.roles WHERE name='WAREHOUSE_STAFF')),
  ('sales@anekasnack.com',     crypt('password123', gen_salt('bf', 10)), 'Uda Budi',    (SELECT id FROM auth.roles WHERE name='SALES_STAFF'));

-- ---------------------------------------------------------------------

-- ---------------------------------------------------------------------
-- 9.9 Permissions tambahan untuk Owner Tools
-- ---------------------------------------------------------------------
INSERT INTO auth.permissions (resource, action, description) VALUES
  ('audit_log',   'view',    'Akses audit log viewer'),
  ('settings',    'read',    'Read system settings'),
  ('settings',    'manage',  'Update system settings'),
  ('performance', 'view',    'Lihat performance per sales'),
  ('notification','read',    'Akses notifikasi in-app'),
  ('notification','manage',  'Mark read & manage notifikasi sendiri'),
  ('report',      'export',  'Export laporan PDF/Excel'),
  ('import',      'manage',  'Bulk import master data');

-- Map ke role OWNER (semua permission Owner Tools)
INSERT INTO auth.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM auth.roles r CROSS JOIN auth.permissions p
WHERE r.name = 'OWNER'
  AND p.resource IN ('audit_log','settings','performance','notification','report','import');

-- Map ke role WAREHOUSE_STAFF (subset notification untuk low-stock)
INSERT INTO auth.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM auth.roles r CROSS JOIN auth.permissions p
WHERE r.name = 'WAREHOUSE_STAFF'
  AND p.resource = 'notification' AND p.action = 'read';

-- Map ke role SALES_STAFF (subset notification untuk own sync error)
INSERT INTO auth.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM auth.roles r CROSS JOIN auth.permissions p
WHERE r.name = 'SALES_STAFF'
  AND p.resource = 'notification' AND p.action = 'read';
