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
  -- Membatalkan penerimaan uang yang salah dicatat (12 Agu 2026). Keluarga yang sama
  -- dengan receipt:create tapi TIDAK ikut tersapu ke SALES_STAFF di aturan bawah:
  -- klausanya menyaring `p.action <> 'approve'`, bukan resource, jadi izin ini
  -- dikecualikan eksplisit di sana. Pemisahannya meniru refund:create vs refund:approve —
  -- yang mencatat dan yang membatalkan bukan orang yang sama.
  ('receipt', 'void',   'Batalkan pembayaran yang salah dicatat'),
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
  -- DIKECUALIKAN: `receipt:void` tersapu klausa `p.resource IN (…, 'receipt')` di atas
  -- karena penyaringnya `action <> 'approve'`, bukan nama resource. Membatalkan
  -- penerimaan uang adalah wewenang Owner: void TIDAK menggerakkan stok, sehingga
  -- penyalahgunaannya tak tertangkap opname van, dan rekonsiliasi setoran pun buta —
  -- setoran-seharusnya ikut turun sebesar receipt yang di-void.
  AND NOT (p.resource = 'receipt' AND p.action = 'void')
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

-- ---------------------------------------------------------------------
-- 9.10 Permissions logistik lapangan — top-up, cargo, titip barang
--
-- API_CONTRACT §6.2–§6.4 menuntut izin yang TIDAK dimiliki pelakunya:
-- top-up ditulis butuh `trip:create` (milik Owner saja), titip butuh
-- `stock:movement` (milik gudang saja), dan cargo pickup tidak menyebut izin
-- sama sekali. Akibatnya seluruh alur resupply di tengah rute akan 403 begitu
-- controller-nya jadi. Diperbaiki dengan keluarga izin SENDIRI per domain,
-- BUKAN dengan memberi sales `stock:movement` — izin itu juga membuka
-- POST /stock/movements manual, yaitu kemampuan mengarang mutasi stok
-- sesukanya, yang justru dijaga oleh pemisahan gudang vs lapangan.
--
-- Polanya meniru `refund:create` (peminta) vs `refund:approve` (pemutus) yang
-- sudah ada di atas: yang mengajukan dan yang memenuhi dipisah.
--
-- SENGAJA blok terpisah, bukan disisipkan ke INSERT pertama: aturan
-- WAREHOUSE_STAFF & SALES_STAFF di sana menyapu `p.action IN (…, 'read')`,
-- jadi `topup:read`/`cargo:read`/`titip:read` yang ditaruh di atas akan
-- terbagi ke kedua role secara diam-diam. Grant di bawah ditulis eksplisit
-- supaya siapa-dapat-apa terbaca langsung tanpa menelusuri klausa sapuan.
-- ---------------------------------------------------------------------
INSERT INTO auth.permissions (resource, action, description) VALUES
  ('topup', 'create',  'Ajukan permintaan top-up stok van'),
  ('topup', 'fulfill', 'Penuhi / tolak permintaan top-up'),
  ('topup', 'read',    'Lihat permintaan top-up'),
  ('cargo', 'create',  'Kirim cargo via ekspedisi'),
  ('cargo', 'pickup',  'Ambil cargo di loket tujuan'),
  ('cargo', 'read',    'Lihat pengiriman cargo'),
  -- Titip barang BUKAN konsinyasi: barang diparkir di tempat mana pun (loket,
  -- outlet, rumah orang) saat van penuh, boleh diambil sebagian, dan sisa
  -- titipan bertahan melewati batas trip (PRD §10.9 FR-CARGO). Karena itu
  -- keluarga sendiri, bukan menumpang `cargo:*`.
  ('titip', 'create',  'Titip barang di tempat perantara'),
  ('titip', 'pickup',  'Ambil kembali barang titipan (sebagian/penuh)'),
  ('titip', 'read',    'Lihat titipan yang masih terbuka');

-- Map ke role OWNER (semua permission logistik lapangan)
INSERT INTO auth.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM auth.roles r CROSS JOIN auth.permissions p
WHERE r.name = 'OWNER'
  AND p.resource IN ('topup', 'cargo', 'titip');

-- WAREHOUSE_STAFF: sisi PEMENUHAN — menanggapi permintaan top-up dan
-- mengirim cargo. Tidak diberi `cargo:pickup` (pengambilan di loket dilakukan
-- sales di lapangan) maupun `titip:*` (titip lahir dari van yang penuh).
INSERT INTO auth.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM auth.roles r CROSS JOIN auth.permissions p
WHERE r.name = 'WAREHOUSE_STAFF'
  AND (p.resource, p.action) IN (
        ('topup', 'fulfill'), ('topup', 'read'),
        ('cargo', 'create'),  ('cargo', 'read')
      );

-- SALES_STAFF: sisi LAPANGAN — mengajukan top-up, mengambil cargo, menitipkan
-- dan mengambil kembali titipan. Tidak diberi `topup:fulfill` (pemenuhan =
-- wewenang gudang) maupun `cargo:create` (pengiriman ekspedisi dari gudang).
INSERT INTO auth.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM auth.roles r CROSS JOIN auth.permissions p
WHERE r.name = 'SALES_STAFF'
  AND (p.resource, p.action) IN (
        ('topup', 'create'), ('topup', 'read'),
        ('cargo', 'pickup'), ('cargo', 'read'),
        ('titip', 'create'), ('titip', 'pickup'), ('titip', 'read')
      );

-- SALES_STAFF juga butuh `stock:view`: stok van adalah lokasi stok biasa
-- (stock.locations bertipe VAN), dan sales harus bisa membaca sisa muatannya
-- sebelum menawarkan barang ke outlet. Tanpa ini GET /stock/balances 403.
-- Diberikan TERPISAH dari sapuan `p.resource IN ('stock', …)` milik warehouse:
-- sales dapat MEMBACA stok, bukan mencatat movement atau opname.
INSERT INTO auth.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM auth.roles r CROSS JOIN auth.permissions p
WHERE r.name = 'SALES_STAFF'
  AND p.resource = 'stock' AND p.action = 'view';
