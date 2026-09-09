package com.anekasnack.reporting.model;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * Satu perhentian RUTE pada monitor trip, berikut sudah-belumnya disinggahi (UC-O-18b §14.7).
 *
 * <p><b>Daftarnya adalah RENCANA, bukan riwayat.</b> Isinya seluruh outlet rute — termasuk
 * yang belum didatangi, itulah justru yang dicari owner saat memantau — dan urutannya
 * {@code sequenceOrder} menaik, urutan perjalanan sebagaimana ia direncanakan. Kunjungan ke
 * outlet DI LUAR rute karena itu tidak muncul di sini sama sekali; ia hidup di
 * {@code activities} dan tercacah sebagai {@code summary.offRouteVisits}. Menyelipkannya ke
 * daftar ini akan membesarkan penyebut "sudah 3 dari 8" setiap kali sales membuka outlet
 * baru, sehingga kemajuannya menyusut justru karena ia bekerja lebih banyak.</p>
 *
 * @param latitude  koordinat OUTLET (data master), bukan tempat sales berdiri — yang kedua
 *                  ada di {@code activities} dan {@code lastCheckIn}. Keduanya sengaja
 *                  dipisah: yang di sini menggambar rencana rute di peta, yang di sana
 *                  menggambar jejak yang benar-benar terjadi, dan menyamakannya membuat
 *                  peta melaporkan sales pernah berdiri di titik yang diisi kantor.
 *                  {@code null} pada outlet yang koordinatnya belum diisi — lazim pada
 *                  outlet baru yang dibuka sales sendiri (UC-S-05).
 * @param visited   sudah disinggahi SELAMA TRIP INI, memakai definisi "kunjungan" yang sama
 *                  dengan dashboard sales ({@code SalesPerformanceClient.visitedOutletIds}).
 *                  Definisi kedua di layar yang sama akan membuat cacah "sudah" dan daftar
 *                  "belum" tidak pernah berjumlah sama dengan isi rutenya.
 * @param visitedAt waktu check-in PERTAMA ke outlet ini; {@code null} bila belum pernah
 *                  di-check-in. Yang pertama, bukan yang terakhir: "kapan sales sampai di
 *                  sini" adalah pertanyaan monitor, dan kunjungan susulan tidak memundurkan
 *                  kedatangan yang sudah terjadi.
 *                  <p><b>Ia bisa terisi selagi {@code visited} masih {@code false}</b>, dan
 *                  itu bukan kejanggalan melainkan keadaan yang paling dicari: sales yang
 *                  masih BERADA di dalam toko sudah check-in tetapi belum menyelesaikan
 *                  kunjungannya. Keduanya memang menjawab dua pertanyaan berbeda —
 *                  {@code visited} menjawab "sudah dilayani", {@code visitedAt} menjawab
 *                  "sudah sampai" — dan menyamakannya berarti memilih salah satu untuk
 *                  hilang.</p>
 */
public record MonitorOutletResponse(
        UUID outletId,
        String name,
        int sequenceOrder,
        BigDecimal latitude,
        BigDecimal longitude,
        boolean visited,
        Instant visitedAt
) {
}
