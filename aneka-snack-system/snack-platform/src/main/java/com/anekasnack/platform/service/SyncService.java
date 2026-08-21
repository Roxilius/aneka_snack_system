package com.anekasnack.platform.service;

import com.anekasnack.platform.model.SyncPullResponse;

import java.util.UUID;

/**
 * Perakit paket sinkronisasi offline untuk aplikasi sales (API_CONTRACT §15.1, UC-S-02).
 *
 * <p>Hidup di modul {@code platform} — bukan di salah satu modul domain — karena isinya
 * memang milik empat modul sekaligus (master, trip, sales) dan tidak ada satu pun di
 * antaranya yang boleh membaca tabel milik yang lain (PDD §2.4.2). Platform adalah
 * satu-satunya tempat yang boleh menjadi perakit tanpa melanggar arah dependensi, persis
 * peran yang sama yang dipegang {@code DashboardService} di modul reporting.</p>
 */
public interface SyncService {

    /**
     * Potret PENUH bekal kerja satu sales pada satu titik waktu.
     *
     * @param salesUserId identitas dari TOKEN, tidak pernah dari parameter permintaan —
     *                    lihat {@code SyncController} untuk alasannya.
     */
    SyncPullResponse pull(UUID salesUserId);
}
