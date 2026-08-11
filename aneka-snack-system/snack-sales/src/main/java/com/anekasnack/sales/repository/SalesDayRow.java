package com.anekasnack.sales.repository;

import java.time.LocalDate;

/**
 * Satu batang grafik tren: penjualan sebuah hari kalender.
 *
 * <p>Projection INTERFACE, bukan {@code record}: barisnya lahir dari query native
 * ({@code AT TIME ZONE} tidak ada di JPQL), dan constructor expression hanya tersedia
 * untuk JPQL. Nama getter mengikuti alias kolom di query.</p>
 */
public interface SalesDayRow {

    /** Tanggal sudah di zona yang diminta pemanggil — bukan tanggal UTC. */
    LocalDate getBucketDate();

    long getAmount();
}
