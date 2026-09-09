package com.anekasnack.sales.repository;

import com.anekasnack.sales.entity.ActivityKind;
import com.anekasnack.sales.entity.ActivityServiceType;
import com.anekasnack.sales.entity.ActivityStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Proyeksi hasil {@link ActivityRepository#findByTripOrderByCheckIn} — satu kunjungan
 * beserta koordinatnya, apa adanya dari database.
 *
 * <p>Kembarannya di lapisan kontrak adalah
 * {@code com.anekasnack.sales.client.TripActivitySlice}; bedanya HANYA ketiga enum yang di
 * sini masih enum dan kedua waktu yang di sini masih jam dinding UTC. Pemisahan itu
 * disengaja dan alasannya sama persis dengan {@link OutstandingInvoiceRow}: enum milik
 * modul impl tidak boleh bocor lewat kontrak lintas modul (PDD §2.4.1), sedangkan
 * mengubahnya menjadi String di dalam JPQL menyandarkan kontrak pada dialek database.
 * Terjemahannya karena itu hidup di {@code SalesTripClientImpl} — beberapa baris yang
 * terlihat, bukan sekumpulan fungsi SQL yang tidak.</p>
 */
public record TripActivityRow(
        UUID id,
        UUID outletId,
        ActivityKind kind,
        ActivityServiceType serviceType,
        ActivityStatus status,
        LocalDateTime checkInAt,
        LocalDateTime completedAt,
        BigDecimal latitude,
        BigDecimal longitude,
        String createdTz,
        /**
         * Cacah baris {@code sales.activity_photos} kunjungan ini. {@link Long}, bukan
         * {@code long}: hasil {@code count} di JPQL bertipe {@code Long}, dan constructor
         * expression yang menuntut primitif menyandarkan diri pada unboxing yang dilakukan
         * penyedia JPA — perilaku yang tidak dijamin spesifikasi dan gagal saat DEPLOY, bukan
         * saat kompilasi. Penerjemahannya menjadi {@code int} dikerjakan
         * {@code SalesTripClientImpl}, tempat nol untuk "tanpa foto" ditetapkan eksplisit.
         */
        Long photoCount
) {
}
