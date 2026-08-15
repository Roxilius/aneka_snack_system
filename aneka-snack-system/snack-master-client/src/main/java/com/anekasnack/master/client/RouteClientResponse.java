package com.anekasnack.master.client;

import java.util.UUID;

/**
 * Potret rute untuk modul lain — record standalone, tidak membocorkan entity JPA.
 *
 * <p>{@code outletCount} ikut karena pemakai pertamanya, {@code POST /trips}, menolak rute
 * yang belum punya outlet (§6.1 E2): trip menyusuri daftar kunjungan, dan rute kosong
 * menghasilkan trip yang tidak bisa dikerjakan sales mana pun. Ikut di sini supaya guard
 * itu tidak butuh panggilan kedua per rute.</p>
 */
public record RouteClientResponse(
        UUID id,
        String name,
        boolean isActive,
        int outletCount
) {
}
