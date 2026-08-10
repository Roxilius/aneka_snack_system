package com.anekasnack.master.model;

import java.util.List;
import java.util.UUID;

/**
 * Response rute + susunan outlet berurutan (API_CONTRACT §4.7).
 *
 * <p>{@code outletCount} dan {@code tripCount} adalah AGREGAT dari backend, bukan
 * sesuatu yang boleh diturunkan layar dari {@code outlets.length}: daftar di klien
 * hanya memuat satu halaman, dan jumlah trip bahkan tidak ada di payload ini sama
 * sekali (milik modul lain).</p>
 *
 * <p>{@code tripCount} menghitung trip <b>AKTIF</b> saja — himpunan yang persis sama
 * dengan yang ditolak guard hapus. Kalau keduanya berbeda, baris yang di layar
 * bertulis "belum dipakai" bisa gagal dihapus tanpa alasan yang terbaca.</p>
 */
public record RouteResponse(
        UUID id,
        String name,
        String description,
        boolean isActive,
        long outletCount,
        long tripCount,
        List<OutletOrderItem> outlets
) {

    public record OutletOrderItem(UUID outletId, String outletName, int sequenceOrder) {
    }
}
