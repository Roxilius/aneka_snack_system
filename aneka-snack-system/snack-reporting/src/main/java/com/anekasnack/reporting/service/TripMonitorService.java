package com.anekasnack.reporting.service;

import com.anekasnack.reporting.model.TripMonitorResponse;

import java.util.UUID;

/**
 * Monitor trip berjalan (API_CONTRACT §14.7, UC-O-18b).
 *
 * <p>Terpisah dari {@code DashboardService} meski keduanya merakit lintas modul: dashboard
 * menjawab "bagaimana keadaan perusahaan" dalam sebuah PERIODE, sedangkan yang di sini
 * menjawab "apa yang sedang terjadi pada satu perjalanan". Yang pertama punya
 * {@code ?period=}, yang kedua tidak punya dan tidak boleh punya — seluruh angkanya
 * berlingkup TRIP, dan pemilih periode di atasnya akan melahirkan pecahan yang dua sisinya
 * berlingkup berbeda (pelajaran dashboard sales, 19 Agu 2026).</p>
 */
public interface TripMonitorService {

    /**
     * Potret satu trip — rencana, jejak, dokumen, rekap.
     *
     * <p>Melayani KETIGA status trip. Trip yang tidak ada dijawab
     * {@code ResourceNotFoundException} (404); tidak ada satu pun keadaan trip yang dibalas
     * 422, sebab tautannya berdiri di daftar trip yang memuat ketiga status.</p>
     */
    TripMonitorResponse monitor(UUID tripId);
}
