package com.anekasnack.trip.service;

import com.anekasnack.trip.client.TripPerformanceClient;

/**
 * Sisi BACA domain trip untuk layar performance sales (UC-O-23) — impl kontrak
 * {@link TripPerformanceClient}; pola yang sama dengan
 * {@link TripQueryService} {@code extends TripClient}.
 *
 * <p>Terpisah dari {@link TripQueryService} karena kontraknya memang terpisah: yang di
 * sana melayani pertanyaan operasional satu-satu dari jalur tulis modul tetangga, yang di
 * sini seluruhnya agregat periode untuk satu layar laporan. Menggabungkan keduanya
 * membuat kelas yang berubah tiap kali salah satu dari dua alasan yang tak berhubungan
 * berubah.</p>
 */
public interface TripPerformanceQueryService extends TripPerformanceClient {
}
