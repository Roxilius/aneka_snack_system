-- =====================================================================
-- V007__initial_stock_schema.sql
-- Sistem Inventory & Penjualan Aneka Snack Minang
--
-- Skema `stock` — Stok & produksi: lokasi, batch, movement, saldo, opname.
-- =====================================================================

-- =====================================================================
-- §3.4 Stock & Production
-- =====================================================================

CREATE TABLE stock.stock_locations (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    -- 'OUTLET' ditambahkan 21 Agu 2026 (D2): barang yang keluar van ke sebuah toko harus
    -- punya TEMPAT di ledger, bukan lenyap lalu muncul lagi saat diretur. Lokasinya lahir
    -- on-demand per outlet (pola findOrCreateTitipLocation), dan `owner_user_id` TIDAK
    -- dipakai untuknya — pemiliknya outlet, bukan pengguna.
    --
    -- Saldonya HABIS setiap kali balance stock dikerjakan (J11): yang diretur kembali ke
    -- van, yang laku keluar ledger. Lokasi outlet yang saldonya menumpuk lintas kunjungan
    -- karena itu tanda balance-nya belum tuntas, bukan keadaan normal.
    type            VARCHAR(30) NOT NULL
                    CHECK (type IN ('WAREHOUSE', 'VAN', 'CARGO_IN_TRANSIT', 'CARGO_TITIP', 'OUTLET')),
    name            VARCHAR(100) NOT NULL,                       -- "Gudang Utama", "Van Sales A"
    owner_user_id   UUID /* -> auth.users (FK lintas modul dilepas) */,                   -- diisi bila VAN (sales pemilik)
    -- Diisi HANYA bila type = 'OUTLET' (D2, 21 Agu 2026): identitas lokasi ini adalah
    -- outletnya, bukan namanya. Nama toko boleh berubah kapan saja, dan pencocokan lewat
    -- nama akan diam-diam melahirkan lokasi kedua untuk toko yang sama — saldonya terbelah,
    -- dan separuhnya hilang dari balance stock berikutnya.
    --
    -- Kolom TERSENDIRI, bukan menumpang `owner_user_id`: yang itu menunjuk auth.users, dan
    -- satu kolom yang menunjuk dua tabel berbeda tergantung `type` adalah jenis kerusakan
    -- yang baru ketahuan saat ada yang men-join-nya.
    outlet_id       UUID /* -> master.outlets (FK lintas modul dilepas) */,
    metadata        JSONB,                                        -- mis. lokasi cargo titip (loket city, no resi)
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_stock_locations_type ON stock.stock_locations(type) WHERE is_active = TRUE;
-- SATU lokasi per outlet, ditegakkan DATABASE — bukan hanya oleh "temukan dulu, baru buat"
-- di service. Dua permintaan yang hampir bersamaan bisa sama-sama mendapati lokasinya belum
-- ada; tanpa index ini keduanya berhasil membuat, dan saldo satu toko terbelah dua tanpa
-- satu pun galat.
CREATE UNIQUE INDEX idx_stock_locations_outlet ON stock.stock_locations(outlet_id)
    WHERE outlet_id IS NOT NULL;

CREATE TABLE stock.production_batches (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    doc_no          VARCHAR(20) NOT NULL UNIQUE,                 -- PB-MMyy-NNNNNN
    product_id      UUID NOT NULL /* -> master.products (FK lintas modul dilepas) */,
    qty             INTEGER NOT NULL CHECK (qty > 0),
    batch_code      VARCHAR(50) NOT NULL,
    production_date DATE NOT NULL,
    expiry_date     DATE,                                         -- nullable, kalau ada estimasi
    notes           TEXT,
    warehouse_location_id UUID NOT NULL REFERENCES stock.stock_locations(id),
    created_by_user_id UUID NOT NULL /* -> auth.users (FK lintas modul dilepas) */,
    -- Zona (id IANA, mis. 'Asia/Makassar') tempat dokumen ini DIBUAT — dikirim klien,
    -- bukan diturunkan dari lokasi/provinsi. `created_at` tetap UTC; kolom ini semata
    -- cara menampilkan ulang momen yang sama memakai jam dinding yang dilihat
    -- pembuatnya. Tanpa ini dokumen yang dibuat di WITA/WIT tampil 1-2 jam meleset
    -- dari struk yang dicetak perangkat yang sama.
    --
    -- DEFAULT ada HANYA untuk baris seed & data dev lama (seluruh rute saat ini
    -- Sumatra, jadi 'Asia/Jakarta' bukan tebakan). Ia BUKAN jaring pengaman bagi
    -- klien yang lupa mengirim: itu ditolak 400 VALIDATION_FAILED di lapisan
    -- validasi (@ValidTimeZone), dan Hibernate selalu menyertakan kolomnya saat
    -- INSERT sehingga DEFAULT tak pernah terpakai lewat jalur API.
    created_tz      VARCHAR(64) NOT NULL DEFAULT 'Asia/Jakarta',
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_production_batches_product ON stock.production_batches(product_id, production_date);

CREATE TABLE stock.stock_movements (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id      UUID NOT NULL /* -> master.products (FK lintas modul dilepas) */,
    from_location_id UUID REFERENCES stock.stock_locations(id),         -- nullable untuk IN dari production
    to_location_id  UUID REFERENCES stock.stock_locations(id),          -- nullable untuk OUT (final loss)
    qty             INTEGER NOT NULL CHECK (qty > 0),
    condition       VARCHAR(20) NOT NULL
                    CHECK (condition IN ('GOOD', 'OBBF', 'SPOILED')),
    movement_type   VARCHAR(20) NOT NULL
                    CHECK (movement_type IN ('IN', 'OUT', 'ADJUSTMENT', 'TRANSFER')),
    -- `ACTIVITY_CANCEL` menyusul 1 Sep 2026 (§7.4, UC-S-08): gerakan yang MEMBALIK isi sebuah
    -- kunjungan yang dibatalkan. Ia ref_type TERSENDIRI, bukan meminjam ref dokumen asalnya
    -- dengan arah dibalik — gudang yang membaca riwayat mutasi saat opname harus bisa
    -- membedakan "slip ini mengirim barang" dari "slip ini dibatalkan lalu barangnya pulang",
    -- dan sepasang QUOTATION yang berlawanan arah terlihat persis seperti dua pengiriman
    -- biasa kecuali kalau waktunya diperiksa satu per satu. `ref_id` menunjuk ACTIVITY-nya
    -- (bukan dokumen anaknya): satu pembatalan membalik beberapa dokumen sekaligus, dan yang
    -- dicari pembacanya adalah kejadian pembatalannya.
    ref_type        VARCHAR(30) NOT NULL
                    CHECK (ref_type IN ('PRODUCTION', 'VAN_LOADING', 'CARGO_SHIPMENT',
                                        'CARGO_PICKUP', 'CARGO_TITIP', 'QUOTATION',
                                        'RETURN', 'OPNAME_ADJUSTMENT', 'FOC', 'SWAP',
                                        'ACTIVITY_CANCEL', 'MANUAL')),
    ref_id          UUID,                                         -- FK virtual ke entity ref
    -- Nomor dokumen sumber (mis. PB-0726-000009) disalin saat movement dibuat.
    -- Sengaja DIDENORMALISASI: dokumen sumbernya tersebar di beberapa modul
    -- (production_batches, stock_opnames, invoices), sehingga me-resolve-nya saat
    -- baca berarti join lintas modul + N+1. Nullable karena movement MANUAL tak
    -- punya dokumen, dan baris lama dibuat sebelum kolom ini ada.
    doc_no          VARCHAR(30),
    notes           TEXT,
    created_by_user_id UUID NOT NULL /* -> auth.users (FK lintas modul dilepas) */,
    -- Zona pembuatan (lihat catatan di production_batches). Movement ikut punya
    -- kolomnya sendiri meski doc_no-nya pinjaman: perpindahan stok terjadi di mana
    -- saja (van loading, cargo pickup di lapangan), bukan selalu di gudang pusat.
    -- Yang lahir sebagai efek samping dokumen lain MEWARISI zona dokumen induknya.
    created_tz      VARCHAR(64) NOT NULL DEFAULT 'Asia/Jakarta',
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_stock_movements_product_loc_date ON stock.stock_movements(product_id, to_location_id, created_at);
CREATE INDEX idx_stock_movements_ref ON stock.stock_movements(ref_type, ref_id);

CREATE TABLE stock.stock_balances (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id      UUID NOT NULL /* -> master.products (FK lintas modul dilepas) */,
    location_id     UUID NOT NULL REFERENCES stock.stock_locations(id),
    condition       VARCHAR(20) NOT NULL
                    CHECK (condition IN ('GOOD', 'OBBF', 'SPOILED')),
    qty             INTEGER NOT NULL CHECK (qty >= 0),
    last_movement_at TIMESTAMP,
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (product_id, location_id, condition)
);

CREATE INDEX idx_stock_balances_location ON stock.stock_balances(location_id);
CREATE INDEX idx_stock_balances_low ON stock.stock_balances(product_id, qty) WHERE condition = 'GOOD';

CREATE TABLE stock.stock_opnames (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    doc_no          VARCHAR(20) NOT NULL UNIQUE,                 -- OP-MMyy-NNNNNN
    location_id     UUID NOT NULL REFERENCES stock.stock_locations(id),
    opname_date     DATE NOT NULL DEFAULT CURRENT_DATE,
    trip_id         UUID,                                         -- nullable, diisi jika opname akhir trip van
    notes           TEXT,
    status          VARCHAR(20) NOT NULL DEFAULT 'DRAFT'
                    CHECK (status IN ('DRAFT', 'COMPLETED')),
    created_by_user_id UUID NOT NULL /* -> auth.users (FK lintas modul dilepas) */,
    -- Zona pembuatan (lihat catatan di production_batches).
    created_tz      VARCHAR(64) NOT NULL DEFAULT 'Asia/Jakarta',
    completed_at    TIMESTAMP,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_stock_opnames_location_date ON stock.stock_opnames(location_id, opname_date);

CREATE TABLE stock.stock_opname_items (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    opname_id       UUID NOT NULL REFERENCES stock.stock_opnames(id) ON DELETE CASCADE,
    product_id      UUID NOT NULL /* -> master.products (FK lintas modul dilepas) */,
    condition       VARCHAR(20) NOT NULL
                    CHECK (condition IN ('GOOD', 'OBBF', 'SPOILED')),
    system_qty      INTEGER NOT NULL,                             -- qty di sistem saat opname
    actual_qty      INTEGER NOT NULL,                             -- qty fisik
    discrepancy     INTEGER GENERATED ALWAYS AS (actual_qty - system_qty) STORED,
    notes           TEXT,
    UNIQUE (opname_id, product_id, condition)
);

-- ── Trigger updated_at ─────────────────────────────────────────────
-- Fungsinya dibuat sekali di V001; di sini hanya pemasangannya, supaya
-- trigger sebuah tabel bisa ditemukan di berkas yang sama dengan tabelnya.

-- Stock & production
CREATE TRIGGER set_updated_at BEFORE UPDATE ON stock.stock_locations
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON stock.production_batches
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON stock.stock_balances
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON stock.stock_opnames
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
