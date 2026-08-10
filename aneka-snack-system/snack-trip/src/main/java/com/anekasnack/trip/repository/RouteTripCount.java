package com.anekasnack.trip.repository;

import java.util.UUID;

/**
 * Hasil query agregat "berapa trip aktif per rute" (constructor expression JPQL).
 *
 * <p>Ada supaya kolom "Dipakai trip" pada daftar rute benar-benar dihitung backend
 * dalam SATU query per halaman, bukan lewat N query per baris (conventions.md §1).
 * Pola yang sama dengan {@code IdCount} di modul master — sengaja tidak dipakai
 * bersama: keduanya milik modul berbeda, dan berbagi record akan menyeret
 * {@code snack-master} ke classpath {@code snack-trip}.</p>
 */
public record RouteTripCount(UUID routeId, long total) {
}
