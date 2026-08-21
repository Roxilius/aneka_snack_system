package com.anekasnack.trip.client;

import java.time.Instant;
import java.util.UUID;

/**
 * Satu dokumen biaya trip pada layar performance sales (UC-O-23).
 *
 * <p>{@code category} berupa String nama enum ({@code FUEL}, {@code TOLL}, …) dengan
 * alasan yang sama seperti {@code TripClientResponse.status}: {@code ExpenseCategory}
 * milik modul impl, dan mengekspornya memaksa setiap pemanggil ikut mengompilasi enum
 * yang bukan miliknya.</p>
 *
 * <p>{@code amount} integer Rupiah (conventions.md §1). {@code spentAt} UTC, dan
 * {@code createdTz} adalah zona tempat biaya itu DICATAT — biaya perjalanan justru paling
 * sering dicatat jauh dari zona kantor, jadi menampilkannya sebagai WIB akan meleset 1–2
 * jam dan, menjelang tengah malam, salah TANGGAL (conventions.md §3.9).</p>
 *
 * <p>Tanpa {@code photoUrl}: layar performance sengaja tidak menampilkan foto (TECH_DEBT
 * T-13), dan field yang dikirim tapi tak pernah dipakai mengundang pemanggil berikutnya
 * mengira foto sudah tersedia.</p>
 */
public record PerformanceExpenseSlice(UUID id, String docNo, String category,
                                      long amount, Instant spentAt, String createdTz) {
}
