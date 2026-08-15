package com.anekasnack.master.client;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Kontrak baca rute untuk modul lain (trip, reporting).
 *
 * <p>Ada karena {@code trip.trips.route_id} menunjuk {@code master.routes} sebagai UUID
 * polos — FK lintas modul sengaja dilepas (PDD §2.4.2). Tanpa kontrak ini, daftar trip
 * hanya bisa memajang UUID rute, dan {@code POST /trips} tidak punya jalur sah untuk
 * memastikan rutenya benar-benar ada, apalagi berisi outlet.</p>
 *
 * <p><b>Interface TERSENDIRI, bukan method tambahan di {@link OutletClient}.</b> Rute dan
 * outlet adalah dua hal yang bisa ditanyakan terpisah, dan menggabungkannya berarti setiap
 * modul yang hanya butuh nama rute ikut memikul kontrak outlet — termasuk saat salah
 * satunya kelak pindah ke service lain.</p>
 */
public interface RouteClient {

    /**
     * Versi BATCH — WAJIB dipakai saat melabeli DAFTAR ({@code GET /trips} menampilkan
     * nama rute per baris). Memanggil satu-per-satu menghasilkan N+1 lintas modul, hal
     * termahal di arsitektur ini (conventions.md §3.5).
     *
     * <p>Rute yang tidak ditemukan cukup ABSEN dari hasil; pemanggil yang memutuskan cara
     * menampilkannya (pola {@code UserClient.getUsers}). Rute ter-soft-delete TIDAK
     * dikembalikan — berbeda dari user: rute yang dihapus tidak lagi punya makna bagi trip
     * berjalan, dan guard hapus rute ({@code TripClient.existsActiveByRouteId}) memang
     * mencegah keadaan itu terjadi selagi tripnya aktif.</p>
     */
    Map<UUID, RouteClientResponse> getRoutes(Collection<UUID> routeIds);

    /**
     * Susunan outlet sebuah rute, TERURUT menaik menurut {@code sequenceOrder} — dipakai
     * monitor trip untuk mengetahui perhentian mana yang sudah dilewati.
     *
     * <p>Rute yang tidak ada mengembalikan daftar KOSONG, bukan melempar: pemanggil yang
     * memutuskan apakah itu 404, dan rute berisi nol outlet adalah keadaan sah yang harus
     * bisa dibedakan dari galat.</p>
     */
    List<RouteOutletClientResponse> getRouteOutlets(UUID routeId);

    /**
     * Jumlah outlet dalam sebuah rute — guard {@code POST /trips} E2 (§6.1).
     *
     * <p>Terpisah dari {@link #getRoutes} karena jalur buat-trip menangani SATU rute dan
     * tidak butuh membaca seluruh barisnya; jumlahnya dihitung di database.</p>
     */
    int countOutlets(UUID routeId);
}
