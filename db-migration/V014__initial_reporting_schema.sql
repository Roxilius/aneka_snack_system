-- =====================================================================
-- V014__initial_reporting_schema.sql
-- Sistem Inventory & Penjualan Aneka Snack Minang
--
-- Skema `reporting` — Owner tools: audit log, system settings, bulk import.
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

-- ── Trigger updated_at ─────────────────────────────────────────────
-- Fungsinya dibuat sekali di V001; di sini hanya pemasangannya, supaya
-- trigger sebuah tabel bisa ditemukan di berkas yang sama dengan tabelnya.

-- Owner tools
CREATE TRIGGER set_updated_at BEFORE UPDATE ON reporting.system_settings
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON reporting.bulk_imports
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
