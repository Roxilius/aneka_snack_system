package com.anekasnack.reporting.entity;

/**
 * Jenis laporan yang bisa diekspor (UC-O-26 §19) — MIRROR CHECK constraint
 * {@code reporting.report_exports.report_type}.
 *
 * <p>Setiap nilai di sini WAJIB punya {@code ReportBuilder}-nya; {@code ReportBuilderRegistry}
 * menolak boot bila ada yang tidak. Jenis yang lolos ke daftar pilihan tanpa perakitnya akan
 * lahir sebagai job yang SELALU gagal, dan itu hanya ketahuan dari layar owner — beberapa
 * menit setelah ia menunggu berkas yang tak akan pernah datang.</p>
 */
public enum ReportType {
    SALES,
    RECEIVABLE_AGING,
    STOCK,
    OPERATIONAL_ACTIVITY,
    FOC,
    SALES_PERFORMANCE,
    TRIP_CLOSURE
}
