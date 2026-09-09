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
  -- ('outlet', 'approve', …) DICABUT 2 Sep 2026 bersama seluruh alur persetujuan outlet:
  -- outlet buatan sales lahir ACTIVE. Koordinasi dengan owner sudah terjadi di luar sistem
  -- (telepon/WA) sebelum form dibuka, dan gerbang persetujuan hanya menahan sales di daerah
  -- yang justru tak punya sinyal untuk memintanya.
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
  -- Ditambahkan 23 Agu 2026 bersama GET /balance-stock. Keluarga izinnya SENDIRI, bukan
  -- menumpang `invoice:read` seperti GET /quotations: menumpang membuat pencabutan akses
  -- balance kelak mustahil tanpa ikut mencabut akses invoice, padahal keduanya menjawab
  -- pertanyaan berbeda. Endpoint itu ada karena riwayat balance hanya hidup di perangkat
  -- yang mencatatnya -- hilang permanen begitu sales ganti HP atau menghapus data lokal.
  ('balance_stock', 'read', 'Melihat balance stock yang sudah tercatat'),
  -- Tukar barang (29 Agu 2026, API_CONTRACT §11.5). Keluarga izinnya SENDIRI, dengan alasan
  -- yang sama seperti `balance_stock` di atas — dan bukan `quotation:create` seperti yang
  -- sempat ditulis kontrak lama: mengeluarkan barang jualan dari van (slip) dan menukar
  -- barang yang uangnya sudah masuk (swap) bukan wewenang yang sama, dan izin yang dipakai
  -- bersama membuat pencabutan salah satunya mustahil tanpa mencabut keduanya.
  ('swap', 'create', 'Catat tukar barang'),
  ('swap', 'read', 'Melihat tukar barang yang sudah tercatat'),
  ('receipt', 'create', 'Catat pembayaran'),
  -- Membatalkan penerimaan uang yang salah dicatat (12 Agu 2026). Keluarga yang sama
  -- dengan receipt:create tapi TIDAK ikut tersapu ke SALES_STAFF di aturan bawah:
  -- sapuannya memakai nama RESOURCE, jadi izin ini dikecualikan eksplisit di sana.
  -- Yang mencatat dan yang membatalkan bukan orang yang sama.
  ('receipt', 'void',   'Batalkan pembayaran yang salah dicatat'),
  -- Mencatat pembayaran yang masuk REKENING OWNER, bukan yang ditagih di lapangan
  -- (15 Agu 2026, API_CONTRACT §8.5a). Izin TERSENDIRI dari `receipt:create`, dan
  -- alasannya bukan simetri: uang ini tak pernah lewat tangan sales dan tak masuk
  -- rekonsiliasi setorannya, jadi sales yang bisa mencatatnya bisa menyatakan sebuah
  -- tagihan lunas tanpa satu pun jejak yang bisa membantahnya — tidak lewat opname van,
  -- tidak lewat setoran trip. Dikecualikan eksplisit dari sapuan SALES_STAFF di bawah.
  ('receipt', 'create_office', 'Catat pembayaran masuk rekening owner'),
  -- `refund:create` & `refund:approve` DIHAPUS 14 Agu 2026, bersama tabelnya di V011
  -- §3.9. Refund dikeluarkan dari cakupan 12 Agu 2026 — retur diselesaikan lewat SWAP
  -- barang, yang tak menyentuh uang. Izin yang dibiarkan berdiri tanpa endpoint bukan
  -- sisa yang tak berbahaya: ia tetap muncul di layar Hak Akses sebagai kemampuan yang
  -- bisa dicentang, sehingga owner mengira ada fitur yang bisa dinyalakan.
  -- `walk_in_sale:create` DIHAPUS 26 Agu 2026, dengan alasan yang PERSIS sama dengan
  -- refund di atas. Penjualan walk-in tak lagi punya endpoint sendiri: ia kunjungan biasa
  -- ber-`kind = WALK_IN` yang memakai `POST /activities` → `/quotations` → `/receipts` →
  -- `/checkout`, seluruhnya berizin `activity:create` & `receipt:create`. Izin yang
  -- dibiarkan berdiri tanpa endpoint tetap muncul di layar Hak Akses sebagai kemampuan yang
  -- bisa dicentang — kendali yang berbohong, dan owner mengira sudah mencabut sesuatu.
  ('expense', 'create', 'Catat expense trip'),
  ('dashboard', 'view_owner', 'Lihat owner dashboard'),
  ('dashboard', 'view_warehouse', 'Lihat warehouse dashboard'),
  ('dashboard', 'view_sales', 'Lihat sales dashboard'),
  ('forecast', 'view', 'Lihat forecasting'),
  ('user', 'manage', 'Manage user');

-- Map permissions ke role (owner = semua).
--
-- **DIULANG di AKHIR berkas.** Yang di sini hanya menyapu katalog SAAT INI; §9.10 & §9.11
-- di bawah masih menambah izin baru, dan izin yang lahir setelah baris ini tidak akan
-- pernah sampai ke OWNER. Itu bukan kelalaian teoretis: `trip:read_own` sempat betul-betul
-- luput, sehingga owner memegang 63 dari 64 izin sementara seluruh dokumen menyatakan
-- "owner = semua".
INSERT INTO auth.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM auth.roles r CROSS JOIN auth.permissions p WHERE r.name = 'OWNER';

-- WAREHOUSE_STAFF: STOK + baca master data + dashboard gudang.
--
-- **Master data jadi BACA-SAJA, 13 Agu 2026** (amandemen PRD FR-MD-02). Sebelumnya
-- klausanya `p.resource IN ('stock','product','outlet')`, yang memberi gudang
-- product:create/update DAN outlet:create/update. Dua alasan mencabutnya:
--
-- 1. **Tidak ada layarnya, dan tidak akan ada.** Menu gudang tak memuat Produk,
--    Kategori, maupun Outlet, sementara shell `(owner)` menuntut `dashboard:view_owner`
--    yang gudang tak punya. Enam izin itu tak bisa dipakai dari mana pun — dan izin yang
--    dipegang tanpa jalur pemakaian adalah permukaan serangan tanpa manfaat.
-- 2. **`outlet:create/update` tak pernah diminta FR mana pun.** FR-MD-03 menyebut Owner
--    dan sales saja; gudang ikut masuk semata karena `resource IN (…,'outlet')` menyapunya.
--
-- Yang TETAP: seluruh `*:read` (panel mutasi, opname, batch, dan trip mencari produk &
-- menampilkan nama lokasi/outlet — tanpa baca, layar gudang yang sudah jadi akan mati).
INSERT INTO auth.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM auth.roles r CROSS JOIN auth.permissions p
WHERE r.name = 'WAREHOUSE_STAFF'
  AND (p.resource = 'stock' OR p.action IN ('view_warehouse', 'read'))
  -- Dulu `NOT IN ('approve','delete')`. `approve` dilepas 2 Sep 2026 karena
  -- `outlet:approve` satu-satunya pemakainya dan izin itu dicabut — penyaring yang tak
  -- lagi menyaring apa pun hanya menjanjikan keluarga izin yang sudah tidak ada.
  AND p.action <> 'delete'
  -- DIKECUALIKAN eksplisit: klausa `p.action IN (…,'read')` di atas akan menyapu
  -- ketiganya ikut masuk. Penetapan harga jual & angka penjualan/piutang adalah
  -- wewenang Owner; gudang tak punya satu pun layar yang membutuhkannya.
  -- `balance_stock` menyusul 23 Agu 2026 begitu `balance_stock:read` lahir: ia angka
  -- PENJUALAN (berapa yang laku di tiap outlet), sekeluarga dengan `invoice` di atas, dan
  -- tanpa baris ini klausa `p.action IN (…, 'read')` menyapunya masuk diam-diam.
  -- `swap` menyusul 29 Agu 2026 lewat lubang yang PERSIS sama: `swap:read` adalah riwayat
  -- kunjungan sebuah outlet, bukan pekerjaan gudang, dan gudang tak punya satu pun layar
  -- yang membacanya.
  AND p.resource NOT IN ('price_code', 'invoice', 'activity', 'balance_stock', 'swap');

-- SALES_STAFF: alur penjualan lapangan + dashboard sales.
-- Koreksi API_CONTRACT §4.5 / FR-MD-04: sales BOLEH outlet:create — dan sejak 2 Sep 2026
-- outlet buatannya lahir langsung ACTIVE, tanpa menunggu siapa pun (persetujuan dicabut).
INSERT INTO auth.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM auth.roles r CROSS JOIN auth.permissions p
WHERE r.name = 'SALES_STAFF'
  AND (p.resource IN ('activity', 'quotation', 'balance_stock', 'receipt', 'expense', 'swap')
       OR p.action IN ('view_sales', 'read')
       OR (p.resource = 'outlet' AND p.action = 'create'))
  -- DIKECUALIKAN: `receipt:void` tersapu klausa `p.resource IN (…, 'receipt')` di atas —
  -- penyaring keluarga ini memang RESOURCE, jadi setiap action baru pada `receipt` ikut
  -- masuk sampai dikecualikan satu per satu di sini. Membatalkan penerimaan uang adalah
  -- wewenang Owner: void TIDAK menggerakkan stok, sehingga penyalahgunaannya tak
  -- tertangkap opname van, dan rekonsiliasi setoran pun buta — setoran-seharusnya ikut
  -- turun sebesar receipt yang di-void.
  AND NOT (p.resource = 'receipt' AND p.action = 'void')
  -- DIKECUALIKAN dengan sebab yang sama, dan lewat klausa yang sama pula:
  -- `receipt:create_office` tersapu `p.resource IN (…, 'receipt')`. Sales tidak boleh
  -- mencatat uang yang masuk REKENING OWNER — uang itu tak pernah lewat tangannya dan tak
  -- masuk rekonsiliasi setorannya, sehingga pencatatan yang keliru (atau dikarang) tidak
  -- akan pernah muncul sebagai selisih di penutupan tripnya. Yang menagih di lapangan dan
  -- yang mengakui uang sampai di rekening bukan orang yang sama.
  AND NOT (p.resource = 'receipt' AND p.action = 'create_office')
  -- price_code tersapu `p.action IN (…,'read')` kalau tidak dikecualikan. Sales tidak
  -- pernah MEMANGGIL endpoint price code — /sync/pull mengirim harga yang SUDAH diratakan
  -- server per (outlet, produk), bukan daftar harga beserta aturannya. Sejak 2 Sep 2026
  -- perangkat memang menerima DAFTAR NAMA golongan (form outlet baru boleh mengusulkan
  -- satu), tapi ia ikut muatan /sync/pull yang tak ber-@PreAuthorize — bukan lewat izin ini.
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
  ('owner@anekasnack.com',     crypt('password123', gen_salt('bf', 10)), 'Rosneti', (SELECT id FROM auth.roles WHERE name='OWNER')),
  ('warehouse@anekasnack.com', crypt('password123', gen_salt('bf', 10)), 'Masyhur Tanjung',    (SELECT id FROM auth.roles WHERE name='WAREHOUSE_STAFF')),
  ('sales@anekasnack.com',     crypt('password123', gen_salt('bf', 10)), 'Fajri Khairan Masti',    (SELECT id FROM auth.roles WHERE name='SALES_STAFF')),
  -- Sales KEDUA (13 Agu 2026). Ditambahkan karena satu sales menyembunyikan seluruh
  -- kelas cacat yang hanya muncul saat ada dua: van yang tertukar, saldo van yang
  -- tercampur, filter "sales" di daftar trip yang tak pernah menyaring apa pun, dan
  -- guard E1 "satu sales satu trip BERJALAN" yang tak pernah benar-benar diuji.
  -- Tiap sales punya vannya sendiri — lihat V008.
  ('sales2@anekasnack.com',    crypt('password123', gen_salt('bf', 10)), 'Najmi Aulia Masti',        (SELECT id FROM auth.roles WHERE name='SALES_STAFF'));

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
-- Polanya sama dengan `topup:create` (peminta) vs `topup:fulfill` (pemenuh) di
-- bawah: yang mengajukan dan yang memenuhi dipisah.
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
  -- Sisi baca cargo TRIP SENDIRI (21 Agu 2026). Sales dulu memegang `cargo:read`
  -- yang di atas, dan `GET /cargo/shipments` tidak menyaring per-pemilik: `tripId`
  -- cuma query param OPSIONAL dari klien, jadi satu akun sales yang memanggilnya
  -- TANPA `tripId` menerima seluruh kiriman semua sales. Sejak respons daftarnya
  -- ikut membawa `pickedAt`, `pickupNotes`, dan `receivedItems` beserta `variance`,
  -- yang bocor bukan lagi sekadar nomor resi melainkan catatan bebas dan selisih
  -- penerimaan milik orang lain. `GET /cargo/shipments/{id}` mewarisi celah itu.
  --
  -- Ditutup dengan BENTUK, bukan tambalan: pemegang izin ini dipaksa tersaring ke
  -- trip miliknya sendiri, `salesUserId` diambil dari token dan tidak pernah dari
  -- parameter. `tripId` dari klien tetap boleh menyaring lebih sempit, tapi tak
  -- pernah bisa melebarkan lingkup. Polanya sama persis dengan `trip:read_own`
  -- (§9.11) — endpoint-nya bahkan satu, hanya izinnya yang bercabang.
  --
  -- Action-nya `read_own`, BUKAN `read`: aturan seed WAREHOUSE_STAFF & SALES_STAFF
  -- di bagian atas berkas menyapu `p.action IN (…, 'read')`, jadi izin ber-action
  -- `read` yang ditambahkan akan ikut terbagi ke gudang secara diam-diam.
  ('cargo', 'read_own', 'Lihat pengiriman cargo untuk trip sendiri'),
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
--
-- `cargo:read` DICABUT 21 Agu 2026, diganti `cargo:read_own` — alasan lengkapnya
-- di katalog izin §9.10 di atas. Ringkasnya: yang lama tak menyaring per-pemilik,
-- sehingga sales bisa membaca catatan & selisih penerimaan sales lain. Jumlah izin
-- SALES_STAFF karena itu tidak berubah (tukar satu-satu), dan itu memang yang
-- diharapkan `packages/mock/src/roles.test.ts`.
INSERT INTO auth.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM auth.roles r CROSS JOIN auth.permissions p
WHERE r.name = 'SALES_STAFF'
  AND (p.resource, p.action) IN (
        ('topup', 'create'), ('topup', 'read'),
        ('cargo', 'pickup'), ('cargo', 'read_own'),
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

-- ---------------------------------------------------------------------
-- 9.11 Pembagian izin PER DOMAIN (12 Agu 2026)
--
-- Audit menyeluruh endpoint→izin menemukan lima tempat yang menyimpang dari
-- pola `resource:action` yang sudah dipakai `outlet:*`, `route:*`,
-- `price_code:*`, `topup:*`, `cargo:*`, `titip:*`. Semuanya diperbaiki di
-- sini sekaligus, bukan satu per satu, supaya tidak ada dua gaya penamaan
-- yang hidup berdampingan.
--
-- SENGAJA blok terpisah di akhir berkas, bukan disisipkan ke INSERT
-- permission pertama: aturan WAREHOUSE_STAFF *dan* SALES_STAFF di bagian
-- atas menyapu `p.action IN (…, 'read')`, jadi izin ber-action `read` yang
-- ditaruh di sana akan ikut terbagi secara diam-diam. Untuk `trip:read` itu
-- bukan sekadar izin berlebih — lihat alasannya di bawah. Blok §9.10 di
-- atas sudah ditulis terpisah karena alasan yang sama.
--
-- Grant-nya dipilih supaya AKSES EFEKTIF tiap role tidak berubah dari
-- sebelum pemisahan; yang berubah hanya nama izin yang menjaganya, kecuali
-- `trip:read` yang memang izin baru.
-- ---------------------------------------------------------------------
INSERT INTO auth.permissions (resource, action, description) VALUES
  -- (1) Sisi BACA trip. Dulu `GET /trips` & `GET /trips/{id}` ikut dijaga
  -- `trip:create` dengan alasan "yang boleh membuat trip adalah yang boleh
  -- melihat daftarnya". Alasan itu gugur begitu layar gudang digarap: MUAT
  -- VAN adalah pekerjaan gudang dan gudang harus bisa MEMILIH trip mana yang
  -- dimuat — sementara membuat trip tetap wewenang Owner. Tanpa izin ini staf
  -- gudang tidak punya satu pun cara sah membaca daftar trip, sehingga layar
  -- muat van tak punya pintu masuk sama sekali.
  -- TIDAK diberikan ke SALES_STAFF: endpoint-nya tak menyaring per-pemilik,
  -- dan detailnya membawa `summary` berisi kas & piutang SELURUH trip.
  -- Sales membaca tripnya sendiri lewat `trip:read_own` di bawah.
  ('trip', 'read', 'Lihat daftar & detail trip'),

  -- (1b) Sisi baca trip SENDIRI — `GET /trips/current`, pintu masuk aplikasi
  -- sales (13 Agu 2026). Dibuat sebagai endpoint & izin tersendiri, bukan
  -- dengan memberi `trip:read` di atas kepada sales: kedua keberatan yang
  -- ditulis di sana masih berlaku persis, dan keduanya ditutup oleh BENTUK
  -- endpoint barunya — `salesUserId` diambil dari token (mustahil menanyakan
  -- trip orang lain) dan yang dibalas `TripResponse`, yang memang tak punya
  -- `summary`. Tanpa ini mobile tak punya satu pun cara sah mengetahui trip
  -- mana yang sedang dijalaninya, padahal SELURUH mutasi lapangan membawa
  -- `tripId`.
  --
  -- Action-nya `read_own`, BUKAN `read`: aturan seed WAREHOUSE_STAFF & SALES_STAFF
  -- di bagian atas berkas menyapu `p.action IN (…, 'read')`, sehingga izin
  -- ber-action `read` yang ditambahkan di sini akan ikut terbagi ke gudang
  -- secara diam-diam — persis jebakan yang komentar blok ini peringatkan.
  ('trip', 'read_own', 'Lihat trip yang sedang dijalani sendiri'),

  -- (2) Muat van. Dulu `stock:movement`, izin yang JUGA membuka
  -- `POST /stock/movements` — mutasi manual tanpa dokumen (`doc_no` &
  -- `ref_id` null), yaitu kemampuan mengarang saldo stok tanpa jejak yang
  -- bisa dilacak balik. "Boleh memuat van" karena itu diam-diam berarti
  -- "boleh mengarang stok". Muat van menerbitkan DOKUMEN tersendiri
  -- (`trip.trip_van_loadings`), jadi ia layak keluarga sendiri — sejajar
  -- dengan `cargo:create` dan `titip:create` yang sudah ada di §9.10.
  ('van_loading', 'create', 'Muat van dari gudang (packing list)'),

  -- (2b) Sisi BACA dokumen yang sama (`GET /trips/{id}/van-loadings`).
  -- Sengaja BUKAN menumpang `trip:read`: itu mengulang persis cacat yang
  -- sedang diperbaiki blok ini — satu izin menjaga dua sumber daya, sehingga
  -- hak membaca packing list mustahil dicabut tanpa sekaligus mencabut hak
  -- membaca daftar trip. Dan BUKAN `stock:view`: saldo stok menjawab
  -- pertanyaan yang berbeda, sebab movement diagregasi per (produk, kondisi)
  -- sehingga "178 pcs sanjai" tak lagi menyebut Kardus A dan Kardus B —
  -- padahal label kemasan itulah yang dicocokkan orang terhadap barang fisik.
  ('van_loading', 'read',   'Lihat riwayat muat van (packing list per kemasan)'),

  -- (3) Sisi BACA biaya trip. Dulu `GET /expenses` dijaga `expense:create`,
  -- yaitu izin TULIS menjaga BACA — sehingga hak owner membaca rekap biaya
  -- kebetulan berasal dari hak MENCATATNYA, dan keduanya mustahil dipisah.
  ('expense', 'read', 'Lihat biaya trip & rekap per kategori'),

  -- (4) Kategori produk. Dulu menumpang `product:*`, dan endpoint BACA-nya
  -- (`GET /categories`, `GET /categories/{id}`) satu-satunya master data yang
  -- tanpa @PreAuthorize sama sekali. Alasan pemisahannya sama persis dengan
  -- yang sudah membuat `price_code:*` berdiri sendiri di §9.1.
  ('category', 'create', 'Membuat kategori produk'),
  ('category', 'read',   'Melihat kategori produk'),
  ('category', 'update', 'Mengubah kategori produk'),
  ('category', 'delete', 'Menghapus kategori produk'),

  -- (5) Batch produksi. Pola yang sama dengan (2): dokumennya sendiri
  -- (`stock.production_batches` ber-`doc_no`), izinnya menumpang stok.
  ('production_batch', 'create', 'Catat batch produksi');

-- OWNER: seluruh izin baru (owner memang memegang semua).
INSERT INTO auth.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM auth.roles r CROSS JOIN auth.permissions p
WHERE r.name = 'OWNER'
  AND (p.resource, p.action) IN (
        ('trip', 'read'), ('van_loading', 'create'), ('van_loading', 'read'),
        ('expense', 'read'),
        ('category', 'create'), ('category', 'read'), ('category', 'update'),
        ('category', 'delete'), ('production_batch', 'create')
      );

-- WAREHOUSE_STAFF: memilih trip yang dimuat, memuat vannya, MEMBACA riwayat
-- muatnya, dan mencatat batch. `van_loading:read` ada karena gudang harus tahu van
-- sudah berisi apa sebelum memuat susulan — tanpa itu staf menambah muatan di atas isi
-- yang tidak terlihat.
--
-- **`category:create/update` DICABUT 13 Agu 2026**, satu paket dengan
-- `product:create/update` & `outlet:create/update` di §9.2: gudang tidak punya layar
-- master data dan tidak akan punya.
--
-- **`category:read` TETAP disebut di sini, dan itu WAJIB.** Klausa
-- `p.action IN (…,'read')` di §9.2 TIDAK menyapunya: baris izin `category:*` baru lahir
-- di blok §9.11 ini, yakni SETELAH grant §9.2 dijalankan, sehingga saat klausa itu
-- dievaluasi resource `category` belum ada sama sekali. Menghapusnya dari daftar ini
-- membuat gudang kehilangan hak baca kategori tanpa satu pun pesan — hanya terlihat
-- sebagai baris yang hilang di database.
INSERT INTO auth.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM auth.roles r CROSS JOIN auth.permissions p
WHERE r.name = 'WAREHOUSE_STAFF'
  AND (p.resource, p.action) IN (
        ('trip', 'read'), ('van_loading', 'create'), ('van_loading', 'read'),
        ('production_batch', 'create'), ('category', 'read')
      );

-- SALES_STAFF: membaca kategori (dibutuhkan katalog produk di mobile), membaca
-- biaya trip yang dicatatnya sendiri, dan membaca TRIPNYA SENDIRI. Tetap tidak
-- dapat `trip:read`, `van_loading:create`, `van_loading:read`, maupun
-- `production_batch:create` — semuanya pekerjaan gudang/owner. Untuk sisa
-- muatan van, sales memakai `GET /stock/balances` (`stock:view`, sudah
-- diberikan di §9.10): yang dibutuhkannya di lapangan adalah sisa barang,
-- bukan berkas kemasan yang sudah dibongkar di hari pertama.
INSERT INTO auth.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM auth.roles r CROSS JOIN auth.permissions p
WHERE r.name = 'SALES_STAFF'
  AND (p.resource, p.action) IN (
        ('category', 'read'), ('expense', 'read'), ('trip', 'read_own')
      );

-- ---------------------------------------------------------------------
-- 9.12 Penyimpanan berkas — izin meminta URL unggah (21 Agu 2026)
-- ---------------------------------------------------------------------
-- `POST /files/presign` (API_CONTRACT §17.1) menerbitkan izin unggah berumur
-- pendek; berkasnya di-PUT klien LANGSUNG ke object storage dan tidak pernah
-- melewati backend. Melunasi TECH_DEBT T-13/T-17.
--
-- KELUARGA SENDIRI, sengaja bukan menumpang izin dokumen pemakainya
-- (`activity:create`, `receipt:create`, `expense:create`, `quotation:create`):
-- satu endpoint melayani LIMA jenis dokumen milik TIGA peran, jadi menumpang
-- berarti memilih salah satu dan menutup pintu bagi peran lain — dan yang
-- benar-benar menjaga dokumennya tetap izin dokumen itu sendiri, sebab URL
-- hasil unggah masih harus lolos validasi saat dokumennya dikirim.
--
-- Action `upload`, BUKAN `read`: klausa `p.action IN (…, 'read')` di §9.2
-- menyapu izin ber-action `read` ke gudang & sales secara diam-diam. Di sini
-- kebetulan ketiga peran memang diberi, tetapi menamainya `read` akan membuat
-- pemberiannya tampak seperti kelalaian alih-alih keputusan.
--
-- OWNER tidak disebut: sapuan PENUTUP di bawah memberinya seluruh katalog.
-- Ia diberi bukan karena owner memotret di lapangan, melainkan karena layar
-- web owner kelak perlu melampirkan bukti pada kuitansi kantor.
INSERT INTO auth.permissions (resource, action, description) VALUES
  ('file', 'upload', 'Minta izin unggah berkas bukti (foto)');

-- WAREHOUSE_STAFF & SALES_STAFF: keduanya memotret. Sales untuk kunjungan, FOC,
-- bukti transfer, swap, dan struk biaya; gudang untuk bukti kiriman cargo dan
-- selisih terima.
INSERT INTO auth.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM auth.roles r CROSS JOIN auth.permissions p
WHERE r.name IN ('WAREHOUSE_STAFF', 'SALES_STAFF')
  AND (p.resource, p.action) = ('file', 'upload');

-- ---------------------------------------------------------------------
-- OWNER, sapuan PENUTUP (14 Agu 2026)
-- ---------------------------------------------------------------------
-- Menutup izin apa pun yang ditambahkan §9.10/§9.11 SETELAH sapuan pertama di atas.
-- Ditulis sebagai blok terpisah di paling bawah, bukan dengan memindahkan sapuan
-- pertama ke sini: yang di atas masih dibutuhkan pembaca untuk memahami urutannya,
-- dan blok ini akan tetap benar berapa pun izin baru yang disisipkan di tengah.
--
-- `ON CONFLICT DO NOTHING` wajib — hampir seluruh katalog sudah terpasang di sapuan
-- pertama, jadi tanpa itu berkas ini gagal pada baris pertamanya.
INSERT INTO auth.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM auth.roles r CROSS JOIN auth.permissions p WHERE r.name = 'OWNER'
ON CONFLICT (role_id, permission_id) DO NOTHING;
