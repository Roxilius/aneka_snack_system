package com.anekasnack.reporting.model;

import java.util.UUID;

/**
 * Satu batang pada grafik "Sales Teratas" — dipakai dashboard owner (§14.1) dan layar
 * Performance (§14.5).
 *
 * <p><b>Record TERSENDIRI, bukan bersarang di {@code OwnerDashboardResponse}.</b> Ia
 * dipajang di DUA layar, dan menyarangkannya di salah satunya membuat layar yang lain
 * mengimpor kontrak dashboard hanya untuk tiga field — sekaligus mengunci bentuknya pada
 * perubahan dashboard yang tidak ada hubungannya.</p>
 *
 * <p>Hanya sales dengan {@code totalSales > 0} yang pernah menjadi baris di sini: batang
 * setinggi nol bukan "sales teratas", dan mencampurkannya membuat grafik lima batang yang
 * tiga di antaranya tidak menyampaikan apa pun. Grafik yang KOSONG karena itu bukan
 * kerusakan — kartunya di layar yang menjelaskan sebabnya.</p>
 */
public record TopSalesResponse(UUID salesUserId, String salesName, long totalSales) {
}
