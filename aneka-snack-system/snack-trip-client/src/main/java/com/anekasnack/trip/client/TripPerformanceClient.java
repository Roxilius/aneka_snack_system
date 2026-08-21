package com.anekasnack.trip.client;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Kontrak baca trip untuk layar PERFORMANCE per sales (UC-O-23, API_CONTRACT §14.6).
 *
 * <p><b>Interface tersendiri, bukan tambahan pada {@link TripClient}.</b> Yang di sana
 * menjawab pertanyaan operasional satu-satu ("rute ini masih dipakai?", "trip ini sedang
 * berjalan?") dan dipanggil dari jalur tulis; yang di sini seluruhnya AGREGAT atas
 * sebuah periode dan hanya dipanggil modul reporting. Menggabungkannya membuat setiap
 * pemanggil {@code TripClient} — termasuk guard hapus rute di modul master — ikut memikul
 * enam method yang tak pernah dipakainya.</p>
 *
 * <p><b>Atribusi "per sales" selalu {@code trip.trips.sales_user_id}</b>, bukan
 * {@code created_by_user_id} pada dokumennya (keputusan K2 UC-O-23). Biaya yang dicatat
 * kernet atau dokumen yang diterbitkan owner atas nama sales tetap milik sales yang
 * menjalankan trip itu — yang dinilai adalah perjalanannya, bukan siapa yang mengetik.</p>
 *
 * <p><b>Setiap method di sini AGREGAT atau BATCH.</b> Tak satu pun dimaksudkan dipanggil
 * di dalam perulangan: versi per-baris akan menjadi N+1 lintas modul, hal termahal di
 * arsitektur ini (conventions.md §3.5).</p>
 *
 * <p><b>Rentang selalu setengah terbuka {@code [from, to)}</b> — batas bawah inklusif,
 * batas atas eksklusif, supaya dua periode berurutan tidak menghitung ganda kejadian yang
 * jatuh persis di perbatasannya. {@link Instant} diterima APA ADANYA: zona waktu adalah
 * keputusan pemanggil (reporting menghitung batas harinya di WIB), dan modul ini tidak
 * ikut menebaknya. Satu-satunya tempat modul ini terpaksa mengenal zona adalah
 * perbandingan {@code planned_start_date} — kolom DATE tanpa jam, yang tidak bisa
 * dibandingkan dengan sebuah titik waktu tanpa memilih kalender; lihat definisi
 * "beririsan" di bawah.</p>
 *
 * <p><b>Definisi "trip beririsan dengan {@code [from, to)}"</b> — dipakai seragam oleh
 * {@link #tripCountBySales} dan {@link #tripsBySales}:
 * <pre>
 *   planned_start_date &lt; (tanggal WIB dari `to`) + 1 hari
 *   DAN (actual_end_at IS NULL ATAU actual_end_at &gt;= from)
 * </pre>
 * Ditulis eksplisit di sini supaya pembaca berikutnya tidak menebak. Dua bagiannya
 * menjawab dua hal berbeda: bagian pertama membuang trip yang baru DIJADWALKAN setelah
 * periode berakhir, bagian kedua menahan trip yang masih BERJALAN (belum punya
 * {@code actual_end_at}) agar tetap terhitung meski berangkat jauh sebelum periode ini.
 * Trip yang sudah ditutup sebelum periode dimulai gugur di bagian kedua.</p>
 *
 * <p><b>Grup/trip tanpa baris cukup ABSEN dari hasil</b> — pemanggil yang menerjemahkan
 * absen menjadi nol (pola {@code TripClient.countActiveByRouteIds}). Mengirim baris nol
 * untuk setiap sales berarti modul ini harus tahu daftar lengkap sales, dan daftar itu
 * milik modul auth.</p>
 *
 * <p><b>Batas ketelitian yang perlu diketahui pembaca angkanya:</b> sisi tulis pencatatan
 * penjualan belum ada (TECH_DEBT T-2), sehingga biaya trip praktis adalah satu-satunya
 * angka yang benar-benar hidup di modul ini. Nol di sini berarti "belum ada yang
 * tercatat", bukan "gagal dibaca".</p>
 */
public interface TripPerformanceClient {

    /**
     * Seluruh trip → id sales pemiliknya. TANPA rentang waktu, dengan sengaja:
     * {@code outstandingReceivable} adalah SALDO (API_CONTRACT §14.5), sehingga piutang
     * dari trip lama tetap harus bisa ditemukan pemiliknya.
     *
     * <p>Kalau peta ini dibatasi periode, piutang sebuah invoice yang terbit tiga bulan
     * lalu akan kehilangan sales-nya dan hilang dari SETIAP baris — tanpa ada yang
     * terlihat salah, sebab jumlah kolomnya tetap dan angkanya tetap masuk akal.
     * Hanya totalnya yang diam-diam mengecil.</p>
     *
     * <p>Sengaja peta {@code tripId → salesUserId} yang polos, bukan kebalikannya:
     * pemanggil membalik dan mengelompokkannya sendiri sesuai grup yang ia pakai, dan
     * peta ini juga dipakai untuk melabeli trip satuan.</p>
     */
    Map<UUID, UUID> salesUserIdByAllTrips();

    /** salesUserId -&gt; jumlah trip yang beririsan dengan {@code [from, to)}. */
    Map<UUID, Long> tripCountBySales(Instant from, Instant to);

    /**
     * salesUserId -&gt; Σ {@code trip_expenses.amount} yang {@code spent_at}-nya di
     * {@code [from, to)}.
     *
     * <p>Yang disaring adalah stempel waktu BIAYA-nya sendiri, bukan irisan trip-nya:
     * sebuah trip empat belas hari bisa melintasi batas bulan, dan solar yang dibeli
     * tanggal 2 bukan biaya bulan lalu hanya karena tripnya berangkat tanggal 28.</p>
     */
    Map<UUID, Long> expenseTotalBySales(Instant from, Instant to);

    /**
     * Rincian trip milik satu sales yang beririsan dengan {@code [from, to)}, terbaru
     * dulu ({@code planned_start_date} menurun).
     *
     * <p>TIDAK dipotong: satu sales menjalani sekitar dua trip per bulan, jadi seluruh
     * hasilnya memang dimaksudkan tampil. Ini juga satu-satunya method di sini yang
     * per-sales — ia melayani layar drill-down SATU orang, bukan daftar.</p>
     */
    List<PerformanceTripSlice> tripsBySales(UUID salesUserId, Instant from, Instant to);

    /**
     * tripId -&gt; Σ biaya pada {@code [from, to)}. BATCH untuk daftar trip drill-down.
     *
     * <p>Ada terpisah dari {@link #expenseTotalBySales} meski sumbernya satu tabel:
     * yang di sana menjawab "berapa biaya sales ini", yang di sini "berapa biaya trip
     * ini" — dan {@code marginTrip} per baris trip tidak bisa diturunkan dari total
     * per-sales. Batch sejak awal supaya tidak ada versi per-baris yang menggoda dipakai
     * di dalam perulangan.</p>
     *
     * <p><b>Berakhiran {@code Between}, bukan menumpang nama {@link #expenseTotalByTrips}
     * sebagai overload</b> (19 Agu 2026, saat versi tanpa rentang lahir): dua method yang
     * hanya berbeda pada ADA atau TIDAKNYA dua argumen terakhir membuat sebuah pemanggil
     * yang lupa mengirim rentangnya tetap meng-compile dan diam-diam melaporkan biaya
     * SEUMUR trip sebagai biaya periode. Pola penamaan yang sama sudah dipakai
     * {@code TripExpenseRepository.sumByTrips} / {@code sumByTripsBetween}.</p>
     */
    Map<UUID, Long> expenseTotalByTripsBetween(Collection<UUID> tripIds, Instant from, Instant to);

    /**
     * tripId -&gt; Σ biaya SEUMUR trip itu, TANPA rentang — {@code totalExpense} dashboard
     * sales (API_CONTRACT §14.3, sejak 19 Agu 2026).
     *
     * <p><b>Tanpa rentang karena dashboard sales adalah potret TRIP BERJALAN, bukan
     * laporan periode.</b> Yang ditanyakan sales di tengah perjalanan adalah "sudah berapa
     * biaya yang saya keluarkan pada trip ini" — angka yang ia bandingkan dengan kas di
     * tangannya menjelang setoran. Menyaringnya per hari membuat solar yang dibeli kemarin
     * hilang dari perjalanan yang belum selesai, dan selisihnya baru ketahuan di meja
     * setoran, saat uangnya sudah tidak cocok.</p>
     *
     * <p>Angkanya karena itu SAMA dengan {@code totalExpense} pada ringkasan trip (§6.1) —
     * sengaja, sebab keduanya dipakai untuk satu keputusan yang sama, dan dua angka biaya
     * yang berselisih di dua layar akan dipertengkarkan tanpa ada yang bisa dibuktikan
     * benar.</p>
     *
     * <p>Trip tanpa satu pun biaya cukup ABSEN dari hasil; pemanggil menganggapnya nol.
     * Koleksi kosong dijawab peta kosong, bukan galat.</p>
     */
    Map<UUID, Long> expenseTotalByTrips(Collection<UUID> tripIds);

    /**
     * Dokumen biaya milik satu sales pada {@code [from, to)}, terbaru dulu, maksimal
     * {@code limit} baris.
     *
     * <p>Pemotongannya dilakukan DI DATABASE lewat {@code LIMIT}, bukan dengan menarik
     * seluruh baris lalu memotong list di service.</p>
     */
    List<PerformanceExpenseSlice> recentExpensesBySales(UUID salesUserId, Instant from,
                                                        Instant to, int limit);
}
