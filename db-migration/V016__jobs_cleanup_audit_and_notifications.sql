-- =====================================================================
-- V016__jobs_cleanup_audit_and_notifications.sql
-- Sistem Inventory & Penjualan Aneka Snack Minang
-- Sumber: docs/DB_SCHEMA.md §3.11 (retention audit_logs & notifications),
--         §6.3 & §7.3 (cleanup idempotency_keys & refresh_tokens),
--         §10.1 (pg_cron bersifat OPSIONAL)
--
-- Pola: logika cleanup dibungkus function SQL agar satu sumber
-- kebenaran, lalu:
--   - bila extension pg_cron TERSEDIA di server → jadwal didaftarkan
--     otomatis (DO block di bawah, tidak error bila tidak tersedia);
--   - bila TIDAK (umumnya di dev/postgres polos) → backend Spring Boot
--     memanggil function ini via @Scheduled, mis.:
--       @Scheduled(cron = "0 0 2 * * *")   // harian 02:00
--       jdbcTemplate.execute("SELECT fn_cleanup_expired_tokens()");
--       @Scheduled(cron = "0 0 3 1 * *")   // bulanan tgl 1 03:00
--       jdbcTemplate.execute("SELECT fn_cleanup_audit_logs()");
--       jdbcTemplate.execute("SELECT fn_cleanup_notifications()");
-- =====================================================================

-- ---------------------------------------------------------------------
-- Cleanup bulanan: audit_logs (default retensi 12 bulan; membaca
-- system_settings.audit_log_retention_months bila ada — DB_SCHEMA §3.11.A)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_cleanup_audit_logs()
RETURNS INTEGER AS $$
DECLARE
    retention_months INTEGER;
    deleted_count    INTEGER;
BEGIN
    SELECT COALESCE(
        (SELECT value::INTEGER FROM reporting.system_settings
          WHERE key = 'audit_log_retention_months'
            AND value ~ '^[0-9]+$'),
        12)
    INTO retention_months;

    DELETE FROM reporting.audit_logs
    WHERE created_at < NOW() - make_interval(months => retention_months);

    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------------
-- Cleanup bulanan: notifications (retensi 30 hari — DB_SCHEMA §3.11.C)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_cleanup_notifications()
RETURNS INTEGER AS $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM notification.notifications
    WHERE created_at < NOW() - INTERVAL '30 days';

    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------------
-- Cleanup harian: idempotency_keys expired (§6.3/§7.3) dan
-- refresh_tokens yang sudah expired/revoked lebih dari 7 hari
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_cleanup_expired_tokens()
RETURNS INTEGER AS $$
DECLARE
    deleted_count INTEGER := 0;
    tmp_count     INTEGER;
BEGIN
    DELETE FROM platform.idempotency_keys WHERE expires_at < NOW();
    GET DIAGNOSTICS tmp_count = ROW_COUNT;
    deleted_count := deleted_count + tmp_count;

    DELETE FROM auth.refresh_tokens
    WHERE expires_at < NOW() - INTERVAL '7 days'
       OR (revoked_at IS NOT NULL AND revoked_at < NOW() - INTERVAL '7 days');
    GET DIAGNOSTICS tmp_count = ROW_COUNT;
    deleted_count := deleted_count + tmp_count;

    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------------
-- Registrasi jadwal via pg_cron — HANYA bila extension tersedia.
-- Di server tanpa pg_cron (mis. postgres:14 polos) blok ini no-op;
-- penjadwalan diambil alih Spring @Scheduled (lihat header file).
-- ---------------------------------------------------------------------
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_cron') THEN
        CREATE EXTENSION IF NOT EXISTS pg_cron;

        -- Harian 02:00: token & idempotency key expired
        PERFORM cron.schedule(
            'cleanup-expired-tokens',
            '0 2 * * *',
            $job$SELECT fn_cleanup_expired_tokens();$job$
        );

        -- Bulanan tanggal 1 jam 03:00: audit log & notifikasi lama
        PERFORM cron.schedule(
            'cleanup-audit-logs',
            '0 3 1 * *',
            $job$SELECT fn_cleanup_audit_logs();$job$
        );
        PERFORM cron.schedule(
            'cleanup-notifications',
            '0 3 1 * *',
            $job$SELECT fn_cleanup_notifications();$job$
        );

        RAISE NOTICE 'pg_cron tersedia: 3 jadwal cleanup terdaftar.';
    ELSE
        RAISE NOTICE 'pg_cron tidak tersedia: jalankan fn_cleanup_* via Spring @Scheduled.';
    END IF;
END;
$$;
