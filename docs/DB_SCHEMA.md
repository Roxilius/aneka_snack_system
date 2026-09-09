# Database Schema
## Sistem Inventory & Penjualan Aneka Snack Minang

| Atribut | Nilai |
|---|---|
| **Versi** | 1.1 |
| **Tanggal** | 16 Juli 2026 (amandemen: `refresh_tokens` tidak dipakai backend — lihat §3.1) |
| **Target DBMS** | PostgreSQL 14+ |
| **Migration Tool** | Migrasi manual `db-migration/V001..V016` — satu berkas init + satu seed per schema (keputusan 15 Jul 2026 tanpa Flyway; backend `ddl-auto=validate`). Susunan & urutan seed: `db-migration/README.md` |
| **Penulis** | Fajri Khairan Masti |

Dokumen ini berisi:
1. Konvensi penamaan & tipe data
2. ERD (Entity Relationship Diagram)
3. DDL lengkap per tabel (**54 tabel** per 21 Agu 2026 — dihitung ulang dari
   `grep -c '^CREATE TABLE' db-migration/V0*.sql`, bukan dari angka yang diwariskan)
4. Kamus data
5. Katalog enum
6. Strategi indexing
7. Trigger & constraint khusus
8. Strategi penomoran dokumen (`document_sequences`)
9. Seed data
10. Strategi migrasi
11. Catatan untuk developer backend

---

## 1. Konvensi

| Aspek | Konvensi |
|---|---|
| **Schema** | **Satu schema per modul Maven**: `auth`, `platform`, `master`, `stock`, `trip`, `sales`, `notification`, `reporting`. Tidak ada tabel di `public` |
| Penamaan tabel | `snake_case`, plural, **selalu berkualifikasi schema** (mis. `auth.users`, `master.products`) |
| Penamaan kolom | `snake_case` |
| Primary key | `id UUID` (default `gen_random_uuid()` dari `pgcrypto`) |
| Foreign key | nama_tabel_referensi tunggal + `_id` (mis. `outlet_id`, `created_by_user_id`) |
| Timestamp wajib | `created_at TIMESTAMP NOT NULL DEFAULT NOW()`, `updated_at TIMESTAMP NOT NULL DEFAULT NOW()` |
| Soft delete | `deleted_at TIMESTAMP NULL` (default NULL; row aktif = NULL) |
| Currency | Integer Rupiah (no decimal), bigint untuk total agregat |
| Enum | Disimpan sebagai `VARCHAR` dengan CHECK constraint (lebih portable daripada PostgreSQL ENUM type), UPPERCASE_SNAKE_CASE |
| Boolean | `BOOLEAN NOT NULL DEFAULT FALSE` |
| Audit user | Kolom `created_by_user_id` dan `updated_by_user_id` di tabel transaksional. **Tanpa FK** bila tabelnya di modul lain — lihat aturan FK di bawah |
| Indeks | btree default; partial index untuk filtered query; composite untuk lookup multi-kolom |
| Charset | UTF-8 (UTF8) |
| Timezone | `TIMESTAMP` tanpa timezone, isinya **UTC**. Tabel DOKUMEN juga punya `created_tz VARCHAR(64) NOT NULL DEFAULT 'Asia/Jakarta'` — lihat di bawah |

#### `created_tz` pada tabel dokumen (12 Agu 2026)

Menyimpan UTC saja tidak cukup untuk dokumen: yang tercetak di struk adalah jam
dinding perangkat sales, dan tanpa zonanya layar owner memaku tampilan ke WIB —
dokumen dari WITA/WIT meleset 1-2 jam, dan menjelang tengah malam jatuh di TANGGAL
yang salah.

- **Isinya id WILAYAH IANA** (`Asia/Makassar`), bukan offset. `"GMT+7"` DITOLAK meski
  `ZoneId.of()` menerimanya: `Intl.DateTimeFormat` di klien melempar `RangeError`
  atas nilai itu, sehingga baris yang terlanjur tersimpan akan membuat layar gagal
  setiap kali dibuka. Ditegakkan `@ValidTimeZone` (`snack-platform-client`) yang
  mencocokkan ke `ZoneId.getAvailableZoneIds()`.
- **Dikirim KLIEN di body request**, bukan header dan bukan diturunkan dari provinsi
  outlet — walk-in tidak punya outlet sama sekali.
- **9 tabel** (empat tabel refund & saldo kredit dihapus 14 Agu 2026, §3.9): `sales.{quotations, invoices, receipts, foc_transactions,
  activities}`, `trip.{trips, trip_expenses, trip_closures, cargo_shipments}`,
  `stock.{production_batches, stock_opnames, stock_movements}`. Master data (produk,
  outlet, pengguna) TIDAK punya kolom ini: waktunya bukan kejadian lapangan.
- **`DEFAULT` hanya untuk baris seed/SQL polos.** Hibernate selalu menyertakan
  kolomnya saat INSERT, jadi entity yang lupa mengisi tetap mengirim NULL dan ditolak
  `NOT NULL` — dibuktikan `StockRepositoryIT`.
- Dokumen turunan **mewarisi** zona induknya (movement dari batch/opname, invoice dari
  quotation). JANGAN membaca zona server: server berjalan di UTC.

### Foreign key lintas modul: DILARANG (8 Agu 2026)

FK hanya boleh menunjuk tabel **di schema yang sama**. Relasi ke tabel modul lain disimpan
sebagai `UUID` polos tanpa constraint; integritasnya dijaga service lewat interface `-client`.

Alasannya bukan kerapian. Nama schema saja tidak memutus kopling — PostgreSQL dengan senang
hati membuat FK lintas schema. Yang mengunci modul jadi satu deployment adalah
**constraint**-nya, jadi itulah yang dilepas: **61 FK lintas modul** dihapus saat pemisahan.
Setelah itu sebuah modul bisa dipindah ke database atau service tersendiri tanpa membongkar
tabel modul lain.

Harga yang dibayar, sadar: PostgreSQL tidak lagi mencegah baris yatim lintas modul (mis.
menghapus produk yang masih dirujuk `stock.stock_movements`). Pencegahannya pindah ke service
— polanya `CategoryServiceImpl.delete`, yang menolak menghapus kategori yang masih dipakai
produk lewat `existsByCategoryId`.

Ditegakkan **`SchemaBoundaryIT`** (snack-app), yang membaca `pg_constraint` pada skema hasil
migrasi asli. Aturan tanpa penegak akan bocor: satu `REFERENCES` yang lolos tidak terlihat di
review DDL sepanjang 900 baris.

Berlaku juga untuk **VIEW** — dan sejak 10 Agu 2026 sistem ini **tidak punya view agregat
sama sekali**. `receivables` (V004) adalah yang terakhir; ia dibongkar menjadi satu query
native di `ReceivableRepository.summarize` dan berkas migrasinya dihapus. Alasannya bukan
soal benar/salah view, melainkan jumlah tempat: dengan keputusan 8 Agu melarang view lintas
modul, ia tersisa sebagai satu-satunya pengecualian — dan pengecualian tunggal adalah tempat
aturan bisa ditulis dua kali tanpa ada yang menyadarinya. Nama outlet tetap diisi service
lewat `OutletClient`.

Aktifkan extension PostgreSQL:
```sql
CREATE EXTENSION IF NOT EXISTS "pgcrypto";  -- untuk gen_random_uuid()
```

---

## 2. Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    users ||--o{ refresh_tokens : has
    users }o--|| roles : has
    roles ||--o{ role_permissions : grants
    permissions ||--o{ role_permissions : in

    categories ||--o{ products : groups
    price_codes ||--o{ price_code_items : contains
    products ||--o{ price_code_items : priced_in
    price_codes ||--o{ outlets : prices

    routes ||--o{ route_outlets : contains
    outlets ||--o{ route_outlets : belongs
    routes ||--o{ trips : scheduled_in
    users ||--o{ trips : driven_by

    trips ||--o{ trip_van_loadings : has
    trip_van_loadings ||--o{ trip_van_loading_items : has
    products ||--o{ trip_van_loading_items : moves

    trips ||--o{ cargo_shipments : sends
    cargo_shipments ||--o{ cargo_shipment_items : has
    cargo_shipments ||--o{ cargo_pickups : picked_in
    cargo_pickups ||--o{ cargo_pickup_items : received
    cargo_shipments ||--o{ cargo_titip_balances : titipped

    trips ||--o{ activities : visits
    outlets ||--o{ activities : visited
    activities ||--o{ activity_photos : has
    activities ||--o{ activity_stock_returns : has
    activities ||--o{ balance_stock_photos : has
    activities ||--o{ quotations : creates

    quotations ||--o{ quotation_items : has
    quotations ||--o{ quotation_photos : has
    quotations ||--|| invoices : becomes
    invoices ||--o{ invoice_items : has

    receipts ||--o{ receipt_invoice_allocations : allocates
    invoices ||--o{ receipt_invoice_allocations : paid_by
    receipts ||--o{ receipt_evidences : has


    activities ||--o{ foc_transactions : gives
    outlets ||--o{ foc_transactions : received_by
    foc_transactions ||--o{ foc_items : has
    foc_transactions ||--o{ foc_photos : has

    trips ||--o{ trip_expenses : incurs
    trips ||--o{ trip_closures : closed_by

    stock_locations ||--o{ stock_movements : in
    stock_locations ||--o{ stock_balances : holds
    products ||--o{ stock_movements : moves
    products ||--o{ stock_balances : stored

    stock_opnames ||--o{ stock_opname_items : has
    production_batches ||--o{ stock_movements : generates

    users ||--o{ audit_logs : performs
    users ||--o{ notifications : receives
    users ||--o{ bulk_imports : uploads
    users ||--o{ system_settings : updates
```

> **Catatan**: ERD di atas adalah versi tingkat tinggi; relasi minor (mis. audit FK ke `users`) di-elide. Detail FK lengkap ada di DDL §3.

---

## 3. DDL Tabel

Urutan create disusun supaya FK tidak mengalami referensi forward.

### 3.1 Auth & RBAC

```sql
CREATE TABLE roles (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            VARCHAR(50) NOT NULL UNIQUE,        -- OWNER, WAREHOUSE_STAFF, SALES_STAFF
    description     VARCHAR(200),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE permissions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    resource        VARCHAR(50) NOT NULL,               -- outlet, receipt, trip, dst.
    action          VARCHAR(50) NOT NULL,               -- create, update, approve, dst.
    description     VARCHAR(200),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (resource, action)
);

CREATE TABLE role_permissions (
    role_id         UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    permission_id   UUID NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE users (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email           VARCHAR(120) NOT NULL UNIQUE,
    password_hash   VARCHAR(255) NOT NULL,              -- bcrypt
    full_name       VARCHAR(120) NOT NULL,
    phone           VARCHAR(20),
    role_id         UUID NOT NULL REFERENCES roles(id),
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    last_login_at   TIMESTAMP,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMP
);

CREATE INDEX idx_users_role_id ON users(role_id);
CREATE INDEX idx_users_active ON users(is_active) WHERE deleted_at IS NULL;
```

> **Amandemen 16 Juli 2026 — tabel `refresh_tokens` tidak dipakai backend.**
> Refresh token disimpan HANYA di **Redis** (keputusan implementasi FR-AUTH,
> lihat [API_CONTRACT.md §2.5](API_CONTRACT.md)):
> - `auth:refresh:{sha256}` → JSON `{userId, userAgent, ipAddress, createdAt}`, TTL 30 hari
> - `auth:user-refresh:{userId}` → SET hash token aktif (logout revoke-all)
> - `web:session:{sid}` → sesi web opaque (JWT server-side), TTL 30 hari
>
> Kadaluwarsa ditangani TTL Redis — cleanup job §6.3/§7.3 untuk refresh_tokens
> serta `fn_cleanup_expired_tokens` (V005) menjadi no-op untuk tabel ini.
> DDL di bawah tetap dipertahankan di V001 (tabel ada di DB, entity JPA
> `RefreshToken` tetap lolos `ddl-auto=validate`) sebagai cadangan bila
> suatu saat dibutuhkan persistensi/audit token di PostgreSQL.

```sql
CREATE TABLE refresh_tokens (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash      VARCHAR(255) NOT NULL UNIQUE,       -- SHA-256 hash, jangan simpan plain
    expires_at      TIMESTAMP NOT NULL,
    revoked_at      TIMESTAMP,
    user_agent      VARCHAR(255),
    ip_address      VARCHAR(45),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_refresh_tokens_user_id ON refresh_tokens(user_id);
CREATE INDEX idx_refresh_tokens_expires_at ON refresh_tokens(expires_at) WHERE revoked_at IS NULL;

CREATE TABLE idempotency_keys (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    key             VARCHAR(36) NOT NULL UNIQUE,        -- UUID v4 string
    user_id         UUID REFERENCES users(id),
    method          VARCHAR(10) NOT NULL,                -- POST/PUT/PATCH/DELETE
    path            VARCHAR(200) NOT NULL,
    request_hash    VARCHAR(64),                         -- SHA-256 dari request body
    response_status INTEGER NOT NULL,
    response_body   TEXT NOT NULL,                       -- JSON cached
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    expires_at      TIMESTAMP NOT NULL                   -- TTL 24h (created_at + interval '24 hours')
);

CREATE INDEX idx_idempotency_keys_expires_at ON idempotency_keys(expires_at);
```

### 3.2 Document Sequences (Penomoran Dokumen)

```sql
CREATE TABLE document_sequences (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    prefix          VARCHAR(4) NOT NULL,                 -- SI, IN, OR, RF, EX, OP, TR, CG, PB
    year            INTEGER NOT NULL,                    -- yyyy (mis. 2026)
    last_seq        INTEGER NOT NULL DEFAULT 0,
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (prefix, year)
);

CREATE INDEX idx_document_sequences_prefix_year ON document_sequences(prefix, year);
```

### 3.3 Master Data

```sql
CREATE TABLE categories (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            VARCHAR(100) NOT NULL,
    description     TEXT,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMP,
    UNIQUE (name) WHERE deleted_at IS NULL
);

CREATE TABLE products (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sku             VARCHAR(50) NOT NULL UNIQUE,                 -- global, termasuk baris soft-deleted: SKU terhapus tak bisa dipakai ulang
    name            VARCHAR(200) NOT NULL,
    category_id     UUID NOT NULL REFERENCES categories(id),
    base_price      BIGINT NOT NULL CHECK (base_price >= 0),    -- default jika outlet belum di-set
    unit            VARCHAR(20) NOT NULL DEFAULT 'pcs',          -- pcs, kg, dus
    description     TEXT,
    low_stock_threshold INTEGER NOT NULL DEFAULT 0,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMP
);

CREATE INDEX idx_products_category_id ON products(category_id);
CREATE INDEX idx_products_active ON products(is_active) WHERE deleted_at IS NULL;
-- Trigram (extension pg_trgm): search LIKE '%kata%' tak terlayani btree.
CREATE INDEX idx_products_name_trgm ON products USING gin (lower(name) gin_trgm_ops);
CREATE INDEX idx_products_sku_trgm ON products USING gin (lower(sku) gin_trgm_ops);

-- Master provinsi (V001). Dulu `outlets.province` teks bebas, padahal filter daftar
-- outlet membandingkannya PERSIS: satu huruf beda pada input sales menghasilkan daftar
-- kosong yang terbaca sebagai "tidak ada outlet". Data referensi murni — tanpa
-- deleted_at, tanpa CRUD; yang berhenti dipakai cukup di-set is_active = FALSE agar
-- outlet lama tetap punya provinsi yang bisa dibaca.
CREATE TABLE provinces (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code            VARCHAR(2) NOT NULL UNIQUE,          -- kode wilayah BPS, mis. '11' = Aceh
    name            VARCHAR(100) NOT NULL UNIQUE,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_provinces_name_trgm ON provinces USING gin (lower(name) gin_trgm_ops);

-- Daftar harga BERNAMA (API_CONTRACT §4.6). Harga ditetapkan per GOLONGAN
-- pelanggan (grosir/eceran), bukan per toko — model lama (harga per pasangan
-- outlet×produk di `outlet_product_prices`) memaksa owner menyalin angka yang
-- sama ke puluhan outlet, dan menaikkan harga grosir berarti menyunting setiap
-- outlet satu per satu.
CREATE TABLE price_codes (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code        VARCHAR(10) NOT NULL,               -- mis. 'A', 'GROSIR'
    name        VARCHAR(100) NOT NULL,
    description TEXT,
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMP NOT NULL DEFAULT NOW(),
    deleted_at  TIMESTAMP
);

-- Unik antar baris AKTIF saja (pola `categories`): PostgreSQL tak punya partial
-- UNIQUE sebagai table constraint. Kode milik price code terhapus boleh dipakai lagi.
CREATE UNIQUE INDEX uq_price_codes_code_active ON price_codes(lower(code)) WHERE deleted_at IS NULL;
CREATE INDEX idx_price_codes_name_trgm ON price_codes USING gin (lower(name) gin_trgm_ops);

-- SEBAGIAN produk saja. Produk tanpa baris di sini memakai `products.base_price` —
-- tanpa aturan itu, setiap produk baru menciptakan pekerjaan di semua price code
-- sekaligus dan yang terlewat jadi lubang senyap. TIDAK punya dimensi waktu:
-- penjadwalan/riwayat harga di luar cakupan (invoice menyimpan harganya sendiri).
CREATE TABLE price_code_items (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    price_code_id UUID NOT NULL REFERENCES price_codes(id) ON DELETE CASCADE,
    product_id    UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    price         BIGINT NOT NULL CHECK (price >= 0),
    created_at    TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (price_code_id, product_id)
);

CREATE INDEX idx_price_code_items_product ON price_code_items(product_id);

CREATE TABLE outlets (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code            VARCHAR(20) UNIQUE,                  -- nullable, owner bisa assign code custom
    name            VARCHAR(200) NOT NULL,
    address         TEXT NOT NULL,
    city            VARCHAR(100) NOT NULL,
    province_id     UUID NOT NULL REFERENCES provinces(id),
    price_code_id   UUID REFERENCES price_codes(id),     -- nullable: kosong = pakai base_price
    contact_person  VARCHAR(100),
    contact_phone   VARCHAR(20),
    latitude        DECIMAL(10, 7),
    longitude       DECIMAL(10, 7),
    -- PENDING_APPROVAL DICABUT 2 Sep 2026 beserta ketiga kolom `approved_*`; outlet buatan
    -- sales lahir ACTIVE. Alasannya di API_CONTRACT §4.5.
    status          VARCHAR(30) NOT NULL DEFAULT 'ACTIVE'
                    CHECK (status IN ('ACTIVE', 'INACTIVE')),
    created_by_user_id UUID NOT NULL REFERENCES users(id),
    approved_by_user_id UUID REFERENCES users(id),
    approved_at     TIMESTAMP,
    approval_notes  TEXT,                                -- catatan opsional saat approve (API_CONTRACT §4.5)
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMP
);

CREATE INDEX idx_outlets_status ON outlets(status) WHERE deleted_at IS NULL;
CREATE INDEX idx_outlets_city_province ON outlets(province_id, city);
CREATE INDEX idx_outlets_name_trgm ON outlets USING gin (lower(name) gin_trgm_ops);
CREATE INDEX idx_outlets_price_code ON outlets(price_code_id);

CREATE TABLE routes (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            VARCHAR(100) NOT NULL,                       -- "Rute Aceh", "Rute Sumbar"
    description     TEXT,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMP
);

-- Nama rute unik antar baris AKTIF, case-insensitive — sejajar uq_categories_name_active
-- dan uq_price_codes_code_active. Tanpa ini dua "Rute Aceh" bisa hidup berdampingan dan
-- owner tak punya cara membedakannya di dropdown mana pun. Partial (WHERE deleted_at IS
-- NULL) supaya nama rute yang sudah dihapus bisa dipakai lagi.
CREATE UNIQUE INDEX uq_routes_name_active ON routes(lower(name))
    WHERE deleted_at IS NULL;

CREATE TABLE route_outlets (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    route_id        UUID NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
    outlet_id       UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
    sequence_order  INTEGER NOT NULL DEFAULT 0,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (route_id, outlet_id)
);

CREATE INDEX idx_route_outlets_route ON route_outlets(route_id, sequence_order);
```

### 3.4 Stock & Production

```sql
CREATE TABLE stock_locations (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type            VARCHAR(30) NOT NULL
                    CHECK (type IN ('WAREHOUSE', 'VAN', 'CARGO_IN_TRANSIT', 'CARGO_TITIP')),
    name            VARCHAR(100) NOT NULL,                       -- "Gudang Utama", "Van Sales A"
    owner_user_id   UUID REFERENCES users(id),                   -- diisi bila VAN (sales pemilik)
    metadata        JSONB,                                        -- mis. lokasi cargo titip (loket city, no resi)
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_stock_locations_type ON stock_locations(type) WHERE is_active = TRUE;

CREATE TABLE production_batches (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    doc_no          VARCHAR(20) NOT NULL UNIQUE,                 -- PB-MMyy-NNNNNN
    product_id      UUID NOT NULL REFERENCES products(id),
    qty             INTEGER NOT NULL CHECK (qty > 0),
    batch_code      VARCHAR(50) NOT NULL,
    production_date DATE NOT NULL,
    expiry_date     DATE,                                         -- nullable, kalau ada estimasi
    notes           TEXT,
    warehouse_location_id UUID NOT NULL REFERENCES stock_locations(id),
    created_by_user_id UUID NOT NULL REFERENCES users(id),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_production_batches_product ON production_batches(product_id, production_date);

CREATE TABLE stock_movements (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id      UUID NOT NULL REFERENCES products(id),
    from_location_id UUID REFERENCES stock_locations(id),         -- nullable untuk IN dari production
    to_location_id  UUID REFERENCES stock_locations(id),          -- nullable untuk OUT (final loss)
    qty             INTEGER NOT NULL CHECK (qty > 0),
    condition       VARCHAR(20) NOT NULL
                    CHECK (condition IN ('GOOD', 'OBBF', 'SPOILED')),
    movement_type   VARCHAR(20) NOT NULL
                    CHECK (movement_type IN ('IN', 'OUT', 'ADJUSTMENT', 'TRANSFER')),
    ref_type        VARCHAR(30) NOT NULL
                    CHECK (ref_type IN ('PRODUCTION', 'VAN_LOADING', 'CARGO_SHIPMENT',
                                        'CARGO_PICKUP', 'CARGO_TITIP', 'QUOTATION',
                                        'RETURN', 'OPNAME_ADJUSTMENT', 'FOC', 'SWAP',
                                        'ACTIVITY_CANCEL', 'MANUAL')),
    ref_id          UUID,                                         -- FK virtual ke entity ref
    notes           TEXT,
    created_by_user_id UUID NOT NULL REFERENCES users(id),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_stock_movements_product_loc_date ON stock_movements(product_id, to_location_id, created_at);
CREATE INDEX idx_stock_movements_ref ON stock_movements(ref_type, ref_id);

CREATE TABLE stock_balances (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id      UUID NOT NULL REFERENCES products(id),
    location_id     UUID NOT NULL REFERENCES stock_locations(id),
    condition       VARCHAR(20) NOT NULL
                    CHECK (condition IN ('GOOD', 'OBBF', 'SPOILED')),
    qty             INTEGER NOT NULL CHECK (qty >= 0),
    last_movement_at TIMESTAMP,
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (product_id, location_id, condition)
);

CREATE INDEX idx_stock_balances_location ON stock_balances(location_id);
CREATE INDEX idx_stock_balances_low ON stock_balances(product_id, qty) WHERE condition = 'GOOD';

CREATE TABLE stock_opnames (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    doc_no          VARCHAR(20) NOT NULL UNIQUE,                 -- OP-MMyy-NNNNNN
    location_id     UUID NOT NULL REFERENCES stock_locations(id),
    opname_date     DATE NOT NULL DEFAULT CURRENT_DATE,
    trip_id         UUID,                                         -- nullable, diisi jika opname akhir trip van
    notes           TEXT,
    status          VARCHAR(20) NOT NULL DEFAULT 'DRAFT'
                    CHECK (status IN ('DRAFT', 'COMPLETED')),
    created_by_user_id UUID NOT NULL REFERENCES users(id),
    completed_at    TIMESTAMP,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_stock_opnames_location_date ON stock_opnames(location_id, opname_date);

CREATE TABLE stock_opname_items (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    opname_id       UUID NOT NULL REFERENCES stock_opnames(id) ON DELETE CASCADE,
    product_id      UUID NOT NULL REFERENCES products(id),
    condition       VARCHAR(20) NOT NULL
                    CHECK (condition IN ('GOOD', 'OBBF', 'SPOILED')),
    system_qty      INTEGER NOT NULL,                             -- qty di sistem saat opname
    actual_qty      INTEGER NOT NULL,                             -- qty fisik
    discrepancy     INTEGER GENERATED ALWAYS AS (actual_qty - system_qty) STORED,
    notes           TEXT,
    UNIQUE (opname_id, product_id, condition)
);
```

### 3.5 Trip & Cargo

```sql
CREATE TABLE trips (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    route_id        UUID NOT NULL REFERENCES routes(id),
    sales_user_id   UUID NOT NULL REFERENCES users(id),
    van_location_id UUID NOT NULL REFERENCES stock_locations(id),  -- VAN type
    planned_start_date DATE NOT NULL,
    planned_end_date DATE,
    actual_start_at TIMESTAMP,
    actual_end_at   TIMESTAMP,
    status          VARCHAR(20) NOT NULL DEFAULT 'PLANNED'
                    CHECK (status IN ('PLANNED', 'IN_PROGRESS', 'CLOSED')),
    notes           TEXT,
    created_by_user_id UUID NOT NULL REFERENCES users(id),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_trips_sales_status ON trips(sales_user_id, status);
CREATE INDEX idx_trips_route ON trips(route_id);

CREATE TABLE trip_van_loadings (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    trip_id         UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    loaded_at       TIMESTAMP NOT NULL DEFAULT NOW(),
    notes           TEXT,
    created_by_user_id UUID NOT NULL REFERENCES users(id),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_trip_van_loadings_trip ON trip_van_loadings(trip_id);

CREATE TABLE trip_van_loading_items (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    loading_id      UUID NOT NULL REFERENCES trip_van_loadings(id) ON DELETE CASCADE,
    product_id      UUID NOT NULL REFERENCES products(id),
    qty             INTEGER NOT NULL CHECK (qty > 0),
    condition       VARCHAR(20) NOT NULL DEFAULT 'GOOD'
                    CHECK (condition IN ('GOOD', 'OBBF', 'SPOILED')),
    UNIQUE (loading_id, product_id, condition)
);

CREATE TABLE trip_expenses (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    doc_no          VARCHAR(20) NOT NULL UNIQUE,                 -- EX-MMyy-NNNNNN
    trip_id         UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    category        VARCHAR(20) NOT NULL
                    CHECK (category IN ('FUEL', 'FOOD', 'TOLL', 'PARKING',
                                        'LODGING', 'CIGARETTE', 'OTHER')),
    amount          BIGINT NOT NULL CHECK (amount > 0),
    notes           TEXT,
    photo_url       VARCHAR(500),                                 -- bukti foto struk (opsional)
    spent_at        TIMESTAMP NOT NULL DEFAULT NOW(),
    created_by_user_id UUID NOT NULL REFERENCES users(id),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_trip_expenses_trip ON trip_expenses(trip_id, spent_at);

CREATE TABLE trip_closures (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    doc_no          VARCHAR(20) NOT NULL UNIQUE,                 -- TR-MMyy-NNNNNN
    trip_id         UUID NOT NULL UNIQUE REFERENCES trips(id),
    total_sales     BIGINT NOT NULL DEFAULT 0,
    total_cash_collected BIGINT NOT NULL DEFAULT 0,
    total_transfer_collected BIGINT NOT NULL DEFAULT 0,
    total_outstanding_receivable BIGINT NOT NULL DEFAULT 0,
    total_expense   BIGINT NOT NULL DEFAULT 0,
    cash_deposited  BIGINT NOT NULL DEFAULT 0,                   -- yang sales setor ke owner
    notes           TEXT,
    closed_by_user_id UUID NOT NULL REFERENCES users(id),
    closed_at       TIMESTAMP NOT NULL DEFAULT NOW(),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE cargo_shipments (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    doc_no          VARCHAR(20) NOT NULL UNIQUE,                 -- CG-MMyy-NNNNNN
    trip_id         UUID NOT NULL REFERENCES trips(id),
    expedition       VARCHAR(100) NOT NULL,                       -- "Indah Cargo", "JNT", "JNE"
    tracking_no     VARCHAR(100),
    destination_city VARCHAR(100) NOT NULL,
    destination_loket VARCHAR(200),
    shipped_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    estimated_arrival_at TIMESTAMP,
    status          VARCHAR(20) NOT NULL DEFAULT 'IN_TRANSIT'
                    CHECK (status IN ('IN_TRANSIT', 'ARRIVED', 'PICKED_UP', 'CANCELED')),
    notes           TEXT,
    created_by_user_id UUID NOT NULL REFERENCES users(id),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_cargo_shipments_trip_status ON cargo_shipments(trip_id, status);

CREATE TABLE cargo_shipment_items (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    shipment_id     UUID NOT NULL REFERENCES cargo_shipments(id) ON DELETE CASCADE,
    product_id      UUID NOT NULL REFERENCES products(id),
    qty             INTEGER NOT NULL CHECK (qty > 0),
    condition       VARCHAR(20) NOT NULL DEFAULT 'GOOD'
                    CHECK (condition IN ('GOOD', 'OBBF', 'SPOILED'))
);

CREATE TABLE cargo_pickups (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    shipment_id     UUID NOT NULL REFERENCES cargo_shipments(id),
    picked_at       TIMESTAMP NOT NULL DEFAULT NOW(),
    notes           TEXT,
    created_by_user_id UUID NOT NULL REFERENCES users(id)
);

-- Ditambahkan 21 Agu 2026 (V009). Jumlah yang BENAR-BENAR diterima sales, per
-- (produk, kondisi) — bukan per kemasan: kardus yang sudah dibuka di loket tidak lagi
-- punya identitas yang bisa dicocokkan ke baris packing list mana pun.
--
-- Tanpa tabel ini angka terima tidak tersimpan di mana pun. `pickup()` dulu memakai
-- `receivedItems` untuk menggerakkan stok lalu MEMBUANGNYA, sehingga yang tersisa hanya
-- `stock_movements` yang sudah teragregasi — dan selisih kirim-vs-terima, yang sumbernya
-- human error gudang, tak pernah bisa dilaporkan.
CREATE TABLE cargo_pickup_items (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pickup_id   UUID NOT NULL REFERENCES cargo_pickups(id) ON DELETE CASCADE,
    product_id  UUID NOT NULL,                              -- -> master.products (FK lintas modul dilepas)
    condition   VARCHAR(20) NOT NULL DEFAULT 'GOOD'
                CHECK (condition IN ('GOOD', 'OBBF', 'SPOILED')),
    -- qty >= 0, BUKAN > 0 seperti cargo_shipment_items: baris yang dikirim tetapi TIDAK
    -- diterima sama sekali harus tetap punya baris, kalau tidak "0 dari 60" hilang dan
    -- selisih terbesar justru jadi satu-satunya yang tak terlihat.
    qty         INTEGER NOT NULL CHECK (qty >= 0),
    shipped_qty INTEGER NOT NULL DEFAULT 0 CHECK (shipped_qty >= 0),
    -- GENERATED, bukan kolom biasa yang diisi service: dua sumber untuk satu angka pasti
    -- menyimpang suatu hari, dan yang menyimpang diam-diam adalah angka selisih.
    variance    INTEGER GENERATED ALWAYS AS (qty - shipped_qty) STORED
);

CREATE INDEX idx_cargo_pickup_items_pickup ON cargo_pickup_items(pickup_id);

CREATE TABLE cargo_titip_balances (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    shipment_id     UUID NOT NULL REFERENCES cargo_shipments(id),
    product_id      UUID NOT NULL REFERENCES products(id),
    qty             INTEGER NOT NULL CHECK (qty > 0),
    titip_location_id UUID NOT NULL REFERENCES stock_locations(id),  -- type CARGO_TITIP
    titiped_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    picked_at       TIMESTAMP,                                       -- nullable jika belum diambil
    notes           TEXT
);
```

### 3.6 Activity

```sql
CREATE TABLE activities (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    trip_id         UUID NOT NULL REFERENCES trips(id),
    -- WALK_IN tidak punya outlet (pembeli perorangan di depan van), jadi kolom ini
    -- nullable dan dipasangkan dengan `kind` lewat CHECK di bawah — pola yang sama
    -- dengan `is_walk_in`/`outlet_id` di quotations, invoices, dan foc_transactions.
    outlet_id       UUID REFERENCES outlets(id),
    -- Ditambahkan 12 Agu 2026. Walk-in kini JUGA sebuah activity, supaya owner punya
    -- satu lini masa per trip alih-alih dua tempat terpisah (kunjungan outlet di
    -- `activities`, walk-in hanya tersirat dari dokumen ber-`is_walk_in`).
    -- Efek sampingnya menyederhanakan pembatalan: cancel activity mengurus walk-in
    -- juga, jadi tak perlu endpoint void walk-in tersendiri (§3.12.7.1).
    kind            VARCHAR(20) NOT NULL DEFAULT 'OUTLET_VISIT'
                    CHECK (kind IN ('OUTLET_VISIT', 'WALK_IN')),
    -- HASIL kunjungan, dipilih sales saat check-in — ortogonal terhadap `kind`.
    -- Dulu "outlet tutup" direkam dengan check-in lalu cancel; itu keliru, sebab outlet
    -- tutup adalah hasil kunjungan yang SAH sedangkan CANCELED berarti "catatan ini
    -- keliru, tiadakan". CLOSED → langsung COMPLETED, tanpa transaksi apa pun.
    -- Satu outlet boleh punya beberapa activity per trip (tutup saat pergi, buka saat
    -- pulang) — lihat §3.12.7.4b.
    service_type    VARCHAR(20) NOT NULL DEFAULT 'NORMAL'
                    CHECK (service_type IN ('NORMAL', 'CLOSED')),
    check_in_at     TIMESTAMP NOT NULL DEFAULT NOW(),
    check_in_lat    DECIMAL(10, 7),
    check_in_lng    DECIMAL(10, 7),
    completed_at    TIMESTAMP,
    canceled_at     TIMESTAMP,
    cancel_reason   TEXT,
    status          VARCHAR(20) NOT NULL DEFAULT 'STARTED'
                    CHECK (status IN ('STARTED', 'COMPLETED', 'CANCELED')),
    notes           TEXT,
    sales_user_id   UUID NOT NULL REFERENCES users(id),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    CHECK ((kind = 'WALK_IN' AND outlet_id IS NULL)
        OR (kind = 'OUTLET_VISIT' AND outlet_id IS NOT NULL)),
    -- Pembeli perorangan di depan van tidak bisa "tutup".
    CHECK (kind = 'OUTLET_VISIT' OR service_type = 'NORMAL')
);

CREATE INDEX idx_activities_trip_status ON activities(trip_id, status);
CREATE INDEX idx_activities_outlet ON activities(outlet_id, check_in_at);

CREATE TABLE activity_photos (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    activity_id     UUID NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
    photo_url       VARCHAR(500) NOT NULL,
    caption         VARCHAR(200),
    captured_at     TIMESTAMP NOT NULL DEFAULT NOW(),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_activity_photos_activity ON activity_photos(activity_id);

CREATE TABLE activity_stock_returns (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    activity_id     UUID NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
    quotation_id    UUID,                                         -- referensi ke quotation yang di-balance
    product_id      UUID NOT NULL REFERENCES products(id),
    qty_good        INTEGER NOT NULL DEFAULT 0 CHECK (qty_good >= 0),
    qty_obbf        INTEGER NOT NULL DEFAULT 0 CHECK (qty_obbf >= 0),
    qty_spoiled     INTEGER NOT NULL DEFAULT 0 CHECK (qty_spoiled >= 0),
    notes           TEXT,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
    -- CHECK (qty_good + qty_obbf + qty_spoiled > 0) DICABUT 23 Agu 2026.
    --
    -- Service menulis satu baris untuk SETIAP produk di slip, termasuk yang laku HABIS —
    -- barisnya 0/0/0. Constraint lama menolaknya, sehingga setiap balance dengan minimal
    -- satu produk terjual habis gagal seluruhnya: kasus paling lazim di lapangan.
    --
    -- Baris nol memang harus ada: ia pernyataan "sudah dihitung, ternyata habis" — berbeda
    -- dari produk yang tak pernah dihitung, dan pembedaan itulah yang menopang aturan
    -- "yang tak dihitung ditagihkan penuh". Ketiga qty tetap dijaga >= 0 masing-masing.
);

CREATE INDEX idx_activity_stock_returns_activity ON activity_stock_returns(activity_id);
CREATE INDEX idx_activity_stock_returns_quotation ON activity_stock_returns(quotation_id);

-- Foto bukti perhitungan sisa titipan (24 Agu 2026) — OPSIONAL.
--
-- Kuncinya BERPASANGAN (`activity_id`, `quotation_id`), bukan satu id dokumen, dan itu
-- konsekuensi langsung dari bentuk tabel di atasnya: balance stock TIDAK punya baris dokumen
-- sendiri. Satu balance adalah sekumpulan baris `activity_stock_returns` yang dikelompokkan
-- per (kunjungan, slip). Menggantungkan foto pada salah satu baris produknya akan membuat foto
-- rak menempel pada produk yang kebetulan terdaftar pertama, dan ikut hilang bila produk itu
-- kelak dikeluarkan dari perhitungan.
--
-- Tanpa FK ke `quotations`: kolom `quotation_id` di tabel induknya pun tanpa constraint, dan
-- foto tidak boleh punya syarat yang lebih ketat daripada dokumen yang difotonya.
CREATE TABLE balance_stock_photos (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    activity_id     UUID NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
    quotation_id    UUID,
    photo_url       VARCHAR(500) NOT NULL,
    caption         VARCHAR(200),
    captured_at     TIMESTAMP NOT NULL DEFAULT NOW(),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_balance_stock_photos_doc ON balance_stock_photos(activity_id, quotation_id);
```

### 3.7 Sales: Quotation, Invoice, Receipt

```sql
CREATE TABLE quotations (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    doc_no          VARCHAR(20) NOT NULL UNIQUE,                 -- SI-MMyy-NNNNNN
    activity_id     UUID REFERENCES activities(id),               -- nullable jika walk-in
    outlet_id       UUID REFERENCES outlets(id),                  -- nullable jika walk-in (anonim)
    trip_id         UUID NOT NULL REFERENCES trips(id),
    customer_name   VARCHAR(120),                                 -- untuk walk-in (opsional)
    customer_phone  VARCHAR(20),                                  -- untuk walk-in (opsional)
    is_walk_in      BOOLEAN NOT NULL DEFAULT FALSE,
    status          VARCHAR(20) NOT NULL DEFAULT 'PENDING'
                    CHECK (status IN ('PENDING', 'SUCCESS')),
    is_returned     BOOLEAN NOT NULL DEFAULT FALSE,
    subtotal        BIGINT NOT NULL DEFAULT 0,
    notes           TEXT,
    created_by_user_id UUID NOT NULL REFERENCES users(id),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    CONSTRAINT quotations_walk_in_or_outlet
        CHECK ((is_walk_in = TRUE AND outlet_id IS NULL) OR (is_walk_in = FALSE AND outlet_id IS NOT NULL))
);

CREATE INDEX idx_quotations_outlet_status ON quotations(outlet_id, status);
CREATE INDEX idx_quotations_trip ON quotations(trip_id);
CREATE INDEX idx_quotations_activity ON quotations(activity_id);

CREATE TABLE quotation_items (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    quotation_id    UUID NOT NULL REFERENCES quotations(id) ON DELETE CASCADE,
    product_id      UUID NOT NULL REFERENCES products(id),
    qty             INTEGER NOT NULL CHECK (qty > 0),
    unit_price      BIGINT NOT NULL CHECK (unit_price >= 0),     -- snapshot
    subtotal        BIGINT GENERATED ALWAYS AS (qty * unit_price) STORED,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_quotation_items_quotation ON quotation_items(quotation_id);

-- Foto bukti barang yang diserahkan lewat slip (24 Agu 2026) — OPSIONAL.
--
-- Opsional dengan sengaja, berbeda dari `foc_photos` yang wajib: slip adalah dokumen yang SAH
-- tanpa foto, dan mewajibkannya berarti barang yang benar-benar diserahkan tidak tercatat sama
-- sekali hanya karena kamera perangkat bermasalah.
CREATE TABLE quotation_photos (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    quotation_id    UUID NOT NULL REFERENCES quotations(id) ON DELETE CASCADE,
    photo_url       VARCHAR(500) NOT NULL,
    caption         VARCHAR(200),
    captured_at     TIMESTAMP NOT NULL DEFAULT NOW(),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_quotation_photos_quotation ON quotation_photos(quotation_id);

CREATE TABLE invoices (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    doc_no          VARCHAR(20) NOT NULL UNIQUE,                 -- IN-MMyy-NNNNNN
    quotation_id    UUID NOT NULL UNIQUE REFERENCES quotations(id),
    outlet_id       UUID REFERENCES outlets(id),                  -- nullable jika walk-in
    trip_id         UUID NOT NULL REFERENCES trips(id),
    total_amount    BIGINT NOT NULL CHECK (total_amount >= 0),
    paid_amount     BIGINT NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
    status          VARCHAR(20) NOT NULL DEFAULT 'UNPAID'
                    CHECK (status IN ('UNPAID', 'PARTIAL', 'PAID', 'VOID')),
    issued_at       TIMESTAMP NOT NULL DEFAULT NOW(),
    due_date        DATE,                                         -- jatuh tempo (NULL = cash/walk-in)
    notes           TEXT,
    created_by_user_id UUID NOT NULL REFERENCES users(id),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    CHECK (paid_amount <= total_amount)
);

CREATE INDEX idx_invoices_outlet_status ON invoices(outlet_id, status);
CREATE INDEX idx_invoices_trip ON invoices(trip_id);
CREATE INDEX idx_invoices_due_date ON invoices(due_date) WHERE status IN ('UNPAID', 'PARTIAL');

CREATE TABLE invoice_items (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id      UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
    product_id      UUID NOT NULL REFERENCES products(id),
    qty             INTEGER NOT NULL CHECK (qty > 0),
    unit_price      BIGINT NOT NULL CHECK (unit_price >= 0),     -- snapshot
    subtotal        BIGINT GENERATED ALWAYS AS (qty * unit_price) STORED,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_invoice_items_invoice ON invoice_items(invoice_id);

CREATE TABLE receipts (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    doc_no          VARCHAR(20) NOT NULL UNIQUE,                 -- OR-MMyy-NNNNNN
    outlet_id       UUID REFERENCES outlets(id),                  -- nullable jika walk-in
    -- Kunjungan yang menaungi penerimaan ini (J12, 24 Agu 2026). NULLABLE, dan ketiga
    -- keadaannya sah: kuitansi yang dicatat DI DALAM kunjungan mengisinya; yang dicatat
    -- lewat menu pembayaran di luar kunjungan tidak; dan kuitansi KANTOR memang tak pernah
    -- punya trip, apalagi kunjungan. Dipakai layar mobile untuk memajang kembali "apa yang
    -- terjadi di kunjungan itu" — pertanyaan yang tak bisa dijawab `trip_id` saja, sebab
    -- satu trip memuat belasan kunjungan.
    activity_id     UUID REFERENCES activities(id),
    -- NULLABLE sejak 15 Agu 2026: NULL berarti penerimaan ini TIDAK LAHIR DARI TRIP —
    -- outlet mentransfer ke rekening owner dan owner mencatatnya di kantor
    -- (`POST /receipts/office`, API_CONTRACT §8.5a). Kolomnya dulu NOT NULL karena satu-
    -- satunya jalur uang masuk yang terbayang adalah sales menagih di lapangan; selama
    -- ~2 bulan tanpa trip, pembayaran yang benar-benar terjadi tak punya baris yang sah
    -- untuk ditempati, dan invoice-nya tak pernah berpindah ke PARTIAL/PAID.
    --
    -- Rekonsiliasi setoran trip tetap benar TANPA perubahan apa pun: penjumlahannya
    -- menyaring `trip_id IN (…)`, dan baris ber-NULL tak pernah cocok dengan IN mana pun.
    -- Yang justru perlu disesuaikan adalah KPI kas — `sumCashAmount` kini juga menyaring
    -- `trip_id IS NOT NULL`, sebab uang yang diterima owner sendiri tak perlu disetor.
    trip_id         UUID REFERENCES trips(id),
    is_walk_in      BOOLEAN NOT NULL DEFAULT FALSE,
    total_amount    BIGINT NOT NULL CHECK (total_amount > 0),
    cash_amount     BIGINT NOT NULL DEFAULT 0 CHECK (cash_amount >= 0),
    transfer_amount BIGINT NOT NULL DEFAULT 0 CHECK (transfer_amount >= 0),
    transfer_ref    VARCHAR(100),                                 -- nomor ref transfer/QRIS
    notes           TEXT,
    received_by_user_id UUID NOT NULL REFERENCES users(id),
    received_at     TIMESTAMP NOT NULL DEFAULT NOW(),
    -- Ditambahkan 12 Agu 2026. Sebelumnya receipt sama sekali tak punya status: sekali
    -- tertulis ia permanen, sehingga receipt yang SALAH INPUT tidak punya jalan koreksi
    -- mana pun. Memakai refund sebagai gantinya keliru — ia mengarang "pelanggan bayar
    -- lalu kami kembalikan" yang tak pernah terjadi. (Refund sendiri dihapus 14 Agu 2026,
    -- §3.9; VOID kini SATU-SATUNYA jalan koreksi uang masuk.)
    --
    -- VOID bersifat LUNAK: barisnya tidak pernah dihapus. Ini uang; jejak bahwa sebuah
    -- penerimaan pernah dicatat lalu dibatalkan justru bagian yang harus bertahan.
    status          VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
                    CHECK (status IN ('ACTIVE', 'VOID')),
    voided_at       TIMESTAMP,
    voided_by_user_id UUID REFERENCES users(id),
    void_reason     TEXT,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    CHECK (cash_amount + transfer_amount = total_amount),
    CHECK (transfer_amount = 0 OR transfer_ref IS NOT NULL),
    CHECK (status = 'ACTIVE' OR (voided_at IS NOT NULL AND voided_by_user_id IS NOT NULL
        AND void_reason IS NOT NULL))
);

CREATE INDEX idx_receipts_outlet ON receipts(outlet_id, received_at);
CREATE INDEX idx_receipts_trip ON receipts(trip_id);
CREATE INDEX idx_receipts_activity ON receipts(activity_id);

CREATE TABLE receipt_invoice_allocations (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    receipt_id      UUID NOT NULL REFERENCES receipts(id) ON DELETE CASCADE,
    invoice_id      UUID NOT NULL REFERENCES invoices(id),
    allocated_amount BIGINT NOT NULL CHECK (allocated_amount > 0),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (receipt_id, invoice_id)
);

CREATE INDEX idx_receipt_alloc_invoice ON receipt_invoice_allocations(invoice_id);

CREATE TABLE receipt_evidences (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    receipt_id      UUID NOT NULL REFERENCES receipts(id) ON DELETE CASCADE,
    evidence_url    VARCHAR(500) NOT NULL,                       -- foto bukti transfer/QRIS
    evidence_type   VARCHAR(30) NOT NULL DEFAULT 'TRANSFER_PROOF',
    uploaded_at     TIMESTAMP NOT NULL DEFAULT NOW(),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_receipt_evidences_receipt ON receipt_evidences(receipt_id);
```

### 3.8 FOC (Free of Charge)

```sql
CREATE TABLE foc_transactions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    doc_no          VARCHAR(20) NOT NULL UNIQUE,                 -- FC-MMyy-NNNNNN
    activity_id     UUID REFERENCES activities(id),               -- nullable jika walk-in
    outlet_id       UUID REFERENCES outlets(id),                  -- nullable jika walk-in (anonim)
    trip_id         UUID NOT NULL REFERENCES trips(id),
    is_walk_in      BOOLEAN NOT NULL DEFAULT FALSE,
    recipient_name  VARCHAR(120),                                 -- untuk walk-in (opsional)
    recipient_phone VARCHAR(20),                                  -- untuk walk-in (opsional)
    reason          VARCHAR(40) NOT NULL DEFAULT 'OTHER'
                    CHECK (reason IN ('SAMPLE', 'PROMO', 'BONUS', 'COMPLAINT_COMPENSATION', 'OTHER')),
    total_value     BIGINT NOT NULL DEFAULT 0,                    -- nilai informasi (qty × unit_price), bukan revenue
    notes           TEXT,
    given_by_user_id UUID NOT NULL REFERENCES users(id),
    given_at        TIMESTAMP NOT NULL DEFAULT NOW(),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    CONSTRAINT foc_walk_in_or_outlet
        CHECK ((is_walk_in = TRUE AND outlet_id IS NULL) OR (is_walk_in = FALSE AND outlet_id IS NOT NULL))
);

CREATE INDEX idx_foc_transactions_activity ON foc_transactions(activity_id);
CREATE INDEX idx_foc_transactions_outlet ON foc_transactions(outlet_id);
CREATE INDEX idx_foc_transactions_trip ON foc_transactions(trip_id, given_at);

CREATE TABLE foc_items (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    foc_transaction_id UUID NOT NULL REFERENCES foc_transactions(id) ON DELETE CASCADE,
    product_id      UUID NOT NULL REFERENCES products(id),
    qty             INTEGER NOT NULL CHECK (qty > 0),
    unit_price      BIGINT NOT NULL CHECK (unit_price >= 0),     -- snapshot harga (untuk track nilai FOC)
    subtotal        BIGINT GENERATED ALWAYS AS (qty * unit_price) STORED,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_foc_items_foc ON foc_items(foc_transaction_id);

CREATE TABLE foc_photos (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    foc_transaction_id UUID NOT NULL REFERENCES foc_transactions(id) ON DELETE CASCADE,
    photo_url       VARCHAR(500) NOT NULL,
    caption         VARCHAR(200),
    captured_at     TIMESTAMP NOT NULL DEFAULT NOW(),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_foc_photos_foc ON foc_photos(foc_transaction_id);
```

**Catatan business rule (di-handle service layer):**
- Wajib minimal 1 record `foc_photos` per `foc_transactions` (ditegakkan `CheckoutServiceImpl`,
  400 `FOC_PHOTO_REQUIRED`) — satu-satunya tabel foto yang WAJIB. `quotation_photos` dan
  `balance_stock_photos` opsional; alasannya di komentar DDL masing-masing.
- `foc_items.unit_price` diisi SERVER dari `products.base_price` (24 Agu 2026), tidak pernah
  dari body permintaan: nilai FOC adalah angka INFORMASI yang tak pernah ditagihkan ke siapa
  pun, jadi menolak checkout demi selisihnya berarti menahan kunjungan di lapangan tanpa sebab
  yang berarti.
- FOC mengurangi stok van: setiap item generate `stock_movements` OUT dari van (movement_type = OUT, ref_type = baru `FOC`).
- Karena ref_type `FOC` baru, perlu ditambah ke CHECK constraint `stock_movements.ref_type` (lihat §3.4) saat migration.

### 3.9 Refund & Saldo Kredit Outlet — **DIHAPUS (14 Agu 2026)**

Empat tabel dibuang di sini: `refunds`, `refund_items`, `refund_approvals`, dan
`customer_credit_balances`. Alasannya satu rangkaian, bukan empat keputusan terpisah:

1. Refund **dikeluarkan dari cakupan** 12 Agu 2026 — retur penjualan langsung
   diselesaikan lewat **swap** (tukar barang), yang tidak menyentuh uang sama sekali.
2. Sistem ini tidak mengenal deposit / penitipan uang dari outlet.
3. Satu-satunya penulis `customer_credit_balances` adalah approve refund ber-metode
   `CREDIT` (PRD FR-REFUND-02). Dengan (1) dan (2) benar, saldo kredit tak punya jalan
   lahir — ia selamanya nol.

Ketiganya sempat benar sementara tabelnya tetap berdiri sebagai kerangka. Yang membuat
kerangka itu harus dibongkar bukan kebersihan melainkan **angka yang salah**:
`ReceivableRepository` mengurangkan saldo kredit dari piutang, sehingga sebaris data yang
mustahil ada tetap sanggup memperkecil piutang yang dipajang di layar detail outlet.
Skema yang menyimpan keadaan tak tercapai bukan kerangka — ia undangan bagi data yang tak
bisa dijelaskan.

Ikut dicabut bersamaan: izin `refund:create` & `refund:approve` (§8.7),
`NotificationType.REFUND_PENDING` (§3.11.C), `ErrorCode.REFUND_NOT_PENDING`, prefix
dokumen `RF` (§8.4), dan enum `RefundMethod`/`RefundStatus` (§8.2).

**Bila refund kelak kembali:** hidupkan lagi keempat tabel beserta kedua izinnya,
kembalikan kolom `credit_balance`/`net_receivable` pada `ReceivableResponse`, lalu
kembalikan pengurangan kredit di `ReceivableRepository`. Ketiganya harus kembali
bersama-sama — mengembalikan tabelnya saja akan mengulang persis bug di atas.

### 3.10 Receivable

Tidak ada tabel maupun view. Piutang **dihitung** di `ReceivableRepository` (native
query), bukan dibaca dari view `receivables` — view itu dibuang 8 Agu 2026 bersama
larangan view lintas modul, sebab dua tempat berbeda tempat aturan piutang bisa ditulis
berarti yang berikutnya menulis pasti memilih salah satu tanpa tahu yang lain ada.

Bentuk yang dibalas: `outstandingInvoiceCount`, `outstandingAmount`, `oldestDueDate`,
`status` (`PENDING` / `PARTIAL` / `OVERDUE` / `PAID`; ambang overdue 30 hari). Kolom
`creditBalance` & `netReceivable` **dicabut 14 Agu 2026** bersama §3.9 — tanpa saldo
kredit, `netReceivable` selalu sama dengan `outstandingAmount`, dan dua angka yang wajib
sama adalah dua tempat yang bisa berbeda.

### 3.11 Owner Tools (Audit Log, System Settings, Notifications, Bulk Imports)

```sql
-- =================================================================
-- 3.11.A audit_logs
-- Track perubahan entity sensitif (outlet, harga, user, receipt, settings)
-- =================================================================
CREATE TABLE audit_logs (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_type     VARCHAR(50) NOT NULL,                   -- 'outlets', 'price_codes', 'users', 'receipts', 'system_settings', 'products'
    entity_id       UUID NOT NULL,
    action          VARCHAR(20) NOT NULL
                    CHECK (action IN ('CREATE', 'UPDATE', 'DELETE', 'APPROVE', 'REJECT')),
    before_json     JSONB,                                  -- nullable untuk action=CREATE
    after_json      JSONB,                                  -- nullable untuk action=DELETE
    summary         VARCHAR(255),                           -- ringkasan 1-line untuk list view (mis. "price 12000 → 13000")
    user_id         UUID REFERENCES users(id),              -- siapa yang melakukan (NULL untuk system action)
    ip_address      VARCHAR(45),
    user_agent      VARCHAR(255),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_entity ON audit_logs(entity_type, entity_id, created_at DESC);
CREATE INDEX idx_audit_logs_user ON audit_logs(user_id, created_at DESC);
CREATE INDEX idx_audit_logs_action_date ON audit_logs(action, created_at DESC);
CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at);

-- Retention cleanup (cron monthly):
-- DELETE FROM audit_logs WHERE created_at < NOW() - INTERVAL '12 months';

-- =================================================================
-- 3.11.B system_settings
-- Key-value config global, diakses backend (cached) dan editable owner
-- =================================================================
CREATE TABLE system_settings (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    key             VARCHAR(100) NOT NULL UNIQUE,
    value           TEXT NOT NULL,                          -- always TEXT, FE/BE parse by value_type
    value_type      VARCHAR(20) NOT NULL DEFAULT 'STRING'
                    CHECK (value_type IN ('STRING', 'INTEGER', 'BOOLEAN', 'ENUM', 'URL', 'JSON')),
    enum_options    TEXT,                                   -- comma-separated, hanya untuk value_type=ENUM
    description     VARCHAR(500),
    category        VARCHAR(50) NOT NULL DEFAULT 'GENERAL', -- 'UMKM_INFO', 'DEFAULT_VALUES', 'OPERATIONAL'
    is_editable     BOOLEAN NOT NULL DEFAULT TRUE,          -- false untuk read-only (mis. system version)
    updated_by_user_id UUID REFERENCES users(id),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_system_settings_category ON system_settings(category);

-- =================================================================
-- 3.11.C notifications
-- Notifikasi in-app per user, polled by FE
-- =================================================================
CREATE TABLE notifications (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_user_id UUID NOT NULL REFERENCES users(id),
    type            VARCHAR(50) NOT NULL
                    -- 'REFUND_PENDING' dicabut 14 Agu 2026 bersama §3.9.
                    CHECK (type IN ('OUTLET_PENDING', 'LOW_STOCK',
                                    'TRIP_SYNC_ERROR', 'OVERDUE_RECEIVABLE', 'GENERIC')),
    title           VARCHAR(200) NOT NULL,
    body            VARCHAR(500),
    link            VARCHAR(500),                           -- target path/URL untuk navigasi click
    metadata        JSONB,                                  -- extra data (entity_id, dll)
    read_at         TIMESTAMP,                              -- NULL = unread
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_recipient_unread ON notifications(recipient_user_id, read_at, created_at DESC)
    WHERE read_at IS NULL;
CREATE INDEX idx_notifications_recipient_all ON notifications(recipient_user_id, created_at DESC);

-- Retention cleanup (cron monthly):
-- DELETE FROM notifications WHERE created_at < NOW() - INTERVAL '30 days';

-- =================================================================
-- 3.11.D bulk_imports
-- History upload bulk import master data (outlets, products, prices)
-- =================================================================
CREATE TABLE bulk_imports (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    target_entity   VARCHAR(50) NOT NULL
                    CHECK (target_entity IN ('outlets', 'products', 'price_code_items')),
    file_name       VARCHAR(255) NOT NULL,
    file_url        VARCHAR(500),                           -- URL file CSV asli (untuk audit)
    total_rows      INTEGER NOT NULL DEFAULT 0,
    valid_rows      INTEGER NOT NULL DEFAULT 0,
    error_rows      INTEGER NOT NULL DEFAULT 0,
    errors_json     JSONB,                                  -- [{line, reason}, ...]
    status          VARCHAR(20) NOT NULL DEFAULT 'DRAFT'
                    CHECK (status IN ('DRAFT', 'CONFIRMED', 'FAILED', 'CANCELED')),
                                                            -- DRAFT = uploaded+validated, belum confirm
                                                            -- CONFIRMED = sudah commit partial
                                                            -- FAILED = error fatal saat commit
                                                            -- CANCELED = user batal
    confirmed_at    TIMESTAMP,
    created_by_user_id UUID NOT NULL REFERENCES users(id),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_bulk_imports_entity_status ON bulk_imports(target_entity, status, created_at DESC);
CREATE INDEX idx_bulk_imports_user ON bulk_imports(created_by_user_id);
```

### 3.11.E report_exports (UC-O-26, 5 Sep 2026)

Job ekspor laporan. **Berkasnya disimpan BYTEA di baris ini, BUKAN di MinIO** — bucket
berkas bukti sengaja *public-read* dengan URL permanen, dan laporan piutang tidak boleh
punya alamat yang bisa dibuka tanpa sesi. Unduhnya lewat endpoint ber-`@PreAuthorize` yang
juga memeriksa pemilik job.

**`file_content` dan `expires_at` punya tenggat yang BERBEDA dari barisnya.** Byte disapu
setelah 7 hari; barisnya bertahan 90 hari. Menyamakan keduanya merusak salah satu sisi:
riwayat yang lenyap bersama berkasnya membuat owner mengira ekspornya tak pernah dibuat,
sementara memegang bytes selamanya membuat tabel ini tumbuh sebesar seluruh laporan yang
pernah diminta.

```sql
CREATE TABLE report_exports (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    report_type     VARCHAR(30) NOT NULL
                    CHECK (report_type IN ('SALES', 'RECEIVABLE_AGING', 'STOCK',
                                           'OPERATIONAL_ACTIVITY', 'FOC',
                                           'SALES_PERFORMANCE', 'TRIP_CLOSURE')),
    format          VARCHAR(10) NOT NULL CHECK (format IN ('XLSX', 'PDF')),
    status          VARCHAR(20) NOT NULL DEFAULT 'PENDING'
                    CHECK (status IN ('PENDING', 'RUNNING', 'SUCCEEDED', 'FAILED')),
    -- Aging piutang = SALDO: untuk jenis itu date_from diisi SAMA dengan date_to.
    date_from       DATE NOT NULL,
    date_to         DATE NOT NULL,
    filters_json    JSONB,          -- saringan di luar periode; beda-beda per jenis laporan
    row_count       INTEGER,        -- NULL selagi belum selesai; 0 = periode kosong (SAH)
    file_name       VARCHAR(255),
    file_size_bytes INTEGER,
    file_content    BYTEA,          -- NULL setelah disapu cleanup
    error_code      VARCHAR(60),
    error_message   VARCHAR(500),
    started_at      TIMESTAMP,
    finished_at     TIMESTAMP,
    expires_at      TIMESTAMP,
    requested_by_user_id UUID NOT NULL,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_report_exports_status_created ON report_exports(status, created_at);
CREATE INDEX idx_report_exports_user ON report_exports(requested_by_user_id, created_at DESC);
-- Partial: hanya baris yang masih memegang bytes yang perlu disapu.
CREATE INDEX idx_report_exports_expiry ON report_exports(expires_at) WHERE file_content IS NOT NULL;
```

---

## 3.12 Perubahan skema dari pendalaman alur bisnis (Juli 2026)

Bagian ini merangkum perubahan skema yang muncul setelah alur bisnis didalami bersama owner. Semuanya sudah diterapkan ke berkas `initial_<schema>_schema` yang bersangkutan (§10.1) dan entity JPA-nya; database sudah dibuat ulang dan diverifikasi lewat SchemaValidationIT (seluruh entity cocok dengan skema). Blok DDL di bawah adalah ringkasan perubahannya.

### 3.12.1 Packing list per kardus/plastik (van loading, cargo, titip)
Satuan **akuntansi & jual tetap pcs** (`stock_balances`, `stock_movements`, quotation/invoice/receipt/FOC/swap,
opname, ambil titip = agregat pcs). Dokumen **bulk** jadi **packing list**: tiap **kardus/plastik = 1 baris**;
**boleh banyak baris per produk** (isi kardus variatif; identitas kardus TIDAK dilacak di stok). Delta
diterapkan **inline pada CREATE TABLE** saat edit V001 (ALTER di bawah hanya untuk menegaskan perubahannya):

```sql
-- trip_van_loading_items: + packing, + lepas unique per-produk (kini multi-baris/produk)
ALTER TABLE trip_van_loading_items
    ADD COLUMN package_label VARCHAR(50),                      -- opsional, mis. 'Kardus A'
    ADD COLUMN package_type  VARCHAR(20) NOT NULL DEFAULT 'KARDUS'
        CHECK (package_type IN ('KARDUS','PLASTIK','LOOSE')),  -- PLASTIK = "tim"
    ADD COLUMN weight_kg     NUMERIC(10,3),                    -- opsional, berat baris (kg)
    DROP CONSTRAINT trip_van_loading_items_loading_id_product_id_condition_key;

-- cargo_shipment_items: + packing (tak punya unique per-produk → tak perlu drop)
ALTER TABLE cargo_shipment_items
    ADD COLUMN package_label VARCHAR(50),
    ADD COLUMN package_type  VARCHAR(20) NOT NULL DEFAULT 'KARDUS'
        CHECK (package_type IN ('KARDUS','PLASTIK','LOOSE')),
    ADD COLUMN weight_kg     NUMERIC(10,3);

-- cargo_shipments: berat total (tarif ekspedisi)
ALTER TABLE cargo_shipments ADD COLUMN total_weight_kg NUMERIC(10,3);

-- Item titip = stock_titip_items (§3.12.2), sudah membawa kolom packing yang sama.
```
**Efek stok**: van-loading / cargo / titip menghasilkan `StockMovement` **agregat per (product, condition)** —
mis. 2 baris kardus sanjai (100+78) → SATU movement TRANSFER 178 pcs. Baris packing hidup di dokumen bulk,
bukan di ledger stok.

### 3.12.2 Titip barang (parkir stok) — beda dari konsinyasi; tabel generik `stock_titips`
"Titip barang" = parkir stok saat van/cargo penuh, di tempat **arbitrer** (loket/outlet/rumah kenalan), **tidak
dijual**, diambil lagi (**sebagian**, **lintas-trip**). Beda dari **konsinyasi** (`quotations.status='PENDING'`).
**Menggantikan `cargo_titip_balances` (§3.5)** dengan mekanisme generik header+item:

```sql
-- Lokasi titip = stock_locations tipe CARGO_TITIP dibuat ON-DEMAND
--   (name = deskripsi bebas 'Rumah Pak Budi–Medan'; metadata = {kind:'LOKET'|'OUTLET'|'OTHER', ...}).
CREATE TABLE stock_titips (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    trip_id            UUID NOT NULL REFERENCES trips(id),
    source_location_id UUID NOT NULL REFERENCES stock_locations(id),  -- asal: VAN (umum) / CARGO_IN_TRANSIT
    titip_location_id  UUID NOT NULL REFERENCES stock_locations(id),  -- CARGO_TITIP ad-hoc
    created_by_user_id UUID NOT NULL REFERENCES users(id),
    titiped_at         TIMESTAMP NOT NULL DEFAULT NOW(),
    notes              TEXT,
    status             VARCHAR(20) NOT NULL DEFAULT 'OPEN'
                       CHECK (status IN ('OPEN','PICKED_UP')),         -- PICKED_UP saat semua item habis diambil
    created_at         TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE TABLE stock_titip_items (            -- packing list (§3.12.1)
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    titip_id        UUID NOT NULL REFERENCES stock_titips(id) ON DELETE CASCADE,
    package_label   VARCHAR(50),
    package_type    VARCHAR(20) NOT NULL DEFAULT 'KARDUS'
                    CHECK (package_type IN ('KARDUS','PLASTIK','LOOSE')),
    product_id      UUID NOT NULL REFERENCES products(id),
    condition       VARCHAR(20) NOT NULL CHECK (condition IN ('GOOD','OBBF','SPOILED')),
    qty             INTEGER NOT NULL CHECK (qty > 0),                  -- pcs dititip
    picked_qty      INTEGER NOT NULL DEFAULT 0
                    CHECK (picked_qty >= 0 AND picked_qty <= qty),     -- ambil sebagian
    weight_kg       NUMERIC(10,3)
);
CREATE INDEX idx_stock_titips_trip ON stock_titips(trip_id, status);
-- Titip: movement OUT source_location → IN titip_location (ref_type=CARGO_TITIP, ref_id=titip.id), agregat pcs.
-- Ambil: naikkan picked_qty; movement OUT titip_location → IN van (trip berjalan). Sisa (qty−picked_qty)
--        outstanding LINTAS-TRIP; status → PICKED_UP saat semua terambil.
-- DIHAPUS: cargo_titip_balances (§3.5) — digantikan stock_titips(+items).
```

### 3.12.3 Permintaan top-up (sales → warehouse)
```sql
CREATE TABLE topup_requests (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    trip_id         UUID NOT NULL REFERENCES trips(id),
    requested_by_user_id UUID NOT NULL REFERENCES users(id),
    destination     VARCHAR(200),                                -- usulan loket/kota tujuan
    notes           TEXT,
    status          VARCHAR(20) NOT NULL DEFAULT 'PENDING'
                    CHECK (status IN ('PENDING','FULFILLED','PARTIALLY_FULFILLED','REJECTED')),
    reject_reason   TEXT,
    cargo_shipment_id UUID REFERENCES cargo_shipments(id),       -- diisi saat WH memenuhi
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE TABLE topup_request_items (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id      UUID NOT NULL REFERENCES topup_requests(id) ON DELETE CASCADE,
    product_id      UUID NOT NULL REFERENCES products(id),
    qty             INTEGER NOT NULL CHECK (qty > 0)             -- pcs
);
-- Efek: notifikasi type baru TOPUP_PENDING ke warehouse (lihat notifications). WH input tujuan aktual di
-- cargo_shipments (kesepakatan dgn sales). Tidak menggerakkan stok (cargo shipment yang menggerakkan).
```

### 3.12.4 Swap (tukar barang yang sudah tertagih) + ref_type SWAP
Penukaran **1:1 produk yang SAMA** atas barang yang sudah TERTAGIH: X unit kondisi-retur IN van + X `GOOD`
OUT van, **nol uang**, tagihan tak berubah, **foto wajib**.

**Dua sumbernya**: retur penjualan langsung, dan kelebihan retur konsinyasi yang ditolak balance stock
(`RETURN_EXCEEDS_QUOTATION`, J16) karena akan mengurangi tagihan atas uang yang sudah masuk.

**Amandemen 29 Agu 2026** (mencabut J18/J19): `invoice_id` → **`quotation_id`**, `+ notes`, `+ created_tz`.
Yang ditukar selalu barang dari sebuah SLIP, dan quotation adalah dokumen barangnya — invoice hanya dokumen
uangnya, sehingga menunjuknya membuat swap atas slip konsinyasi yang belum menagih mustahil dicatat.
**Tanpa kolom keadaan** (`settled_at` TIDAK ditambahkan): swap tuntas pada saat ia dibuat, dan kolom yang
selalu bernilai sama akan membuat pembacanya mengira ada penukaran menggantung yang tak pernah ada.
```sql
-- stock_movements.ref_type CHECK: TAMBAH 'SWAP'
--   (PRODUCTION, VAN_LOADING, CARGO_SHIPMENT, CARGO_PICKUP, CARGO_TITIP, QUOTATION, RETURN,
--    OPNAME_ADJUSTMENT, FOC, SWAP, MANUAL)
CREATE TABLE swaps (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    quotation_id    UUID NOT NULL REFERENCES quotations(id),     -- slip asal barangnya
    outlet_id       UUID NOT NULL REFERENCES outlets(id),
    trip_id         UUID NOT NULL REFERENCES trips(id),
    activity_id     UUID REFERENCES activities(id),
    notes           TEXT,
    created_tz      VARCHAR(64) NOT NULL DEFAULT 'Asia/Jakarta', -- diwarisi movement-nya
    created_by_user_id UUID NOT NULL REFERENCES users(id),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_swaps_quotation ON swaps(quotation_id);
CREATE INDEX idx_swaps_outlet    ON swaps(outlet_id);
CREATE INDEX idx_swaps_trip      ON swaps(trip_id);
CREATE INDEX idx_swaps_activity  ON swaps(activity_id);
CREATE TABLE swap_items (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    swap_id         UUID NOT NULL REFERENCES swaps(id) ON DELETE CASCADE,
    product_id      UUID NOT NULL REFERENCES products(id),       -- produk yang SAMA di kedua sisi
    qty             INTEGER NOT NULL CHECK (qty > 0),            -- 1:1 (masuk = keluar)
    returned_condition VARCHAR(20) NOT NULL
                    CHECK (returned_condition IN ('GOOD','OBBF','SPOILED'))  -- kondisi barang masuk
);
CREATE TABLE swap_photos (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    swap_id         UUID NOT NULL REFERENCES swaps(id) ON DELETE CASCADE,
    photo_url       VARCHAR(500) NOT NULL
);
-- Efek stok: per item → movement IN (— → van, qty, returned_condition, ref_type=SWAP, ref_id=swap.id) +
--            movement OUT (van → —, qty, GOOD, ref_type=SWAP, ref_id=swap.id). Nol uang, tagihan tetap.
--
-- LOKASI `OUTLET` TIDAK TERSENTUH (keputusan pemilik proyek 30 Agu 2026). Toko tetap memegang jumlah yang
-- sama — yang keluar dan yang masuk sama banyak — jadi saldo lokasi outlet memang tidak boleh bergerak.
-- Melewatkannya lewat sana menuntut sepasang gerakan yang saling meniadakan, dan pada sumber swap yang
-- KEDUA (kelebihan retur konsinyasi) saldonya nol sehingga TRANSFER dari sana ditolak STOCK_INSUFFICIENT.
```

### 3.12.5 Ringkas perubahan enum/kolom
- `stock_movements.ref_type` += `SWAP` → set final: `PRODUCTION, VAN_LOADING, CARGO_SHIPMENT, CARGO_PICKUP,
  CARGO_TITIP, QUOTATION, RETURN, OPNAME_ADJUSTMENT, FOC, SWAP, MANUAL`.
- `notifications.type` += `TOPUP_PENDING`.
- `activities.status` **−`IN_PROGRESS`** → `('STARTED','COMPLETED','CANCELED')` (§3.12.7.4).
- `cargo_shipments.status` **−`ARRIVED`** → `('IN_TRANSIT','PICKED_UP','CANCELED')` (§3.12.7.3).
- `cargo_shipments` += `total_weight_kg`; item bulk (`trip_van_loading_items`, `cargo_shipment_items`,
  `stock_titip_items`) += `package_label`/`package_type`/`weight_kg`; **drop UNIQUE per-produk** di
  `trip_van_loading_items` (kini multi-baris/produk).
- **Tabel baru**: `stock_titips`(+`stock_titip_items`), `topup_requests`(+`topup_request_items`),
  `swaps`(+`swap_items`,+`swap_photos`).
- **Tabel dihapus**: `cargo_titip_balances` → digantikan `stock_titips`(+items) yang generik (titip dari VAN
  atau CARGO_IN_TRANSIT, lokasi ad-hoc, ambil sebagian, lintas-trip).
- **Konsinyasi & titip barang outstanding = lintas-trip** (trip close tidak menutupnya).
- **Total jumlah tabel**: 49 − 1 (`cargo_titip_balances`) + 7 (`stock_titips`, `stock_titip_items`,
  `topup_requests`, `topup_request_items`, `swaps`, `swap_items`, `swap_photos`) = **55 tabel + 1 view**
  setelah amandemen diterapkan.

### 3.12.6 Penegasan model
Menutup ambiguitas yang muncul saat menelusuri alur produksi→jual→tutup-trip:

1. **VAN = satu `stock_locations` per sales** (`type=VAN`, `owner_user_id=sales`), **dipakai ulang lintas
   trip** dan di-nol-kan tiap tutup-trip (bukan dibuat van baru per trip). `trips.van_location_id` menunjuk van
   itu. Konsinyasi OUT di trip N & retur IN di trip N+1 mengenai **lokasi van yang sama**.
2. **Outlet BUKAN `stock_location`.** Penjualan (direct **&** konsinyasi), FOC, dan walk-in → movement
   **OUT van, `to_location_id = NULL`** (`ref_type = QUOTATION` untuk jual, `FOC` untuk FOC): barang keluar dari
   stok sistem (terjual / fisik di tangan outlet). **Stok di outlet TIDAK dilacak di `stock_balances`.**
   Konsinyasi yang **belum laku** dilacak lewat **Quotation `PENDING`** (qty titip), bukan stok. Balance-stock
   retur → movement **IN van, `from_location_id = NULL`** (barang kembali dari outlet).
3. **Titip barang persist lintas-trip.** Lokasi `CARGO_TITIP` tetap berisi sampai diambil; **tutup-trip HANYA
   mengosongkan van**, tidak menyentuh lokasi titip. **Rekonsiliasi total stok** = gudang + van + CARGO_IN_TRANSIT
   + **semua lokasi titip** (+ Quotation PENDING sebagai stok konsinyasi di outlet, di luar stock_balances).
4. **Rekonsiliasi setoran (tutup-trip)**:
   `seharusnya_setor = Σ(receipt.cash_amount, termasuk walk-in) − Σ trip_expenses.amount`.
   Komponen refund **dicabut 14 Agu 2026** (§3.9): tak ada lagi jalur uang keluar di lapangan.
   Transfer (non-tunai) **tidak** masuk setoran tunai. Owner mencocokkan dengan `trip_closures.cash_deposited` fisik.
5. **Aktor tutup-trip** (dua langkah): **Warehouse** menangani sisi STOK — opname van (`stock:opname`) +
   transfer barang layak van→gudang + write-off rusak (van=0). **Owner** menangani sisi UANG & finalisasi —
   `POST /trips/{id}/close` (`trip:close`): verifikasi setoran (`cash_deposited` vs hitung sistem), isi
   `trip_closures`, `trips.status=CLOSED` (`TR`). (Konsisten OWNER_FLOW.md: owner punya `trip:close`.)
6. **Movement dari packing list** diagregasi per `(product, condition)` — bukan satu movement per baris kardus.

### 3.12.7 Penanganan kasus khusus
1. **Invoice `VOID` HANYA via cancel activity — TERPASANG 1 Sep 2026.** `POST /activities/{id}/cancel`
   membalik semua yang dibuat activity itu: quotation → void, **invoice direct → `VOID`**, movement
   penjualan dibalik (stok **IN van** lagi), FOC yang menempel ikut batal. **Tidak ada** endpoint VOID
   invoice manual. `invoices.status` CHECK tetap memuat `VOID`.

   **Empat kolom lahir bersamanya** (disunting langsung di V011/V007, bukan migrasi baru):
   `activity_stock_returns`, `foc_transactions`, dan `swaps` masing-masing mendapat
   `canceled_at` + `cancel_reason` (dijaga CHECK "terisi bersama atau tidak sama sekali", pola yang
   sama dengan `receipts`); `invoices` mendapat `activity_id`; dan `stock_movements.ref_type`
   mendapat nilai `ACTIVITY_CANCEL`.

   Barisnya **DITANDAI, bukan dihapus.** Gerakan stok pembaliknya menunjuk kejadian yang harus tetap
   bisa dibaca kembali; riwayat yang barisnya lenyap membuat opname menemukan selisih tanpa dokumen
   yang menjelaskannya. Nomor dokumennya pun tetap terpakai — `doc_no` deret berurut tanpa lompatan,
   dan mendaur ulang nomor yang pernah dibacakan ke pemilik toko lebih buruk daripada satu nomor yang
   berakhir sebagai dokumen batal.

   **`invoices.activity_id` = kunjungan yang MENERBITKAN tagihan, belum tentu pemilik slipnya.**
   Slip konsinyasi terbit di kunjungan A lalu ditagih saat di-balance di kunjungan B; sesudah itu slip
   konsinyasi dan slip direct sale sama-sama `SUCCESS` ber-`is_returned`, sehingga fakta "siapa yang
   menerbitkan" HILANG. Tanpa kolom ini, pembatalan B hanya bisa MENEBAK tagihan mana yang harus
   di-`VOID` dan mana milik A yang tak boleh disentuh.

   **Swap ikut dibatalkan** (ditambahkan 1 Sep 2026; bagian ini ditulis sebelum §3.13 ada). Sepasang
   gerakannya dibalik dan barisnya ditandai. Ini tidak membatalkan keputusan 29 Agu bahwa swap tuntas
   seketika sehingga tak punya kolom keadaan — `settled_at` dicabut karena menjanjikan keadaan "belum
   tuntas" yang tak pernah ada, sedangkan `canceled_at` mencatat bahwa KUNJUNGAN yang melahirkannya
   dinyatakan keliru, keadaan yang bisa menimpa dokumen apa pun.

   **Balance yang menutup slip kunjungan LAIN membuka slipnya kembali**: `is_returned = false`, dan
   `PENDING` lagi hanya bila tagihannya ber-`activity_id` kunjungan yang dibatalkan.

   **Pembalikan stok bisa DITOLAK.** Bila saldo yang dibutuhkan sudah ditarik gerakan lain →
   **422 `ACTIVITY_CANCEL_STOCK_MOVED`**, seluruh transaksi batal, tak ada baris yang berubah.
   Sengaja menolak alih-alih memaksa lewat `ADJUSTMENT` seperti pickup cargo (§3.12.6): di sana
   menolak berarti kejadian nyata tak bisa dicatat; di sini memaksa berarti mencatat barang yang
   fisiknya tidak kembali ke rak outlet — dan yang menghitung rak itu sales pada balance berikutnya.

   **Perlakuan receipt (direvisi 12 Agu 2026).** Aturan lama berbunyi "bila invoice sudah punya receipt →
   activity tak bisa di-cancel, selesaikan lewat swap/refund". Itu **buntu**: swap mengurus barang dan
   refund (yang kini pun sudah dihapus, §3.9) mengurus pengembalian uang, sehingga receipt yang SALAH
   INPUT tidak punya jalan koreksi mana pun.
   Aturan penggantinya satu kalimat:

   > Cancel mem-void receipt yang alokasinya **HANYA** menyentuh invoice milik activity ini. Bila ada
   > receipt yang juga melunasi invoice lain → **422 `RECEIPT_SPANS_OTHER_INVOICES`**, sebutkan `doc_no`-nya.

   Syarat "hanya" itu bukan kerumitan tambahan — ia justru yang membuat dua kasus terpisah jadi satu
   aturan, karena bentuk datanya sendiri yang membedakan:

   - **Walk-in** (`activities.kind = 'WALK_IN'`) — receipt-nya selalu tepat satu invoice milik activity
     itu, dan wajib lunas. Syaratnya selalu terpenuhi, jadi sales bisa membatalkan sendiri di depan van.
   - **Kunjungan outlet** — pembayaran sengaja berdiri di luar kunjungan (§8.5: boleh sebelum/sesudah
     checkout) dan lazimnya menyapu piutang lama. Syaratnya tidak terpenuhi → tertahan.

   Memotong receipt menurut activity **tidak boleh**: satu receipt bisa melunasi invoice dari beberapa
   kunjungan dan beberapa trip. Membatalkan sepotong akan menyisakan `total_amount` yang lebih besar
   daripada jumlah alokasinya — uang yang fisiknya ada tapi tidak tercatat menempel ke mana pun.

1a. **Void receipt = `POST /receipts/{id}/void`, wewenang OWNER** (`receipt:void`), alasan **wajib**.
   Membalik **SELURUH** alokasinya dalam satu transaksi: tiap `invoices.paid_amount` dikurangi
   `allocated_amount`, lalu status dihitung ulang dari nilai barunya — `0` → `UNPAID`,
   `0 < paid < total` → `PARTIAL`, `= total` → `PAID`. Karena yang dibalik seluruhnya, tidak ada uang
   mengambang; pembayaran multi-invoice justru rapi dibatalkan lewat jalur ini.

   Owner-only mengikuti pemisahan yang sama seperti `topup:create` vs `topup:fulfill` (yang mengajukan bukan yang memutuskan):
   membatalkan penerimaan uang sama sensitifnya dengan mengembalikan uang. Void receipt **tidak
   menggerakkan stok**, jadi penyalahgunaannya tak tertangkap opname van; dan rekonsiliasi setoran pun
   buta terhadapnya, sebab setoran-seharusnya ikut turun sebesar receipt yang di-void. Baris `receipts`
   dan alokasinya **tetap disimpan** — yang berubah hanya `status`.
2. ~~**Outlet reject**~~ — **DICABUT 2 Sep 2026** bersama seluruh alur persetujuan outlet
   + alasan di `approval_notes`. Simetris dengan `/approve`.
3. **Cargo TANPA `ARRIVED`**: `cargo_shipments.status` CHECK → **`('IN_TRANSIT','PICKED_UP','CANCELED')`**
   (buang `ARRIVED`). Sales langsung Pickup saat tiba di loket (IN_TRANSIT → PICKED_UP; sisa → titip via
   `stock_titips`). Kedatangan dipantau di luar sistem (resi ekspedisi).
4. **Activity TANPA `IN_PROGRESS`**: `activities.status` CHECK → **`('STARTED','COMPLETED','CANCELED')`**
   (buang `IN_PROGRESS`). Checkout menyelesaikan (`COMPLETED`); cancel → `CANCELED` (rollback penuh).

   **Kenapa dibuang** (alasannya tak pernah ditulis saat keputusannya diambil 19 Jul; direkam di sini
   12 Agu 2026). PDD §7.2 mendefinisikan transisinya `STARTED → IN_PROGRESS : pertama kali transact`,
   jadi `IN_PROGRESS` hanya berarti "activity ini sudah punya minimal satu transaksi" — **fakta turunan**
   yang bisa dijawab dengan menanyakan apakah ada quotation/retur/FOC yang menunjuknya. Menyimpannya
   sebagai kolom berarti: (a) dua sumber kebenaran untuk satu fakta, dan di jalur offline quotation bisa
   tersinkron lebih dulu sementara pemutakhiran statusnya gagal — activity berkata `STARTED` padahal
   quotation-nya sudah ada; (b) satu tulisan tambahan pada tiap transaksi pertama, yaitu satu operasi lagi
   yang bisa gagal terpisah di outbox; (c) **tidak satu pun keputusan bergantung padanya** — pre-condition
   UC-14 di PDD sendiri berbunyi "`STARTED` **atau** `IN_PROGRESS`", dua status yang selalu diperlakukan
   sama persis, dan cancel maupun checkout bekerja identik dari keduanya. Status yang tak pernah mengubah
   keputusan apa pun tetap harus dijaga konsisten, tanpa memberi imbalan apa-apa.

4a. **Walk-in JUGA sebuah activity** (12 Agu 2026): `activities.kind ∈ ('OUTLET_VISIT','WALK_IN')`,
   `outlet_id` jadi nullable dan dipasangkan dengannya lewat CHECK. Owner mendapat satu lini masa per trip
   — sebelumnya `GET /activities` mewajibkan `outletId` sehingga "sales ini hari ini mengerjakan apa"
   mustahil dijawab dalam satu daftar, dan walk-in hanya tersirat dari dokumen ber-`is_walk_in`.
   Activity walk-in dibuat lewat **`POST /activities` ber-`kind = WALK_IN`** (26 Agu 2026; sebelumnya
   dijanjikan "implisit dari `POST /walk-in-sales`", dan endpoint itu **dicabut** — penjualan di van
   memakai rantai dokumen yang sama dengan kunjungan outlet). Langsung `STARTED` lalu `COMPLETED` saat
   checkout. **Foto bukti opsional untuk kedua `kind`** — walk-in di depan
   van tak punya outlet untuk difoto, dan memaksakannya pada kunjungan outlet pun menghalangi penjualan
   di tempat bersinyal buruk (revisi FR-ACT-01b).

4b. **`service_type` = hasil kunjungan, dipilih saat check-in** (12 Agu 2026):
   `activities.service_type ∈ ('NORMAL','CLOSED')`, ortogonal terhadap `kind`, dan wajib `NORMAL` bila
   `kind = 'WALK_IN'` (pembeli perorangan tak bisa "tutup").

   **Kenapa bukan cancel.** Alur lama untuk outlet tutup adalah check-in lalu cancel. Itu keliru:
   outlet tutup adalah **hasil kunjungan yang sah dan benar-benar terjadi**, sedangkan `CANCELED`
   bermakna "catatan ini keliru, tiadakan". Menyatukan keduanya membuat satu status memikul dua arti,
   dan owner tak bisa membedakan sales yang mendatangi outlet tertutup dari sales yang salah input lalu
   membatalkan. Sekarang `cancel` **murni** untuk pembatalan; hasil kunjungan punya kolomnya sendiri.

   `CLOSED` → activity langsung `COMPLETED` (tak ada yang perlu di-checkout) dan **tidak boleh punya
   transaksi apa pun** — tanpa quotation, retur, FOC, maupun receipt.

   **Satu outlet boleh punya beberapa activity dalam satu trip.** Kasus yang lazim: tutup saat jalan
   pergi, buka saat jalan pulang → dua baris, `CLOSED` lalu `NORMAL`, dan itulah gambaran yang benar
   tentang hari itu (FR-ACT-04). **Konsekuensi untuk metrik:** "berapa outlet dikunjungi" WAJIB dihitung
   `COUNT(DISTINCT outlet_id)` yang punya minimal satu activity `NORMAL` + `COMPLETED` — bukan
   `COUNT(*)` baris activity, yang akan menghitung outlet itu dua kali.
5. ~~**Refund CASH = tunai di tempat**~~ — **DICABUT 14 Agu 2026** (§3.9). Tak ada lagi jalur uang keluar
   di lapangan sama sekali: retur diselesaikan lewat **swap** (barang ditukar barang), dan penerimaan uang
   yang salah dicatat dibatalkan lewat **void receipt** (§3.12.7.1a). Rumus setoran karenanya menyusut
   menjadi `Σ tunai − Σ expense`.

---

## 4. Kamus Data (Highlight)

Kamus data lengkap per tabel sudah tertanam di DDL §3 (komentar inline & constraint). Berikut highlight kolom kritis lintas tabel:

| Kolom | Tipe | Penjelasan |
|---|---|---|
| `*.id` | UUID | Primary key universal, default `gen_random_uuid()` |
| `*.doc_no` | VARCHAR(20) | Nomor dokumen `[PREFIX]-{MMyy}-{6DIGIT}` di-generate `DocumentNumberService` |
| `*.created_at`, `*.updated_at` | TIMESTAMP | Audit waktu, default `NOW()`, di-update via trigger atau JPA `@PreUpdate` |
| `*.deleted_at` | TIMESTAMP NULL | Soft delete; query default `WHERE deleted_at IS NULL` |
| `*.created_by_user_id` | UUID | Audit user, FK ke `users.id` |
| `condition` di stock tables | VARCHAR | Selalu `GOOD` / `OBBF` / `SPOILED` |
| `is_walk_in` di sales tables | BOOLEAN | TRUE bila walk-in customer (outlet_id NULL) |
| `qty_*` di `activity_stock_returns` | INTEGER | 3 kolom paralel: `qty_good`, `qty_obbf`, `qty_spoiled` |
| `customer_name`, `customer_phone` di `quotations` | VARCHAR NULL | Opsional, hanya diisi untuk walk-in |

---

## 5. Enum Catalog

| Enum | Nilai |
|---|---|
| `UserRoleName` | OWNER, WAREHOUSE_STAFF, SALES_STAFF |
| `OutletStatus` | ACTIVE, INACTIVE |
| `TripStatus` | PLANNED, IN_PROGRESS, CLOSED |
| `ActivityStatus` | STARTED, COMPLETED, CANCELED |
| `ActivityKind` | OUTLET_VISIT, WALK_IN |
| `ActivityServiceType` | NORMAL, CLOSED |
| `ReceiptStatus` | ACTIVE, VOID |
| `QuotationStatus` | PENDING, SUCCESS |
| `InvoiceStatus` | UNPAID, PARTIAL, PAID, VOID |
| `PaymentComponent` | CASH, TRANSFER (kombinasi dalam 1 receipt) |
| `StockMovementType` | IN, OUT, ADJUSTMENT, TRANSFER |
| `StockMovementRef` | PRODUCTION, VAN_LOADING, CARGO_SHIPMENT, CARGO_PICKUP, CARGO_TITIP, QUOTATION, RETURN, OPNAME_ADJUSTMENT, FOC, SWAP, ACTIVITY_CANCEL, MANUAL |
| `FocReason` | SAMPLE, PROMO, BONUS, COMPLAINT_COMPENSATION, OTHER |
| `AuditAction` | CREATE, UPDATE, DELETE, APPROVE, REJECT |
| `NotificationType` | OUTLET_PENDING, LOW_STOCK, TRIP_SYNC_ERROR, OVERDUE_RECEIVABLE, TOPUP_PENDING, GENERIC *(REFUND_PENDING dicabut 14 Agu 2026)* |
| `SettingValueType` | STRING, INTEGER, BOOLEAN, ENUM, URL, JSON |
| `SettingCategory` | UMKM_INFO, DEFAULT_VALUES, OPERATIONAL, GENERAL |
| `BulkImportStatus` | DRAFT, CONFIRMED, FAILED, CANCELED |
| `BulkImportEntity` | outlets, products, price_code_items |
| `StockCondition` | GOOD, OBBF, SPOILED |
| `StockLocationType` | WAREHOUSE, VAN, CARGO_IN_TRANSIT, CARGO_TITIP |
| `ExpenseCategory` | FUEL, FOOD, TOLL, PARKING, LODGING, CIGARETTE, OTHER |
| `ReceivableStatus` (computed) | PENDING, PARTIAL, PAID, OVERDUE |
| `CargoShipmentStatus` | IN_TRANSIT, ARRIVED, PICKED_UP, CANCELED |
| `OpnameStatus` | DRAFT, COMPLETED |

> **Catatan:** Enum disimpan sebagai `VARCHAR` + `CHECK` constraint (bukan PostgreSQL ENUM type) untuk portability dan kemudahan migration menambah nilai baru.

---

## 6. Strategi Indexing

### 6.1 Index Default (sudah di DDL)
- Semua `id` primary key (btree).
- Semua FK punya index implisit jika di-define dengan `REFERENCES` (tergantung tool migration; explisit lebih aman).

### 6.2 Index Tambahan (sudah di DDL)
- **Lookup auth**: `users.email` (unique), `refresh_tokens.token_hash` (unique), `idempotency_keys.key` (unique)
- **Doc generation**: `document_sequences (prefix, year)` unique
- **Dashboard query**:
  - `stock_movements (product_id, to_location_id, created_at)` untuk agregasi
  - `invoices (outlet_id, status)` untuk daftar outstanding
  - `invoices (due_date)` partial untuk overdue check
  - `quotations (outlet_id, status)` untuk balance stock lookup
  - `quotations (trip_id)` untuk dashboard sales
  - `trips (sales_user_id, status)` untuk "trip aktif saya"
- **Stock balance**: `stock_balances (product_id, location_id, condition)` unique sebagai PK alternatif
- **Activity lookup**: `activities (trip_id, status)`, `activities (outlet_id, check_in_at)`

### 6.3 Cleanup / Vacuum
- `idempotency_keys` punya `expires_at` — schedule cron daily: `DELETE FROM idempotency_keys WHERE expires_at < NOW()`.
- ~~`refresh_tokens` revoked: `DELETE FROM refresh_tokens WHERE revoked_at IS NOT NULL AND revoked_at < NOW() - INTERVAL '7 days'`.~~
  **Amandemen 16 Jul 2026:** tidak relevan — refresh token di Redis dengan TTL otomatis (§3.1), tabel `refresh_tokens` selalu kosong.

---

## 7. Trigger & Constraint Khusus

### 7.1 Trigger `updated_at` Auto-Update

```sql
CREATE OR REPLACE FUNCTION trg_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply ke semua tabel yang punya updated_at:
CREATE TRIGGER set_updated_at BEFORE UPDATE ON users
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
-- (ulangi untuk: outlets, products, categories, routes, trips, activities,
--  quotations, invoices, receipts, stock_balances, cargo_shipments, dll.)
```

### 7.2 Constraint Domain Khusus (di-handle service layer)

1. **Total invoice = sum(invoice_items.subtotal)** — divalidasi di `InvoiceService` saat create.
2. **Sum allocated per receipt = receipt.total_amount** — divalidasi di `ReceiptService`.
3. **Stock balance non-negative** — sebelum movement OUT, service cek `stock_balances.qty >= movement.qty`; return error 422 kalau insufficient.
4. **Walk-in sale full payment** — di `WalkInSaleService`: `cash_amount + transfer_amount = invoice_total`; bila `transfer_amount > 0` minimal 1 record `receipt_evidences`.
5. ~~**Refund hanya untuk invoice yang sudah pernah dibayar (PARTIAL/PAID)**~~ — aturan ini **hilang** bersama penghapusan refund 14 Agu 2026 (§3.9).

### 7.3 Cleanup Schedule (cron)

```sql
-- Setiap hari jam 02:00 (via Spring @Scheduled atau pg_cron):
DELETE FROM idempotency_keys WHERE expires_at < NOW();
-- DELETE refresh_tokens: TIDAK relevan sejak 16 Jul 2026 — refresh token
-- di Redis dengan TTL otomatis (§3.1); tabel refresh_tokens selalu kosong.
```

---

## 8. Document Numbering Strategy

### 8.1 Format
`[PREFIX]-{MMyy}-{6DIGIT_SEQUENCE}`

Contoh: `SI-0526-000001` = Quotation pertama bulan Mei 2026.

### 8.2 Prefix per Dokumen

| Prefix | Dokumen | Tabel |
|---|---|---|
| `SI` | Quotation (Sales Invoice / Surat Jalan) | `quotations` |
| `IN` | Invoice | `invoices` |
| `OR` | Receipt (Official Receipt) | `receipts` |
| `EX` | Trip Expense | `trip_expenses` |
| `OP` | Stock Opname | `stock_opnames` |
| `TR` | Trip Closure | `trip_closures` |
| `CG` | Cargo Shipment | `cargo_shipments` |
| `PB` | Production Batch | `production_batches` |
| `FC` | FOC (Free of Charge) | `foc_transactions` |

### 8.3 Implementasi Backend (Spring Boot)

```java
@Service
@RequiredArgsConstructor
public class DocumentNumberService {

    private final DocumentSequenceRepository repo;

    @Transactional
    public String next(String prefix) {
        LocalDate today = LocalDate.now();
        int year = today.getYear();
        String mmYY = String.format("%02d%02d", today.getMonthValue(), year % 100);

        // SELECT ... FOR UPDATE lock-in row
        DocumentSequence seq = repo.findByPrefixAndYearForUpdate(prefix, year)
            .orElseGet(() -> {
                DocumentSequence s = new DocumentSequence();
                s.setPrefix(prefix);
                s.setYear(year);
                s.setLastSeq(0);
                return repo.save(s);
            });

        int nextSeq = seq.getLastSeq() + 1;
        seq.setLastSeq(nextSeq);
        repo.save(seq);

        return String.format("%s-%s-%06d", prefix, mmYY, nextSeq);
    }
}
```

```java
public interface DocumentSequenceRepository extends JpaRepository<DocumentSequence, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT s FROM DocumentSequence s WHERE s.prefix = :prefix AND s.year = :year")
    Optional<DocumentSequence> findByPrefixAndYearForUpdate(@Param("prefix") String prefix, @Param("year") int year);
}
```

### 8.4 Reset per Tahun

- `last_seq` reset otomatis karena unique key `(prefix, year)`. Saat tahun baru, lookup return empty → service create row baru dengan `last_seq=0`.
- Tidak ada job khusus untuk reset (tanpa effort manual).

### 8.5 Concurrency Safety

- `SELECT ... FOR UPDATE` blokir row sampai transaksi selesai → tidak ada race condition.
- Transaksi `next(prefix)` harus same-transaction dengan create dokumen utama; bila rollback, sequence juga rollback (tidak ada gap permanen, tapi bisa ada gap sementara saat heavy contention — acceptable).
- Alternatif: PostgreSQL sequence `CREATE SEQUENCE seq_SI_2026 START 1` per (prefix, year), tapi pengelolaan lifecycle (drop saat tahun ganti, dll) lebih repot — pilih `document_sequences` table-based.

---

## 9. Seed Data

Seed dipecah per schema (`V003__seed_initial_auth_data.sql`, `V006__seed_initial_master_data.sql`, dst.):

```sql
-- 9.1 Roles & Permissions
INSERT INTO roles (id, name, description) VALUES
  (gen_random_uuid(), 'OWNER', 'Pemilik UMKM, full access'),
  (gen_random_uuid(), 'WAREHOUSE_STAFF', 'Staf gudang'),
  (gen_random_uuid(), 'SALES_STAFF', 'Staf penjualan lapangan');

INSERT INTO permissions (resource, action, description) VALUES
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
  ('stock', 'movement', 'Catat stock movement'),
  ('stock', 'opname', 'Stock opname'),
  ('stock', 'view', 'Lihat stok, mutasi & balance'),   -- ditambah §5 (18 Jul 2026): guard semua GET stock
  ('trip', 'create', 'Membuat trip'),
  ('trip', 'close', 'Tutup trip'),
  ('activity', 'create', 'Memulai activity'),
  ('activity', 'cancel', 'Cancel activity'),
  ('quotation', 'create', 'Membuat quotation'),
  ('balance_stock', 'create', 'Catat balance stock & generate invoice'),
  -- Ditambahkan 23 Agu 2026 bersama GET /balance-stock (§9.1a). Keluarga izinnya SENDIRI,
  -- bukan menumpang `invoice:read`: menumpang membuat pencabutan akses balance kelak
  -- mustahil tanpa ikut mencabut akses invoice.
  ('balance_stock', 'read', 'Melihat balance stock yang sudah tercatat'),
  ('receipt', 'create', 'Catat pembayaran'),
  -- ('refund','create') & ('refund','approve') DICABUT 14 Agu 2026 (§3.9).
  -- ('walk_in_sale','create') DICABUT 26 Agu 2026, alasan yang sama: endpoint yang
  -- dijaganya (`POST /walk-in-sales`) tak jadi dibuat. Penjualan walk-in adalah kunjungan
  -- ber-`kind = WALK_IN` yang memakai `activity:create`, `quotation:create`, dan
  -- `receipt:create` yang sudah dipegang sales.
  ('expense', 'create', 'Catat expense trip'),
  ('dashboard', 'view_owner', 'Lihat owner dashboard'),
  ('dashboard', 'view_warehouse', 'Lihat warehouse dashboard'),
  ('dashboard', 'view_sales', 'Lihat sales dashboard'),
  ('forecast', 'view', 'Lihat forecasting'),
  ('user', 'manage', 'Manage user');

-- Map permissions ke role (owner = semua):
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p WHERE r.name = 'OWNER';

-- WAREHOUSE_STAFF: koreksi PRD FR-MD-04 — action approve (outlet) dan
-- delete (product/outlet) hanya untuk OWNER.
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.name = 'WAREHOUSE_STAFF'
  AND (p.resource IN ('stock', 'product', 'outlet') OR p.action IN ('view_warehouse', 'read'))
  AND p.action NOT IN ('approve', 'delete');

-- SALES_STAFF: alur penjualan lapangan (izin refund sudah tidak ada, §3.9);
-- koreksi API_CONTRACT §4.5 / FR-MD-04 — sales BOLEH outlet:create
-- (outlet buatannya lahir ACTIVE — persetujuan dicabut 2 Sep 2026).
-- Efek klausa action IN ('read'): warehouse & sales otomatis punya
-- route:read (mutasi route tetap hanya OWNER).
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.name = 'SALES_STAFF'
  AND (p.resource IN ('activity', 'quotation', 'balance_stock', 'receipt', 'expense')
       OR p.action IN ('view_sales', 'read')
       OR (p.resource = 'outlet' AND p.action = 'create'))
  AND p.action <> 'approve';

-- ---------------------------------------------------------------------------
-- Katalog di atas adalah IZIN ANGKATAN PERTAMA. Keluarga izin yang lahir belakangan —
-- `category:*`, `price:*`, `user:manage` turunannya, `topup:*`, `cargo:*`, `titip:*`,
-- `trip:read_own`, `receipt:create_office`, `receipt:void`, `performance:view` — hidup
-- di `db-migration/V003__seed_initial_auth_data.sql`, dan **V003 itulah sumber
-- kebenarannya**. Blok ini sengaja tidak menyalinnya ulang: dua salinan katalog izin
-- pasti menyimpang, dan yang menyimpang diam-diam adalah daftar siapa boleh apa.
--
-- DUA aturan yang mengikat saat menambah izin baru di V003, keduanya sudah pernah
-- menggigit:
--   1. **Action `read` ikut tersapu ke gudang & sales.** Blok WAREHOUSE_STAFF dan
--      SALES_STAFF di atas menyaring `p.action IN (…, 'read')`, jadi izin baru
--      ber-action `read` terbagi ke dua peran itu TANPA disebut di mana pun. Izin yang
--      lingkupnya harus menyempit memakai action **`read_own`**.
--   2. **`read_own` menandai penyaringan yang dilakukan SERVICE, bukan klien.** Pemegang
--      izin itu dipaksa tersaring ke miliknya sendiri lewat identitas dari TOKEN; query
--      param seperti `tripId` boleh menyempitkan, tak pernah melebarkan.
--
-- Contoh terakhir (21 Agu 2026): `cargo:read` DICABUT dari SALES_STAFF dan diganti
-- `cargo:read_own`. `GET /cargo/shipments` tidak menyaring per-pemilik, sehingga sales
-- yang memanggilnya tanpa `tripId` menerima kiriman SELURUH sales — dan sejak respons
-- daftarnya ikut membawa `pickupNotes` serta selisih terima (`cargo_pickup_items`), yang
-- bocor bukan lagi sekadar nomor resi. Jumlah izin SALES_STAFF tidak berubah (tukar
-- satu-satu), dan itu yang dijaga `packages/mock/src/roles.test.ts`.
-- ---------------------------------------------------------------------------

-- 9.2 Users (1 per role; password = bcrypt("password123"))
INSERT INTO users (email, password_hash, full_name, role_id)
VALUES
  ('owner@anekasnack.com', '$2a$10$...', 'Bapak Hasan', (SELECT id FROM roles WHERE name='OWNER')),
  ('warehouse@anekasnack.com', '$2a$10$...', 'Mas Andi', (SELECT id FROM roles WHERE name='WAREHOUSE_STAFF')),
  ('sales@anekasnack.com', '$2a$10$...', 'Uda Budi', (SELECT id FROM roles WHERE name='SALES_STAFF'));

-- 9.3 Stock locations
INSERT INTO stock_locations (type, name) VALUES
  ('WAREHOUSE', 'Gudang Utama Padang Panjang'),
  ('VAN', 'Van Sales A');

-- 9.4 Categories & Products
INSERT INTO categories (name) VALUES ('Keripik'), ('Karak Kaliang'), ('Rendang Kering');
INSERT INTO products (sku, name, category_id, base_price, low_stock_threshold) VALUES
  ('KSB-100G', 'Keripik Sanjai Balado 100g', (SELECT id FROM categories WHERE name='Keripik'), 12000, 50),
  ('KKL-100G', 'Karak Kaliang 100g', (SELECT id FROM categories WHERE name='Karak Kaliang'), 10000, 30),
  ('RDK-100G', 'Rendang Kering 100g', (SELECT id FROM categories WHERE name='Rendang Kering'), 25000, 20);

-- 9.5 Routes & Outlets
-- Rute kedua SENGAJA tanpa outlet dan tanpa trip: penyusun urutan dalam keadaan kosong
-- dan jalur hapus yang BERHASIL jadi bisa dilihat tanpa menyiapkan data lebih dulu —
-- Rute Aceh selalu ditolak selama trip V010 masih berjalan di sana.
INSERT INTO routes (name, description) VALUES
  ('Rute Aceh', 'Sumbar - Sumut - Aceh, ~14 hari'),
  ('Rute Sumbar', 'Padang - Bukittinggi - Payakumbuh, ~5 hari');

INSERT INTO outlets (name, address, city, province, status, created_by_user_id, approved_at, approved_by_user_id)
SELECT 'Toko Sumber Rejeki', 'Jl. Cut Nyak Dien No. 12', 'Banda Aceh', 'Aceh', 'ACTIVE', u.id, NOW(), u.id
FROM users u WHERE u.email='owner@anekasnack.com';
-- (repeat untuk 5 outlet dummy)

-- 9.6 Outlet-product prices (5 outlet × 3 produk)
-- Generate via script atau seed manual.

-- 9.7 Document sequences (kosong, akan auto-create saat dokumen pertama dibuat)

-- 9.8 System Settings — default config UMKM (Owner Tools)
INSERT INTO system_settings (key, value, value_type, category, description) VALUES
  ('umkm_name',                       'Aneka Snack Minang',
    'STRING',  'UMKM_INFO',
    'Nama UMKM, dipakai header struk thermal & laporan PDF'),
  ('umkm_address',                    'Jl. Sudirman 10, Padang Panjang',
    'STRING',  'UMKM_INFO',
    'Alamat UMKM untuk struk thermal'),
  ('umkm_phone',                      '+62 752 12345',
    'STRING',  'UMKM_INFO',
    'Nomor telepon UMKM untuk struk thermal'),
  ('umkm_logo_url',                   '',
    'URL',     'UMKM_INFO',
    'URL logo UMKM, di-upload via halaman Settings'),
  ('default_low_stock_threshold',     '30',
    'INTEGER', 'DEFAULT_VALUES',
    'Threshold default qty good warehouse sebelum alert low-stock'),
  ('default_invoice_due_days',        '14',
    'INTEGER', 'DEFAULT_VALUES',
    'Default hari jatuh tempo invoice setelah diterbitkan'),
  ('default_foc_limit_per_activity',  '50000',
    'INTEGER', 'DEFAULT_VALUES',
    'Limit nominal FOC per activity (informasi, soft limit)'),
  ('receivable_overdue_days',         '30',
    'INTEGER', 'DEFAULT_VALUES',
    'Hari setelah due_date untuk dianggap OVERDUE'),
  ('notification_polling_interval_sec', '30',
    'INTEGER', 'OPERATIONAL',
    'Interval polling notifikasi di FE (detik)'),
  ('cargo_default_expedition',        'Indah Cargo',
    'STRING',  'OPERATIONAL',
    'Default pilihan ekspedisi saat create cargo shipment'),
  ('printer_default_paper_size',      '58mm',
    'ENUM',    'OPERATIONAL',
    'Default profil kertas struk thermal (kolom: 58mm=32, 80mm-180dpi=42, 80mm-203dpi=48)'),
  ('audit_log_retention_months',      '12',
    'INTEGER', 'OPERATIONAL',
    'Lama penyimpanan audit log (bulan) sebelum auto-cleanup');

UPDATE system_settings SET enum_options = '58mm,80mm-180dpi,80mm-203dpi'
  WHERE key = 'printer_default_paper_size';

-- 9.9 Permissions tambahan untuk Owner Tools
INSERT INTO permissions (resource, action, description) VALUES
  ('audit_log',   'view',    'Akses audit log viewer'),
  ('settings',    'read',    'Read system settings'),
  ('settings',    'manage',  'Update system settings'),
  ('performance', 'view',    'Lihat performance per sales'),
  ('notification','read',    'Akses notifikasi in-app'),
  ('notification','manage',  'Mark read & manage notifikasi sendiri'),
  ('report',      'export',  'Export laporan PDF/Excel'),
  ('import',      'manage',  'Bulk import master data');

-- Map ke role OWNER (semua permission Owner Tools)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.name = 'OWNER'
  AND p.resource IN ('audit_log','settings','performance','notification','report','import');

-- Map ke role WAREHOUSE_STAFF (subset notification untuk low-stock)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.name = 'WAREHOUSE_STAFF'
  AND p.resource = 'notification' AND p.action = 'read';

-- Map ke role SALES_STAFF (subset notification untuk own sync error)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.name = 'SALES_STAFF'
  AND p.resource = 'notification' AND p.action = 'read';
```

---

## 10. Migration Strategy

### 10.1 Susunan berkas

Satu berkas **init** (tabel + index + trigger) dan satu **seed** per schema. Rinciannya —
termasuk grafik ketergantungan urutan seed — ada di `db-migration/README.md`.

```
db-migration/
├── V001__initial_extensions_and_schemas.sql   -- extension, CREATE SCHEMA ×8, fungsi trg_set_updated_at()
├── V002__initial_auth_schema.sql              -- ┐ tiap schema: init lalu seed-nya
├── V003__seed_initial_auth_data.sql           -- ┘
├── V004__initial_platform_schema.sql          -- (tanpa seed: document_sequences lahir dari service, §8.4)
├── V005__initial_master_schema.sql
├── V006__seed_initial_master_data.sql
├── V007__initial_stock_schema.sql
├── V008__seed_initial_stock_data.sql
├── V009__initial_trip_schema.sql
├── V010__seed_initial_trip_data.sql
├── V011__initial_sales_schema.sql
│   -- V012 (seed sales) DIHAPUS 23 Agu 2026: seluruh dokumen penjualan kini lahir dari
│      pengujian lewat aplikasi/API, bukan dari baris contoh. Nomornya sengaja tidak
│      dipakai ulang — deret migrasi yang melompat lebih jujur daripada nomor yang
│      berisi hal lain daripada yang pernah ditulis di dokumen dan changelog.
├── V013__initial_notification_schema.sql      -- (tanpa seed)
├── V014__initial_reporting_schema.sql
├── V015__seed_initial_reporting_data.sql
└── V016__jobs_cleanup_audit_and_notifications.sql   -- (opsional) pg_cron cleanup audit_logs & notifications
```

**Urutan DDL antar schema bebas** — nol FK lintas schema (ditegakkan `SchemaBoundaryIT`).
**Urutan seed TIDAK bebas**: `master` butuh `auth`, `trip` butuh `master`+`stock`, `sales`
butuh `trip`. Nomor berkasnya yang menegakkan itu.

Flyway dipakai hanya sebagai CLI opsional (`db-migration/configfile.conf`); runtime tetap
`ddl-auto=validate` tanpa dependency Flyway.

### 10.2 Naming Convention
- `V<number>__<snake_case_description>.sql`
- Number increment monoton (V001, V002, V003, …) — tidak boleh duplicate atau skip.
- Migration **immutable** setelah deploy; perbaikan via migration baru bernomor berikutnya.
  Sebelum rilis pertama, berkas schema-nya disunting langsung dan database dibuat ulang
  dari nol — itu yang dilakukan selama fase konstruksi ini.

### 10.3 Production Deployment
- Flyway baseline saat first deploy.
- Backup database sebelum apply migration.
- Migration di-apply MANUAL sebelum startup (backend tanpa dependency Flyway).

---

## 11. Notes for Backend Developer

### 11.1 JPA Mapping Tips
- Pakai `@Entity` + `@Table(name="...")`, kolom `@Column(name="snake_case_col")`.
- UUID: `@Id @GeneratedValue(strategy = GenerationType.UUID)` (Hibernate 6+) atau pakai `@UuidGenerator`.
- Soft delete: `@SQLDelete(sql = "UPDATE table SET deleted_at = NOW() WHERE id = ?")` + `@Where(clause = "deleted_at IS NULL")`.
- Audit: pakai `@CreatedDate`, `@LastModifiedDate`, `@CreatedBy`, `@LastModifiedBy` (Spring Data JPA Auditing).
- Lazy fetch default: relasi `@ManyToOne`/`@OneToOne` → `FetchType.LAZY`; jangan default eager.

### 11.2 Pattern Service Layer
- `DocumentNumberService.next(prefix)` di-call dari service yang create dokumen, **dalam transaction yang sama**.
- `IdempotencyService.executeOrCachedResponse(key, request, supplier)` sebagai filter/interceptor untuk endpoint mutating.
- `StockMovementService.move(productId, fromLoc, toLoc, qty, condition, refType, refId)` sebagai single source of truth untuk stock balance update — selalu lewat method ini, jangan langsung mutate `stock_balances`.

### 11.3 Concurrency Patterns
- `@Transactional(isolation = Isolation.REPEATABLE_READ)` untuk receipt allocation (FIFO oldest-first).
- `SELECT ... FOR UPDATE` di document_sequences.
- Optimistic locking (`@Version`) untuk `stock_balances` kalau mau strict; kalau tidak, pessimistic lock sebelum update.

### 11.4 Testing
- Integration test pakai Testcontainers PostgreSQL (real DB, bukan H2).
- Seed data di-load via `@Sql("classpath:test-seed.sql")` per test class.
- Test idempotency: kirim 2 request dengan key sama, assert hanya 1 record terbuat.

### 11.5 Performance Tuning (kalau dibutuhkan)
- Materialized view untuk `receivables` (kalau view biasa terlalu lambat di scale > 100 outlet).
- Partial index untuk filtered query (sudah diapplied di beberapa kolom).
- Read replica untuk dashboard endpoint (future).
