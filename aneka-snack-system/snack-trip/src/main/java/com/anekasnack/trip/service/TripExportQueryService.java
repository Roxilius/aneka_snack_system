package com.anekasnack.trip.service;

import com.anekasnack.trip.client.TripExportClient;

/**
 * Sisi BACA domain trip untuk ekspor laporan (UC-O-26) — impl kontrak
 * {@link TripExportClient}; pola yang sama dengan {@link TripPerformanceQueryService}
 * {@code extends TripPerformanceClient}.
 *
 * <p>Terpisah dari {@link TripPerformanceQueryService} karena kontraknya memang terpisah:
 * yang di sana agregat PER SALES untuk satu layar penilaian, yang di sini baris-per-baris
 * penutupan trip untuk berkas yang diserahkan ke akuntan. Menggabungkan keduanya membuat
 * kelas yang berubah tiap kali salah satu dari dua alasan yang tak berhubungan berubah —
 * dan, lebih penting, membuat method berlingkup-baris berdiri di dalam kontrak yang
 * Javadoc-nya melarangnya.</p>
 */
public interface TripExportQueryService extends TripExportClient {
}
