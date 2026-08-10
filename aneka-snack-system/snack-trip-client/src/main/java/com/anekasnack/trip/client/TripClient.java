package com.anekasnack.trip.client;

import java.util.Collection;
import java.util.Map;
import java.util.UUID;

/**
 * Kontrak baca trip untuk modul lain (master).
 *
 * <p>Ada karena {@code trip.trips.route_id} menunjuk {@code master.routes} sebagai UUID
 * polos — FK lintas modul sengaja dilepas (PDD §2.4.2). Tanpa kontrak ini, modul master
 * tidak punya satu pun jalur sah untuk mengetahui apakah sebuah rute masih dipakai,
 * sehingga {@code RouteServiceImpl.delete} menghapus rute yang sedang disusuri trip
 * berjalan dan meninggalkan trip yang menunjuk rute yang sudah hilang.</p>
 *
 * <p>Yang dihitung hanya trip <b>AKTIF</b> ({@code PLANNED} + {@code IN_PROGRESS}).
 * Trip {@code CLOSED} adalah riwayat: menahan penghapusan rute selamanya hanya karena
 * pernah ada perjalanan di sana membuat rute lama menumpuk tanpa cara membersihkannya,
 * sementara barisnya sendiri tetap ada di DB (soft delete) sehingga riwayatnya tidak
 * benar-benar kehilangan rujukan.</p>
 */
public interface TripClient {

    /**
     * Guard hapus rute: ada trip berjalan yang menunjuk rute ini?
     *
     * <p>Dipakai HANYA di jalur hapus (satu rute, satu permintaan) — jangan panggil
     * dari dalam perulangan baris; untuk itu ada {@link #countActiveByRouteIds}.</p>
     */
    boolean existsActiveByRouteId(UUID routeId);

    /**
     * Versi BATCH — wajib dipakai saat melabeli DAFTAR (kolom "Dipakai trip" pada
     * {@code GET /routes}). Memanggil {@link #existsActiveByRouteId} per baris
     * menghasilkan N+1 query yang baru terasa setelah rute menumpuk; ini satu query
     * {@code group by route_id} untuk seluruh halaman.
     *
     * <p>Rute tanpa trip aktif cukup ABSEN dari hasil — pemanggil yang memutuskan
     * bahwa absen berarti nol (pola {@code UserClient.getUsers}).</p>
     */
    Map<UUID, Long> countActiveByRouteIds(Collection<UUID> routeIds);
}
