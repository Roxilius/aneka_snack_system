-- =====================================================================
-- V001__initial_extensions_and_schemas.sql
-- Sistem Inventory & Penjualan Aneka Snack Minang
--
-- Prasyarat GLOBAL: extension PostgreSQL, kedelapan schema, dan fungsi trigger
-- `trg_set_updated_at()` yang dipakai bersama semua schema.
--
-- Wajib PERTAMA: tak satu pun berkas berikutnya bisa membuat tabel sebelum
-- schema-nya ada, dan tiap berkas init memasang trigger yang memakai fungsi
-- di bawah.
-- =====================================================================

-- =====================================================================
-- V001__initial_schema.sql
-- Sistem Inventory & Penjualan Aneka Snack Minang
-- Sumber: docs/DB_SCHEMA.md §3 (DDL 49 tabel) — target PostgreSQL 14+
--
-- Urutan CREATE mengikuti DB_SCHEMA.md §3.1 → §3.11 (bebas forward
-- reference FK), selaras pemetaan modul PRD.md §13.A.2:
--   §3.1  Auth & RBAC            (snack-auth, snack-platform)
--   §3.2  Document Sequences     (snack-platform)
--   §3.3  Master Data            (snack-master)
--   §3.4  Stock & Production     (snack-stock)
--   §3.5  Trip & Cargo           (snack-trip)
--   §3.6  Activity               (snack-sales)
--   §3.7  Sales                  (snack-sales)
--   §3.8  FOC                    (snack-sales)
--   §3.9  Refund                 (snack-sales)
--   §3.10 Customer Credit        (snack-sales)
--   §3.11 Owner Tools            (snack-reporting, snack-notification)
--
-- Catatan kompromi arsitektur (PRD §13.A.3 Aturan 2 / R-14):
-- FK lintas domain TETAP ADA di DDL ini; larangan relasi lintas modul
-- hanya berlaku di lapisan JPA (@ManyToOne lintas modul dilarang,
-- entity cukup menyimpan UUID polos).
--
-- Deviasi sintaksis tunggal dari DB_SCHEMA.md:
-- constraint `UNIQUE (name) WHERE deleted_at IS NULL` pada categories
-- bukan sintaks PostgreSQL yang valid → ditulis sebagai partial unique
-- index uq_categories_name_active (semantik identik).
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";  -- untuk gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS "pg_trgm";   -- index trigram utk search LIKE '%kata%'


-- =====================================================================
-- SCHEMA PER MODUL (8 Agu 2026)
--
-- Setiap modul Maven memiliki schema-nya sendiri, dan **FK lintas schema
-- DILARANG**: relasi ke tabel modul lain disimpan sebagai UUID polos tanpa
-- constraint, integritasnya dijaga service lewat interface `-client`.
--
-- Alasannya bukan kerapian. Nama schema saja tidak memutus kopling —
-- PostgreSQL mengizinkan FK lintas schema. Yang mengunci modul jadi satu
-- deployment adalah CONSTRAINT-nya, jadi itulah yang dilepas. Setelah ini
-- sebuah modul bisa dipindah ke database atau service tersendiri tanpa
-- membongkar tabel modul lain.
--
-- Harga yang dibayar, sadar: PostgreSQL tidak lagi mencegah baris yatim
-- lintas modul (mis. menghapus produk yang masih dirujuk stock_movements).
-- Pencegahannya pindah ke service — lihat guard `existsByCategoryId` di
-- CategoryServiceImpl sebagai polanya.
-- =====================================================================

CREATE SCHEMA IF NOT EXISTS auth;
CREATE SCHEMA IF NOT EXISTS platform;
CREATE SCHEMA IF NOT EXISTS master;
CREATE SCHEMA IF NOT EXISTS stock;
CREATE SCHEMA IF NOT EXISTS trip;
CREATE SCHEMA IF NOT EXISTS sales;
CREATE SCHEMA IF NOT EXISTS notification;
CREATE SCHEMA IF NOT EXISTS reporting;


-- =====================================================================
-- §3.1 Auth & RBAC
-- =====================================================================

-- =====================================================================
-- V003__create_updated_at_triggers.sql
-- Sistem Inventory & Penjualan Aneka Snack Minang
-- Sumber: docs/DB_SCHEMA.md §7.1 — trigger auto-update kolom updated_at
--
-- Trigger dipasang eksplisit pada SEMUA tabel yang memiliki kolom
-- updated_at (22 tabel). Tabel tanpa updated_at tidak dipasang, termasuk
-- customer_credit_balances yang memakai kolom last_updated_at
-- (di-maintain oleh service layer, bukan trigger — sesuai DB_SCHEMA).
--
-- Trigger ini pengaman level-DB; JPA @LastModifiedDate tetap dipakai
-- di aplikasi. Keduanya konsisten karena trigger menimpa nilai dengan
-- NOW() pada setiap UPDATE.
-- =====================================================================

CREATE OR REPLACE FUNCTION trg_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Auth & RBAC
