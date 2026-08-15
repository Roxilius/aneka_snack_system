package com.anekasnack.sales.client;

import java.util.Collection;
import java.util.Map;
import java.util.UUID;

/**
 * Kontrak baca agregat penjualan PER TRIP, untuk modul trip.
 *
 * <p>Terpisah dari {@link SalesDashboardClient} dengan sengaja: seluruh method di sana
 * menjawab pertanyaan se-PERUSAHAAN ("berapa penjualan bulan ini"), sementara ringkasan
 * trip menanyakan "berapa yang dibawa pulang perjalanan INI". Menumpangkan keduanya di
 * satu interface membuat sebuah argumen {@code null} yang salah ketik diam-diam mengubah
 * angka satu trip menjadi angka seluruh perusahaan — jenis kekeliruan yang tidak
 * menimbulkan galat, hanya laporan yang salah.</p>
 *
 * <p><b>Rumusnya lengkap sekarang meski hasilnya masih nol.</b> Sisi tulis modul penjualan
 * belum ada (TECH_DEBT T-2), jadi {@code receipts} kosong. Rumus yang dipasang utuh sejak
 * awal berarti angkanya hidup sendiri begitu sisi tulis itu mendarat, tanpa ada yang perlu
 * dirancang ulang — pola yang sudah dipakai KPI "Kas Belum Disetor" (§14.1).</p>
 */
public interface SalesTripClient {

    /** Agregat satu trip — halaman detail trip & rekonsiliasi setoran saat close. */
    TripSalesTotals totalsByTrip(UUID tripId);

    /**
     * Versi BATCH untuk melabeli DAFTAR trip. Trip tanpa dokumen penjualan cukup ABSEN
     * dari hasil; pemanggil memakai {@link TripSalesTotals#empty()} sebagai gantinya
     * (pola {@code UserClient.getUsers}).
     */
    Map<UUID, TripSalesTotals> totalsByTrips(Collection<UUID> tripIds);
}
