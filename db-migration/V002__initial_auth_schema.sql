-- =====================================================================
-- V002__initial_auth_schema.sql
-- Sistem Inventory & Penjualan Aneka Snack Minang
--
-- Skema `auth` — Identitas & RBAC: users, roles, permissions, refresh token.
-- =====================================================================

CREATE TABLE auth.roles (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            VARCHAR(50) NOT NULL UNIQUE,        -- OWNER, WAREHOUSE_STAFF, SALES_STAFF
    description     VARCHAR(200),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE auth.permissions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    resource        VARCHAR(50) NOT NULL,               -- outlet, refund, trip, dst.
    action          VARCHAR(50) NOT NULL,               -- create, update, approve, dst.
    description     VARCHAR(200),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (resource, action)
);

CREATE TABLE auth.role_permissions (
    role_id         UUID NOT NULL REFERENCES auth.roles(id) ON DELETE CASCADE,
    permission_id   UUID NOT NULL REFERENCES auth.permissions(id) ON DELETE CASCADE,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE auth.users (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email           VARCHAR(120) NOT NULL UNIQUE,
    password_hash   VARCHAR(255) NOT NULL,              -- bcrypt
    full_name       VARCHAR(120) NOT NULL,
    phone           VARCHAR(20),
    role_id         UUID NOT NULL REFERENCES auth.roles(id),
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    last_login_at   TIMESTAMP,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMP
);

CREATE INDEX idx_users_role_id ON auth.users(role_id);
CREATE INDEX idx_users_active ON auth.users(is_active) WHERE deleted_at IS NULL;

CREATE TABLE auth.refresh_tokens (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    token_hash      VARCHAR(255) NOT NULL UNIQUE,       -- SHA-256 hash, jangan simpan plain
    expires_at      TIMESTAMP NOT NULL,
    revoked_at      TIMESTAMP,
    user_agent      VARCHAR(255),
    ip_address      VARCHAR(45),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_refresh_tokens_user_id ON auth.refresh_tokens(user_id);
CREATE INDEX idx_refresh_tokens_expires_at ON auth.refresh_tokens(expires_at) WHERE revoked_at IS NULL;

-- ── Trigger updated_at ─────────────────────────────────────────────
-- Fungsinya dibuat sekali di V001; di sini hanya pemasangannya, supaya
-- trigger sebuah tabel bisa ditemukan di berkas yang sama dengan tabelnya.

CREATE TRIGGER set_updated_at BEFORE UPDATE ON auth.roles
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON auth.permissions
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON auth.users
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
