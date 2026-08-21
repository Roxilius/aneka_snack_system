-- =====================================================================
-- V009__initial_trip_schema.sql
-- Sistem Inventory & Penjualan Aneka Snack Minang
--
-- Skema `trip` — Perjalanan van: trip, muat van, cargo, titip, top-up, biaya.
-- =====================================================================

-- =====================================================================
-- §3.5 Trip & Cargo
-- =====================================================================

CREATE TABLE trip.trips (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    route_id        UUID NOT NULL /* -> master.routes (FK lintas modul dilepas) */,
    sales_user_id   UUID NOT NULL /* -> auth.users (FK lintas modul dilepas) */,
    van_location_id UUID NOT NULL /* -> stock.stock_locations (FK lintas modul dilepas) */,  -- VAN type
    planned_start_date DATE NOT NULL,
    planned_end_date DATE,
    actual_start_at TIMESTAMP,
    actual_end_at   TIMESTAMP,
    status          VARCHAR(20) NOT NULL DEFAULT 'PLANNED'
                    CHECK (status IN ('PLANNED', 'IN_PROGRESS', 'CLOSED')),
    notes           TEXT,
    created_by_user_id UUID NOT NULL /* -> auth.users (FK lintas modul dilepas) */,
    -- Zona (id IANA, mis. 'Asia/Makassar') tempat baris ini DIBUAT — dikirim klien,
    -- bukan diturunkan dari rute/provinsi. Kolom waktu tetap UTC; kolom ini semata
    -- cara menampilkan ulang momen yang sama memakai jam dinding yang dilihat
    -- pembuatnya, supaya dokumen yang dibuat di WITA/WIT tidak tampil 1-2 jam
    -- meleset dari struk yang dicetak perangkat yang sama.
    --
    -- DEFAULT ada HANYA untuk baris seed & data dev lama (seluruh rute saat ini
    -- Sumatra). Klien yang lupa mengirim ditolak 400 VALIDATION_FAILED lewat
    -- @ValidTimeZone, bukan diam-diam dianggap WIB.
    created_tz      VARCHAR(64) NOT NULL DEFAULT 'Asia/Jakarta',
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_trips_sales_status ON trip.trips(sales_user_id, status);
CREATE INDEX idx_trips_route ON trip.trips(route_id);

CREATE TABLE trip.trip_van_loadings (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    trip_id         UUID NOT NULL REFERENCES trip.trips(id) ON DELETE CASCADE,
    loaded_at       TIMESTAMP NOT NULL DEFAULT NOW(),
    notes           TEXT,
    created_by_user_id UUID NOT NULL /* -> auth.users (FK lintas modul dilepas) */,
    -- Zona pembuatan (lihat catatan di trips). Muat van dicatat DI GUDANG, yang belum
    -- tentu sezona dengan pembuat tripnya — dan setiap pergerakan stok yang lahir dari
    -- dokumen ini mewarisi zona di sini, bukan zona server (yang selalu UTC).
    created_tz      VARCHAR(64) NOT NULL DEFAULT 'Asia/Jakarta',
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_trip_van_loadings_trip ON trip.trip_van_loadings(trip_id);

CREATE TABLE trip.trip_van_loading_items (   -- packing list per kardus/plastik (amandemen 19 Jul)
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    loading_id      UUID NOT NULL REFERENCES trip.trip_van_loadings(id) ON DELETE CASCADE,
    package_label   VARCHAR(50),                                  -- opsional, mis. 'Kardus A'
    package_type    VARCHAR(20) NOT NULL DEFAULT 'KARDUS'
                    CHECK (package_type IN ('KARDUS', 'PLASTIK', 'LOOSE')),   -- PLASTIK = "tim"
    product_id      UUID NOT NULL /* -> master.products (FK lintas modul dilepas) */,
    qty             INTEGER NOT NULL CHECK (qty > 0),             -- pcs
    condition       VARCHAR(20) NOT NULL DEFAULT 'GOOD'
                    CHECK (condition IN ('GOOD', 'OBBF', 'SPOILED')),
    weight_kg       NUMERIC(10, 3)                                -- opsional, berat baris
    -- multi-baris per produk diperbolehkan (isi kardus variatif) → tanpa UNIQUE(loading,product,condition)
);

CREATE TABLE trip.trip_expenses (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    doc_no          VARCHAR(20) NOT NULL UNIQUE,                 -- EX-MMyy-NNNNNN
    trip_id         UUID NOT NULL REFERENCES trip.trips(id) ON DELETE CASCADE,
    category        VARCHAR(20) NOT NULL
                    CHECK (category IN ('FUEL', 'FOOD', 'TOLL', 'PARKING',
                                        'LODGING', 'CIGARETTE', 'OTHER')),
    amount          BIGINT NOT NULL CHECK (amount > 0),
    notes           TEXT,
    photo_url       VARCHAR(500),                                 -- bukti foto struk (opsional)
    spent_at        TIMESTAMP NOT NULL DEFAULT NOW(),
    created_by_user_id UUID NOT NULL /* -> auth.users (FK lintas modul dilepas) */,
    -- Zona pembuatan (lihat catatan di trips). Biaya perjalanan justru paling sering
    -- dicatat jauh dari zona kantor.
    created_tz      VARCHAR(64) NOT NULL DEFAULT 'Asia/Jakarta',
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_trip_expenses_trip ON trip.trip_expenses(trip_id, spent_at);

CREATE TABLE trip.trip_closures (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    doc_no          VARCHAR(20) NOT NULL UNIQUE,                 -- TR-MMyy-NNNNNN
    trip_id         UUID NOT NULL UNIQUE REFERENCES trip.trips(id),
    total_sales     BIGINT NOT NULL DEFAULT 0,
    total_cash_collected BIGINT NOT NULL DEFAULT 0,
    total_transfer_collected BIGINT NOT NULL DEFAULT 0,
    total_outstanding_receivable BIGINT NOT NULL DEFAULT 0,
    total_expense   BIGINT NOT NULL DEFAULT 0,
    cash_deposited  BIGINT NOT NULL DEFAULT 0,                   -- yang sales setor ke owner
    notes           TEXT,
    closed_by_user_id UUID NOT NULL /* -> auth.users (FK lintas modul dilepas) */,
    -- Zona pembuatan (lihat catatan di trips) — menerangkan `closed_at` juga, sebab
    -- tutup trip dilakukan sales di tempat dia berada, bukan di kantor.
    created_tz      VARCHAR(64) NOT NULL DEFAULT 'Asia/Jakarta',
    closed_at       TIMESTAMP NOT NULL DEFAULT NOW(),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE trip.cargo_shipments (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    doc_no          VARCHAR(20) NOT NULL UNIQUE,                 -- CG-MMyy-NNNNNN
    trip_id         UUID NOT NULL REFERENCES trip.trips(id),
    expedition       VARCHAR(100) NOT NULL,                       -- "Indah Cargo", "JNT", "JNE"
    tracking_no     VARCHAR(100),
    destination_city VARCHAR(100) NOT NULL,
    destination_loket VARCHAR(200),
    shipped_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    estimated_arrival_at TIMESTAMP,
    total_weight_kg NUMERIC(10, 3),                              -- berat total (tarif ekspedisi, amandemen 19 Jul)
    status          VARCHAR(20) NOT NULL DEFAULT 'IN_TRANSIT'
                    CHECK (status IN ('IN_TRANSIT', 'PICKED_UP', 'CANCELED')),  -- ARRIVED dibuang (19 Jul)
    notes           TEXT,
    created_by_user_id UUID NOT NULL /* -> auth.users (FK lintas modul dilepas) */,
    -- Zona pembuatan (lihat catatan di trips) — pengiriman kargo dicatat di loket
    -- ekspedisi kota tujuan/asal, yang bisa berbeda zona dari gudang pusat.
    created_tz      VARCHAR(64) NOT NULL DEFAULT 'Asia/Jakarta',
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_cargo_shipments_trip_status ON trip.cargo_shipments(trip_id, status);

CREATE TABLE trip.cargo_shipment_items (   -- packing list per kardus/plastik (amandemen 19 Jul)
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    shipment_id     UUID NOT NULL REFERENCES trip.cargo_shipments(id) ON DELETE CASCADE,
    package_label   VARCHAR(50),
    package_type    VARCHAR(20) NOT NULL DEFAULT 'KARDUS'
                    CHECK (package_type IN ('KARDUS', 'PLASTIK', 'LOOSE')),
    product_id      UUID NOT NULL /* -> master.products (FK lintas modul dilepas) */,
    qty             INTEGER NOT NULL CHECK (qty > 0),
    condition       VARCHAR(20) NOT NULL DEFAULT 'GOOD'
                    CHECK (condition IN ('GOOD', 'OBBF', 'SPOILED')),
    weight_kg       NUMERIC(10, 3)
);

CREATE TABLE trip.cargo_pickups (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    shipment_id     UUID NOT NULL REFERENCES trip.cargo_shipments(id),
    picked_at       TIMESTAMP NOT NULL DEFAULT NOW(),
    notes           TEXT,
    created_by_user_id UUID NOT NULL /* -> auth.users (FK lintas modul dilepas) */,
    -- Zona pembuatan (lihat catatan di trips). Pengambilan terjadi di loket kota tujuan
    -- — justru kejadian yang paling mungkin berbeda zona dari pengirimannya.
    created_tz      VARCHAR(64) NOT NULL DEFAULT 'Asia/Jakarta'
);

-- Jumlah yang BENAR-BENAR diterima sales, per (produk, kondisi) — bukan per kemasan:
-- kardus yang sudah dibuka di loket tidak lagi punya identitas yang bisa dicocokkan.
-- Tanpa tabel ini angka terima tidak tersimpan di mana pun (yang tersisa hanya
-- stock_movements yang sudah teragregasi), sehingga selisih kirim-vs-terima — yang
-- sumbernya human error gudang — tak pernah bisa dilaporkan.
CREATE TABLE trip.cargo_pickup_items (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pickup_id   UUID NOT NULL REFERENCES trip.cargo_pickups(id) ON DELETE CASCADE,
    product_id  UUID NOT NULL /* -> master.products (FK lintas modul dilepas) */,
    condition   VARCHAR(20) NOT NULL DEFAULT 'GOOD'
                CHECK (condition IN ('GOOD', 'OBBF', 'SPOILED')),
    -- qty >= 0, BUKAN > 0 seperti cargo_shipment_items: baris yang dikirim tapi TIDAK
    -- diterima sama sekali harus tetap punya baris, kalau tidak "0 dari 60" hilang dan
    -- selisih terbesar justru jadi satu-satunya yang tak terlihat.
    qty         INTEGER NOT NULL CHECK (qty >= 0),
    shipped_qty INTEGER NOT NULL DEFAULT 0 CHECK (shipped_qty >= 0),
    -- GENERATED, bukan kolom biasa yang diisi service: dua sumber untuk satu angka
    -- pasti menyimpang suatu hari, dan yang menyimpang diam-diam adalah angka selisih.
    variance    INTEGER GENERATED ALWAYS AS (qty - shipped_qty) STORED
);

CREATE INDEX idx_cargo_pickup_items_pickup ON trip.cargo_pickup_items(pickup_id);

-- =====================================================================
-- §3.12 Amandemen business-flow (19 Juli 2026): titip barang generik,
--       permintaan top-up, swap tukar barang
-- =====================================================================

-- Titip barang (parkir stok) — generik, menggantikan cargo_titip_balances.
-- Lokasi titip = stock_locations tipe CARGO_TITIP dibuat on-demand (name = deskripsi bebas).
CREATE TABLE trip.stock_titips (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    trip_id            UUID NOT NULL REFERENCES trip.trips(id),
    source_location_id UUID NOT NULL /* -> stock.stock_locations (FK lintas modul dilepas) */,  -- asal: VAN (umum) / CARGO_IN_TRANSIT
    titip_location_id  UUID NOT NULL /* -> stock.stock_locations (FK lintas modul dilepas) */,  -- CARGO_TITIP ad-hoc
    created_by_user_id UUID NOT NULL /* -> auth.users (FK lintas modul dilepas) */,
    titiped_at         TIMESTAMP NOT NULL DEFAULT NOW(),
    notes              TEXT,
    status             VARCHAR(20) NOT NULL DEFAULT 'OPEN'
                       CHECK (status IN ('OPEN', 'PICKED_UP')),        -- PICKED_UP saat semua item terambil
    -- Zona pembuatan (lihat catatan di trips). Titip dilakukan sales di tempat arbitrer
    -- sepanjang rute; movement OUT van → lokasi titip mewarisi zona dari sini.
    created_tz         VARCHAR(64) NOT NULL DEFAULT 'Asia/Jakarta',
    created_at         TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_stock_titips_trip ON trip.stock_titips(trip_id, status);

CREATE TABLE trip.stock_titip_items (   -- packing list per kardus/plastik
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    titip_id        UUID NOT NULL REFERENCES trip.stock_titips(id) ON DELETE CASCADE,
    package_label   VARCHAR(50),
    package_type    VARCHAR(20) NOT NULL DEFAULT 'KARDUS'
                    CHECK (package_type IN ('KARDUS', 'PLASTIK', 'LOOSE')),
    product_id      UUID NOT NULL /* -> master.products (FK lintas modul dilepas) */,
    condition       VARCHAR(20) NOT NULL DEFAULT 'GOOD'
                    CHECK (condition IN ('GOOD', 'OBBF', 'SPOILED')),
    qty             INTEGER NOT NULL CHECK (qty > 0),                  -- pcs dititip
    picked_qty      INTEGER NOT NULL DEFAULT 0
                    CHECK (picked_qty >= 0 AND picked_qty <= qty),     -- ambil sebagian
    weight_kg       NUMERIC(10, 3)
);

CREATE INDEX idx_stock_titip_items_titip ON trip.stock_titip_items(titip_id);

-- Permintaan top-up (sales → warehouse) → memicu cargo shipment on-demand.
CREATE TABLE trip.topup_requests (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    trip_id              UUID NOT NULL REFERENCES trip.trips(id),
    requested_by_user_id UUID NOT NULL /* -> auth.users (FK lintas modul dilepas) */,
    destination          VARCHAR(200),                                -- usulan loket/kota tujuan
    notes                TEXT,
    status               VARCHAR(20) NOT NULL DEFAULT 'PENDING'
                         CHECK (status IN ('PENDING', 'FULFILLED', 'PARTIALLY_FULFILLED', 'REJECTED')),
    reject_reason        TEXT,
    cargo_shipment_id    UUID REFERENCES trip.cargo_shipments(id),         -- diisi saat WH memenuhi
    -- Zona pembuatan (lihat catatan di trips). Permintaan diajukan sales dari lapangan;
    -- meski tidak menggerakkan stok, waktunya tetap ditampilkan ulang memakai jam
    -- dinding pengaju — gudang perlu tahu "diminta jam berapa di sana".
    created_tz           VARCHAR(64) NOT NULL DEFAULT 'Asia/Jakarta',
    created_at           TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_topup_requests_trip_status ON trip.topup_requests(trip_id, status);

CREATE TABLE trip.topup_request_items (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id      UUID NOT NULL REFERENCES trip.topup_requests(id) ON DELETE CASCADE,
    product_id      UUID NOT NULL /* -> master.products (FK lintas modul dilepas) */,
    qty             INTEGER NOT NULL CHECK (qty > 0)                  -- pcs
);

-- ── Trigger updated_at ─────────────────────────────────────────────
-- Fungsinya dibuat sekali di V001; di sini hanya pemasangannya, supaya
-- trigger sebuah tabel bisa ditemukan di berkas yang sama dengan tabelnya.

-- Trip & cargo
CREATE TRIGGER set_updated_at BEFORE UPDATE ON trip.trips
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON trip.cargo_shipments
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
