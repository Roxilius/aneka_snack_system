-- =====================================================================
-- V004__initial_platform_schema.sql
-- Sistem Inventory & Penjualan Aneka Snack Minang
--
-- Skema `platform` — Infrastruktur lintas domain: penomoran dokumen, kunci idempotency.
--
-- 9.7 Document sequences
-- Tidak di-seed: row (prefix, year) auto-create oleh
-- DocumentNumberService saat dokumen pertama dibuat (DB_SCHEMA §8.4).
-- =====================================================================

CREATE TABLE platform.idempotency_keys (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    key             VARCHAR(36) NOT NULL UNIQUE,        -- UUID v4 string
    user_id         UUID /* -> auth.users (FK lintas modul dilepas) */,
    method          VARCHAR(10) NOT NULL,                -- POST/PUT/PATCH/DELETE
    path            VARCHAR(200) NOT NULL,
    request_hash    VARCHAR(64),                         -- SHA-256 dari request body
    response_status INTEGER NOT NULL,
    response_body   TEXT NOT NULL,                       -- JSON cached
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    expires_at      TIMESTAMP NOT NULL                   -- TTL 24h (created_at + interval '24 hours')
);

CREATE INDEX idx_idempotency_keys_expires_at ON platform.idempotency_keys(expires_at);

-- =====================================================================
-- §3.2 Document Sequences (Penomoran Dokumen)
-- =====================================================================

CREATE TABLE platform.document_sequences (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    prefix          VARCHAR(4) NOT NULL,                 -- SI, IN, OR, RF, EX, OP, TR, CG, PB
    year            INTEGER NOT NULL,                    -- yyyy (mis. 2026)
    last_seq        INTEGER NOT NULL DEFAULT 0,
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (prefix, year)
);

CREATE INDEX idx_document_sequences_prefix_year ON platform.document_sequences(prefix, year);

-- ── Trigger updated_at ─────────────────────────────────────────────
-- Fungsinya dibuat sekali di V001; di sini hanya pemasangannya, supaya
-- trigger sebuah tabel bisa ditemukan di berkas yang sama dengan tabelnya.

-- Document sequences
CREATE TRIGGER set_updated_at BEFORE UPDATE ON platform.document_sequences
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
