package com.anekasnack.trip.client;

import java.util.Collection;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/**
 * Kontrak baca trip untuk modul lain (master, reporting).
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

    /**
     * Trip AKTIF ({@code PLANNED} + {@code IN_PROGRESS}) yang menunjuk rute ini — id-nya,
     * bukan cacahnya. Ditambahkan 2 Sep 2026 untuk guard "outlet yang sedang dikunjungi tak
     * boleh dikeluarkan dari rute" ({@code RouteServiceImpl}).
     *
     * <p><b>Kenapa method KETIGA dan bukan memakai ulang {@link #countActiveByRouteIds}.</b>
     * Kedua method di atas menjawab "ADA atau BERAPA", dan itu memang yang dibutuhkan guard
     * hapus. Yang ini menyerahkan id-nya karena pemanggilnya tidak berhenti di jawaban ya/
     * tidak: ia meneruskan trip-trip itu ke modul PENJUALAN untuk menanyakan outlet mana
     * yang sudah dikunjungi di sana. Sebuah cacah tidak bisa diteruskan.</p>
     *
     * <p>Arti "aktif" SAMA persis dengan dua method di atas — sengaja, supaya ketiga guard
     * rute/outlet tidak pernah berselisih tentang trip mana yang menahan.</p>
     *
     * <p>Rute tanpa trip aktif dijawab himpunan KOSONG, bukan galat: itu keadaan yang
     * paling lazim, dan pemanggil memakainya sebagai izin untuk berhenti lebih awal.</p>
     */
    Set<UUID> activeTripIdsByRouteId(UUID routeId);

    /**
     * Jumlah trip yang sedang BERJALAN ({@code IN_PROGRESS} saja) — KPI "Trip Aktif"
     * dashboard owner (API_CONTRACT §14.1).
     *
     * <p><b>Sengaja TIDAK memakai kata "aktif" pada namanya.</b> Dua method di atas
     * memakai "aktif" dengan arti {@code PLANNED} + {@code IN_PROGRESS}, karena guard
     * hapus rute memang harus menahan trip yang baru direncanakan. KPI ini menjawab
     * pertanyaan yang berbeda — berapa sales sedang di jalan hari ini — dan trip yang
     * baru dijadwalkan bulan depan bukan jawabannya. Menumpang nama "aktif" untuk dua
     * definisi berbeda dalam satu interface adalah jebakan bagi pembaca berikutnya.</p>
     */
    long countInProgressTrips();

    /**
     * Total kas yang sudah DISETOR sales ke owner lewat penutupan trip, sepanjang waktu.
     *
     * <p>Setengah dari KPI "kas belum disetor": sisanya — berapa kas yang diterima dari
     * pelanggan — ada di modul sales ({@code receipts.cash_amount}), dan pemanggil yang
     * mengurangkannya. Dipisah karena tidak satu pun dari kedua modul boleh mengetahui
     * tabel milik yang lain.</p>
     *
     * <p>Tanpa rentang waktu — yang dihitung SALDO, bukan angka periode: setoran bulan
     * lalu tetap mengurangi kas yang masih di tangan hari ini.</p>
     *
     * <p>Sekarang selalu 0: seed tidak membuat satu pun penutupan trip dan jalur
     * tulisnya belum ada (TECH_DEBT T-2).</p>
     */
    long totalCashDeposited();

    /**
     * Trip ini sedang BERJALAN? — guard yang akan dipakai setiap mutasi lapangan modul
     * sales ({@code activities.trip_id} dan {@code invoices.trip_id} keduanya NOT NULL,
     * jadi tidak ada dokumen penjualan yang boleh lahir di trip yang belum berangkat
     * atau sudah ditutup).
     *
     * <p>Sengaja mengembalikan {@code boolean}, bukan status: pemanggil hanya perlu
     * memutuskan boleh atau tidak, dan mengembalikan {@code TripStatus} berarti enum
     * milik modul trip bocor ke seluruh pemanggilnya.</p>
     *
     * <p>Trip yang tidak ada juga {@code false} — "tidak ada" dan "tidak berjalan"
     * sama-sama berarti dokumen itu tidak boleh terbit.</p>
     */
    boolean isInProgress(UUID tripId);

    /**
     * Ringkasan satu trip untuk modul lain — dipakai layar & laporan yang menampilkan
     * "invoice ini dari trip mana".
     *
     * <p>{@link Optional#empty()} bila tidak ada; pemanggil yang memutuskan apakah itu
     * 404 (pola {@code UserClient.getUser}).</p>
     */
    Optional<TripClientResponse> getTrip(UUID tripId);

    /**
     * Versi BATCH — WAJIB dipakai saat melabeli DAFTAR (kolom "trip" pada daftar
     * invoice/kunjungan). Trip yang tidak ditemukan cukup ABSEN dari hasil.
     */
    Map<UUID, TripClientResponse> getTrips(Collection<UUID> tripIds);

    /**
     * Trip yang sedang DIJALANI seorang sales — pintu masuk dashboard sales (§14.3).
     *
     * <p><b>Namanya {@code current}, bukan {@code active}, dan itu bukan selera.</b>
     * Interface ini sudah memakai kata "aktif" untuk dua arti berbeda —
     * {@code PLANNED}+{@code IN_PROGRESS} pada {@link #existsActiveByRouteId},
     * {@code IN_PROGRESS} saja pada {@link #countInProgressTrips} — dan arti ketiga yang
     * menumpang kata yang sama akan jadi jebakan bagi pembaca berikutnya. Alasan yang
     * sama sudah ditulis di {@code TripService.findCurrentForSales}.</p>
     *
     * <p><b>Implementasinya WAJIB mendelegasi ke {@code TripService.findCurrentForSales},
     * bukan menulis query sendiri</b> (larangan eksplisit TECH_DEBT T-3). Definisi "trip
     * yang sedang dijalani" memuat urutan yang tidak kelihatan dari namanya —
     * {@code IN_PROGRESS} menang, {@code PLANNED} hanya jawaban cadangan — dan definisi
     * kedua yang menyimpang akan membuat {@code GET /trips/current} dan
     * {@code GET /dashboard/sales} bercerita tentang trip yang BERBEDA di layar yang
     * dibuka berdampingan.</p>
     *
     * <p>{@link Optional#empty()} bila sales tidak sedang menjalani maupun menunggu trip.
     * Itu keadaan NORMAL setiap pergantian trip, bukan kesalahan — pemanggil membalasnya
     * sebagai dashboard bernilai nol, bukan 404.</p>
     *
     * <p>Dipanggil SEKALI per permintaan, satu sales. Ia memang tidak punya bentuk batch:
     * yang bertanya adalah sales itu sendiri tentang dirinya sendiri, jadi tidak ada
     * daftar yang bisa melahirkan N+1 di sini.</p>
     */
    Optional<TripClientResponse> findCurrentForSales(UUID salesUserId);
}
