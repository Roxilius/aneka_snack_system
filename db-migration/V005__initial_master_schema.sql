-- =====================================================================
-- V005__initial_master_schema.sql
-- Sistem Inventory & Penjualan Aneka Snack Minang
--
-- Skema `master` — Master data: kategori, produk, provinsi, price code, outlet, rute.
-- =====================================================================

-- =====================================================================
-- §3.3 Master Data
-- =====================================================================

CREATE TABLE master.categories (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            VARCHAR(100) NOT NULL,
    -- Awalan kode SKU otomatis, mis. 'KRP' → KRP-0019 (API_CONTRACT §4.4).
    -- Diturunkan dari nama saat kategori dibuat bila tidak diisi.
    sku_prefix      VARCHAR(5) NOT NULL,
    description     TEXT,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMP
);

-- DB_SCHEMA §3.3 menulis `UNIQUE (name) WHERE deleted_at IS NULL` sebagai
-- table constraint; PostgreSQL tidak mendukung UNIQUE parsial di posisi itu,
-- sehingga diwujudkan sebagai partial unique index (semantik sama:
-- nama kategori unik di antara row yang belum soft-delete).
CREATE UNIQUE INDEX uq_categories_name_active ON master.categories(name) WHERE deleted_at IS NULL;
-- Awalan SKU wajib unik antar kategori aktif: dua kategori berawalan sama membuat
-- penomoran otomatisnya saling merebut nomor yang sama.
CREATE UNIQUE INDEX uq_categories_sku_prefix_active ON master.categories(sku_prefix) WHERE deleted_at IS NULL;

CREATE TABLE master.products (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sku             VARCHAR(50) NOT NULL UNIQUE,
    name            VARCHAR(200) NOT NULL,
    category_id     UUID NOT NULL REFERENCES master.categories(id),
    base_price      BIGINT NOT NULL CHECK (base_price >= 0),    -- default jika outlet belum di-set
    unit            VARCHAR(20) NOT NULL DEFAULT 'pcs',          -- pcs, kg, dus
    description     TEXT,
    low_stock_threshold INTEGER NOT NULL DEFAULT 0,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMP
);

CREATE INDEX idx_products_category_id ON master.products(category_id);
CREATE INDEX idx_products_active ON master.products(is_active) WHERE deleted_at IS NULL;
-- Trigram: search memakai lower(kolom) LIKE '%kata%' (wildcard depan) yang
-- tak terlayani btree; ekspresi lower() persis cocok predikat JPQL repository.
CREATE INDEX idx_products_name_trgm ON master.products USING gin (lower(name) gin_trgm_ops);
CREATE INDEX idx_products_sku_trgm ON master.products USING gin (lower(sku) gin_trgm_ops);

-- Master provinsi. Sebelumnya `outlets.province` adalah teks bebas, padahal
-- filter daftar outlet membandingkannya PERSIS (`?provinceId=`, dulu `?province=`):
-- satu huruf beda pada input sales menghasilkan daftar kosong yang terbaca
-- sebagai "tidak ada outlet". Data referensi murni — tanpa deleted_at, tanpa CRUD;
-- yang berhenti dipakai cukup di-set is_active = FALSE agar outlet lama tetap
-- punya provinsi yang bisa dibaca.
CREATE TABLE master.provinces (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code            VARCHAR(2) NOT NULL UNIQUE,          -- kode wilayah BPS, mis. '11' = Aceh
    name            VARCHAR(100) NOT NULL UNIQUE,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Dropdown provinsi mencari lewat lower(name) LIKE '%kata%' — sama seperti produk.
CREATE INDEX idx_provinces_name_trgm ON master.provinces USING gin (lower(name) gin_trgm_ops);

-- Daftar harga BERNAMA (price code), mis. 'A · Harga Grosir'. Harga di lapangan
-- ditetapkan per GOLONGAN pelanggan (grosir/eceran), bukan per toko — model lama
-- (harga per pasangan outlet×produk) memaksa owner menyalin angka yang sama ke
-- puluhan outlet, dan menaikkan harga grosir berarti menyunting setiap outlet satu
-- per satu. Soft delete seperti master lain (§4.6).
CREATE TABLE master.price_codes (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code        VARCHAR(10) NOT NULL,               -- mis. 'A', 'GROSIR'
    name        VARCHAR(100) NOT NULL,
    description TEXT,
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMP NOT NULL DEFAULT NOW(),
    deleted_at  TIMESTAMP
);

-- Unik antar baris AKTIF saja — pola yang sama dengan master.categories: PostgreSQL
-- tak punya partial UNIQUE sebagai table constraint, jadi dinyatakan sebagai partial
-- unique index. Kode milik price code terhapus boleh dipakai ulang.
CREATE UNIQUE INDEX uq_price_codes_code_active ON master.price_codes(lower(code)) WHERE deleted_at IS NULL;
CREATE INDEX idx_price_codes_name_trgm ON master.price_codes USING gin (lower(name) gin_trgm_ops);

-- SEBAGIAN produk saja. Produk yang tidak punya baris di sini memakai
-- products.base_price — tanpa aturan itu, setiap produk baru menciptakan pekerjaan
-- di semua price code sekaligus, dan yang terlewat jadi lubang senyap.
-- TIDAK ada dimensi waktu: penjadwalan/riwayat harga sengaja di luar cakupan
-- (invoice lama menyimpan harganya sendiri).
CREATE TABLE master.price_code_items (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    price_code_id UUID NOT NULL REFERENCES master.price_codes(id) ON DELETE CASCADE,
    product_id    UUID NOT NULL REFERENCES master.products(id) ON DELETE CASCADE,
    price         BIGINT NOT NULL CHECK (price >= 0),
    created_at    TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (price_code_id, product_id)
);

CREATE INDEX idx_price_code_items_product ON master.price_code_items(product_id);

CREATE TABLE master.outlets (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code            VARCHAR(20) UNIQUE,                  -- nullable, owner bisa assign code custom
    name            VARCHAR(200) NOT NULL,
    address         TEXT NOT NULL,
    city            VARCHAR(100) NOT NULL,
    province_id     UUID NOT NULL REFERENCES master.provinces(id),
    -- NULLABLE secara desain: kosong = seluruh produk memakai harga dasar. Outlet
    -- yang didaftarkan sales lahir tanpa code; owner menetapkannya belakangan.
    price_code_id   UUID REFERENCES master.price_codes(id),
    contact_person  VARCHAR(100),
    contact_phone   VARCHAR(20),
    -- Termin pembayaran outlet (D3, 21 Agu 2026) — sumber `due_date` invoice: invoice
    -- MEWARISINYA saat terbit (`issued_at + payment_term_days`), bukan menghitungnya dari
    -- aturan global. Sebelum kolom ini ada, `due_date` tak punya asal-usul sama sekali dan
    -- selalu NULL, sehingga sebaran umur piutang (§13.1a) mustahil menyatakan satu baris
    -- pun OVERDUE.
    --
    -- NOT NULL supaya tak pernah ada outlet yang terminnya "tidak diketahui": nilai yang
    -- hilang akan diterjemahkan pemanggil menjadi nol atau menjadi tanpa-jatuh-tempo, dan
    -- keduanya tebakan yang tampak seperti data.
    -- 0 SAH dan berarti tunai — jatuh tempo pada hari invoice terbit.
    -- Baku 60 hari (keputusan 21 Agu 2026): konsinyasi di dagang ini diselesaikan pada
    -- kunjungan berikutnya, dan jarak antar-kunjungan satu outlet terhitung bulanan.
    payment_term_days INTEGER NOT NULL DEFAULT 60 CHECK (payment_term_days >= 0),
    latitude        DECIMAL(10, 7),
    longitude       DECIMAL(10, 7),
    -- PENDING_APPROVAL DICABUT (2 Sep 2026) beserta ketiga kolom `approved_*`. Outlet yang
    -- didaftarkan sales adalah kedai di daerah tanpa jaringan, dan koordinasinya sudah
    -- terjadi di luar sistem (telepon/WA ke owner) SEBELUM form dibuka. Gerbang persetujuan
    -- karena itu tidak menambah kendali apa pun — ia hanya menahan sales yang sedang berdiri
    -- di depan toko, di tempat yang justru tak punya sinyal untuk memintanya. Outlet keliru
    -- dibereskan lewat Ubah/Nonaktifkan/Hapus milik owner.
    status          VARCHAR(30) NOT NULL DEFAULT 'ACTIVE'
                    CHECK (status IN ('ACTIVE', 'INACTIVE')),
    -- TETAP meski persetujuan dicabut: satu-satunya cara menelusuri outlet yang datanya
    -- keliru kembali ke orang yang mengetiknya.
    created_by_user_id UUID NOT NULL /* -> auth.users (FK lintas modul dilepas) */,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMP
);

CREATE INDEX idx_outlets_status ON master.outlets(status) WHERE deleted_at IS NULL;
CREATE INDEX idx_outlets_city_province ON master.outlets(province_id, city);
CREATE INDEX idx_outlets_name_trgm ON master.outlets USING gin (lower(name) gin_trgm_ops);
-- Dipakai guard hapus price code ("masih dipakai N outlet") dan perakitan harga sync.
CREATE INDEX idx_outlets_price_code ON master.outlets(price_code_id);

CREATE TABLE master.routes (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            VARCHAR(100) NOT NULL,                       -- "Rute Aceh", "Rute Sumbar"
    description     TEXT,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMP
);

-- Nama rute unik antar baris AKTIF, case-insensitive — pola yang sama dengan
-- uq_categories_name_active dan uq_price_codes_code_active. Tanpa ini dua
-- "Rute Aceh" bisa hidup berdampingan dan owner tak punya cara membedakannya
-- di dropdown mana pun. Partial (WHERE deleted_at IS NULL) supaya nama rute
-- yang sudah dihapus bisa dipakai lagi.
CREATE UNIQUE INDEX uq_routes_name_active ON master.routes(lower(name))
    WHERE deleted_at IS NULL;

CREATE TABLE master.route_outlets (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    route_id        UUID NOT NULL REFERENCES master.routes(id) ON DELETE CASCADE,
    outlet_id       UUID NOT NULL REFERENCES master.outlets(id) ON DELETE CASCADE,
    sequence_order  INTEGER NOT NULL DEFAULT 0,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (route_id, outlet_id)
);

CREATE INDEX idx_route_outlets_route ON master.route_outlets(route_id, sequence_order);

-- ── Trigger updated_at ─────────────────────────────────────────────
-- Fungsinya dibuat sekali di V001; di sini hanya pemasangannya, supaya
-- trigger sebuah tabel bisa ditemukan di berkas yang sama dengan tabelnya.

-- Master data
CREATE TRIGGER set_updated_at BEFORE UPDATE ON master.provinces
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON master.categories
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON master.products
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON master.outlets
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON master.price_codes
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON master.price_code_items
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON master.routes
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
