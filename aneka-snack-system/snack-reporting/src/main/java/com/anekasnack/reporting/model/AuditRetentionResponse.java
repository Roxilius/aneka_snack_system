package com.anekasnack.reporting.model;

import java.time.LocalDateTime;

/**
 * Kebijakan retensi yang sedang berlaku, ikut di setiap balasan daftar audit
 * (UC-O-24 skenario gagal E1).
 *
 * <p><b>Kenapa server yang mengirimnya, bukan layar yang menghitungnya.</b> Aturannya
 * hidup di {@code fn_cleanup_audit_logs()} (V016) dan nilainya di
 * {@code system_settings.audit_log_retention_months}; layar yang menghitung sendiri
 * menjadi sumber kebenaran KEDUA yang bisa menyimpang, dan jam browser ikut menentukan
 * batas yang sebenarnya ditetapkan jam server.
 *
 * @param retentionMonths  lama simpan dalam bulan.
 * @param oldestRetainedAt BATAS retensi — bukan baris tertua yang benar-benar ada.
 *                         Penyapunya berjalan BULANAN, jadi baris antara batas ini dan
 *                         sapuan terakhir masih tersimpan. Karena itu layar menyebut
 *                         rentang lama "mungkin sudah dihapus", bukan "tidak ada".
 */
public record AuditRetentionResponse(
        int retentionMonths,
        LocalDateTime oldestRetainedAt
) {
}
