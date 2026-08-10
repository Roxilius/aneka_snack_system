package com.anekasnack.master.repository;

import java.util.UUID;

/**
 * Hasil query agregat "berapa baris per id" (constructor expression JPQL).
 *
 * <p>Ada supaya angka agregat yang dipajang layar — {@code itemCount} dan
 * {@code outletCount} pada daftar price code — benar-benar dihitung backend dalam
 * SATU query per halaman, bukan lewat N query atau penjumlahan di frontend
 * (conventions.md §1).</p>
 */
public record IdCount(UUID id, long total) {
}
