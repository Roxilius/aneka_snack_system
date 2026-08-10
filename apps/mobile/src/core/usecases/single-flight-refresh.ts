import type { AuthRefreshPort } from "../ports";

export interface SingleFlightRefreshDeps {
  auth: AuthRefreshPort;
}

export interface SingleFlightRefresh {
  /** Jalankan refresh; panggilan yang tumpang-tindih berbagi satu percobaan. */
  run(): Promise<boolean>;
}

/**
 * Koordinator refresh sesi (API_CONTRACT §5.2).
 *
 * Masalah yang diselesaikan: satu layar bisa menembakkan beberapa request sekaligus,
 * dan bila token kedaluwarsa SEMUANYA balik 401 bersamaan. Tanpa koordinasi, tiap
 * request memanggil `/auth/refresh` sendiri — dan karena backend memakai refresh token
 * **rotation**, panggilan kedua membawa token yang baru saja dibatalkan panggilan
 * pertama. Hasilnya sesi tercabut padahal user tidak melakukan apa pun.
 *
 * Karena itu percobaan yang sedang berjalan dibagikan: pemanggil yang datang saat
 * refresh belum selesai menunggu promise yang SAMA, bukan memulai yang baru.
 *
 * Dibuat sebagai factory (bukan fungsi murni) karena memang menyimpan state antar
 * panggilan — tapi state-nya lokal di closure, tanpa I/O, sehingga tetap bisa diuji
 * di Node lewat port.
 */
export function createSingleFlightRefresh(deps: SingleFlightRefreshDeps): SingleFlightRefresh {
  let inFlight: Promise<boolean> | null = null;

  return {
    run() {
      // Kegagalan diserap jadi `false`: pemanggil hanya perlu tahu berhasil/tidak,
      // dan promise yang dibagikan tidak boleh menolak di banyak tempat sekaligus.
      inFlight ??= deps.auth
        .tryRefresh()
        .catch(() => false)
        .finally(() => {
          // Slot dibersihkan oleh promise yang MEMBUATNYA, bukan oleh tiap pemanggil.
          // Versi sebelumnya mereset di `finally` tiap pemanggil; secara perilaku
          // setara sejauh yang bisa diuji, tetapi di sana penunggu yang bangun
          // belakangan bisa menimpa slot milik percobaan lain — invariannya jadi
          // bergantung pada urutan bangun penunggu. Di sini kepemilikannya jelas.
          inFlight = null;
        });

      return inFlight;
    },
  };
}
