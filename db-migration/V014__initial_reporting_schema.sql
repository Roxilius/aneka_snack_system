-- =====================================================================
-- V014__initial_reporting_schema.sql
-- Sistem Inventory & Penjualan Aneka Snack Minang
--
-- Skema `reporting` — Owner tools: audit log, system settings, bulk import,
-- report exports.
-- =====================================================================

-- =====================================================================
-- §3.11 Owner Tools (Audit Log, System Settings, Notifications, Bulk Imports)
-- =====================================================================

-- 3.11.A audit_logs — track perubahan entity sensitif
CREATE TABLE reporting.audit_logs (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_type     VARCHAR(50) NOT NULL,                   -- 'outlets', 'price_codes', 'users', 'refunds', 'system_settings', 'products'
    entity_id       UUID NOT NULL,
    action          VARCHAR(20) NOT NULL
                    CHECK (action IN ('CREATE', 'UPDATE', 'DELETE', 'APPROVE', 'REJECT')),
    before_json     JSONB,                                  -- nullable untuk action=CREATE
    after_json      JSONB,                                  -- nullable untuk action=DELETE
    summary         VARCHAR(255),                           -- ringkasan 1-line untuk list view (mis. "price 12000 → 13000")
    user_id         UUID /* -> auth.users (FK lintas modul dilepas) */,              -- siapa yang melakukan (NULL untuk system action)
    ip_address      VARCHAR(45),
    user_agent      VARCHAR(255),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_entity ON reporting.audit_logs(entity_type, entity_id, created_at DESC);
CREATE INDEX idx_audit_logs_user ON reporting.audit_logs(user_id, created_at DESC);
CREATE INDEX idx_audit_logs_action_date ON reporting.audit_logs(action, created_at DESC);
CREATE INDEX idx_audit_logs_created_at ON reporting.audit_logs(created_at);

-- 3.11.B system_settings — key-value config global
CREATE TABLE reporting.system_settings (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    key             VARCHAR(100) NOT NULL UNIQUE,
    value           TEXT NOT NULL,                          -- always TEXT, FE/BE parse by value_type
    value_type      VARCHAR(20) NOT NULL DEFAULT 'STRING'
                    CHECK (value_type IN ('STRING', 'INTEGER', 'BOOLEAN', 'ENUM', 'URL', 'JSON')),
    enum_options    TEXT,                                   -- comma-separated, hanya untuk value_type=ENUM
    description     VARCHAR(500),
    category        VARCHAR(50) NOT NULL DEFAULT 'GENERAL', -- 'UMKM_INFO', 'DEFAULT_VALUES', 'OPERATIONAL'
    is_editable     BOOLEAN NOT NULL DEFAULT TRUE,          -- false untuk read-only (mis. system version)
    updated_by_user_id UUID /* -> auth.users (FK lintas modul dilepas) */,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_system_settings_category ON reporting.system_settings(category);

-- 3.11.D bulk_imports — history upload bulk import master data
CREATE TABLE reporting.bulk_imports (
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
    created_by_user_id UUID NOT NULL /* -> auth.users (FK lintas modul dilepas) */,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_bulk_imports_entity_status ON reporting.bulk_imports(target_entity, status, created_at DESC);
CREATE INDEX idx_bulk_imports_user ON reporting.bulk_imports(created_by_user_id);

-- 3.11.E report_exports — job ekspor laporan .xlsx/.pdf (UC-O-26 / FR-EXPORT-*)
--
-- Berkasnya disimpan BYTEA di baris ini, BUKAN di MinIO: bucket foto bukti
-- sengaja public-read dengan URL permanen (lihat ObjectStorageSigner), dan
-- laporan keuangan tidak boleh punya alamat yang bisa dibuka tanpa sesi.
-- Unduhnya lewat GET /report-exports/{id}/download yang ber-@PreAuthorize
-- sekaligus memeriksa pemilik job.
--
-- Bytes-nya disapu ReportExportCleanupJob setelah `expires_at`; BARISNYA
-- sengaja tidak ikut terhapus — riwayat yang lenyap bersama berkasnya membuat
-- owner mengira ekspornya tak pernah terjadi.
CREATE TABLE reporting.report_exports (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    report_type     VARCHAR(30) NOT NULL
                    CHECK (report_type IN ('SALES', 'RECEIVABLE_AGING', 'STOCK',
                                           'OPERATIONAL_ACTIVITY', 'FOC',
                                           'SALES_PERFORMANCE', 'TRIP_CLOSURE')),
    format          VARCHAR(10) NOT NULL
                    CHECK (format IN ('XLSX', 'PDF')),
    status          VARCHAR(20) NOT NULL DEFAULT 'PENDING'
                    CHECK (status IN ('PENDING', 'RUNNING', 'SUCCEEDED', 'FAILED')),
                                                            -- PENDING = mengantre, belum diambil poller
                                                            -- RUNNING = sudah diklaim satu poller
                                                            -- SUCCEEDED = berkas siap (row_count 0 pun SUCCEEDED)
                                                            -- FAILED = perakitan gagal / terputus restart
    -- Aging piutang adalah SALDO, bukan angka periode: untuk jenis itu
    -- date_from diisi SAMA dengan date_to. Kolom sendiri, bukan di dalam
    -- filters_json, sebab ketujuh laporan punya periode dan layar riwayat
    -- memajangnya di tiap baris.
    date_from       DATE NOT NULL,
    date_to         DATE NOT NULL,
    -- Saringan sisanya berbeda per jenis laporan, jadi JSONB alih-alih delapan
    -- kolom yang tujuh di antaranya selalu NULL:
    -- {"outletId":…, "salesUserId":…, "productId":…, "categoryId":…,
    --  "locationId":…, "movementType":…, "focReason":…, "invoiceStatuses":[…]}
    filters_json    JSONB,
    row_count       INTEGER,                                -- NULL selagi belum selesai; 0 = periode kosong (E1), BUKAN gagal
    file_name       VARCHAR(255),
    file_size_bytes INTEGER,
    file_content    BYTEA,                                  -- NULL setelah disapu cleanup
    error_code      VARCHAR(60),                            -- katalog ErrorCode §16, bukan kalimat bebas
    error_message   VARCHAR(500),
    started_at      TIMESTAMP,
    finished_at     TIMESTAMP,
    expires_at      TIMESTAMP,                              -- kapan file_content boleh disapu
    requested_by_user_id UUID NOT NULL /* -> auth.users (FK lintas modul dilepas) */,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Poller: satu baris PENDING tertua, tiap beberapa detik.
CREATE INDEX idx_report_exports_status_created ON reporting.report_exports(status, created_at);
-- Layar riwayat: milik pemanggil, terbaru dulu.
CREATE INDEX idx_report_exports_user ON reporting.report_exports(requested_by_user_id, created_at DESC);
-- Cleanup: partial — hanya baris yang masih memegang bytes yang perlu disapu.
CREATE INDEX idx_report_exports_expiry ON reporting.report_exports(expires_at)
    WHERE file_content IS NOT NULL;

-- ── Trigger updated_at ─────────────────────────────────────────────
-- Fungsinya dibuat sekali di V001; di sini hanya pemasangannya, supaya
-- trigger sebuah tabel bisa ditemukan di berkas yang sama dengan tabelnya.

-- Owner tools
CREATE TRIGGER set_updated_at BEFORE UPDATE ON reporting.system_settings
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON reporting.bulk_imports
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON reporting.report_exports
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
