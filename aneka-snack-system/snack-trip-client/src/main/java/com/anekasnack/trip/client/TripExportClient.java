package com.anekasnack.trip.client;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Kontrak baca BARIS-PER-BARIS penutupan trip untuk ekspor laporan (UC-O-26, §19).
 *
 * <p><b>Method di sini berlingkup BATCH / RENTANG-PERIODE dan memang dimaksudkan
 * mengembalikan ratusan baris sekaligus</b> — kebalikan dari {@link TripPerformanceClient},
 * yang seluruh method-nya agregat per sales. Interface TERSENDIRI, sebab menumpangkannya ke
 * sana membuat pembaca berikutnya menyimpulkan larangan N+1 di kontrak performa sudah
 * dicabut.</p>
 *
 * <p><b>Angkanya dibaca dari {@code trip.trip_closures}, BUKAN dihitung ulang dari dokumen
 * penjualan.</b> Baris penutupan adalah potret yang dibekukan saat trip ditutup — ia yang
 * ditandatangani, dan ia yang harus muncul di laporan. Menghitung ulang dari
 * {@code sales.invoices} hari ini akan menghasilkan angka yang BERBEDA untuk trip yang
 * kuitansinya kemudian di-void, dan yang berselisih adalah laporan penutupan terhadap
 * dokumen penutupan yang sama-sama sah. Itulah sebabnya modul ini tidak memanggil
 * {@code SalesExportClient} sama sekali: satu angka, satu sumber.</p>
 *
 * <p>Konsekuensi yang diterima sadar: trip yang BELUM ditutup tidak punya baris di laporan
 * ini. Itu bentuk yang benar — laporan penutupan trip memang tentang trip yang sudah
 * ditutup, dan baris kosong untuk perjalanan yang masih berlangsung hanya bisa berisi
 * angka sementara yang akan berubah.</p>
 */
public interface TripExportClient {

    /**
     * Penutupan trip yang terjadi pada {@code [from, to)}, terlama dulu.
     *
     * <p>Rentangnya diukur terhadap {@code closed_at} — KAPAN DITUTUP, bukan kapan trip
     * berjalan. Trip yang mulai akhir Juli dan ditutup awal Agustus masuk laporan Agustus,
     * sebab uangnya disetorkan pada bulan itu, dan yang direkonsiliasi akuntan adalah
     * setorannya.</p>
     *
     * @param salesUserId {@code null} berarti seluruh sales.
     */
    List<TripClosureExportRow> closures(Instant from, Instant to, UUID salesUserId, int maxRows);

    /** Rekap penutupan trip atas SELURUH hasil saringan — bukan atas baris yang terambil. */
    TripClosureExportTotals closureTotals(Instant from, Instant to, UUID salesUserId);
}
