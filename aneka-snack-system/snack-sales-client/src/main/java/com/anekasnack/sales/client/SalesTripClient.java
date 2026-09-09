package com.anekasnack.sales.client;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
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

    /**
     * Invoice yang masih BEREDAR ({@code UNPAID} + {@code PARTIAL}) pada sekumpulan trip —
     * bahan {@code GET /sync/pull} (§15.1), ditambahkan 15 Agu 2026.
     *
     * <p><b>Satu-satunya method di interface ini yang mengembalikan BARIS, bukan
     * agregat</b>, dan itu memang yang dibutuhkan: {@link #totalsByTrips} sudah menyebut
     * berapa sisa piutang sebuah trip, tetapi sales yang berdiri di depan pemilik toko
     * tanpa sinyal harus menyebut nomor dokumen dan jatuh tempo per tagihan. Sebuah total
     * tidak bisa ditagihkan.</p>
     *
     * <p><b>Baris item dan nama outlet ikut, dan keduanya SNAPSHOT.</b> Harga di
     * {@code items} adalah harga saat dokumen terbit — perangkat yang mencocokkan ulang
     * {@code productId} dengan katalognya akan mencetak harga hari ini pada struk minggu
     * lalu. Nama outlet ikut karena tagihan atas outlet yang kemudian dihapus akan
     * terpajang sebagai baris tanpa nama, dan pekerjaan penagihan yang tak bisa dikenali
     * dari layar mana pun adalah cacat yang paling sunyi di sistem ini (§4.5).</p>
     *
     * <p>Tetap DI SINI, bukan di interface baru, karena pertanyaannya tetap pertanyaan
     * PER-TRIP — lingkup yang sama dengan {@link #totalsByTrips}, sehingga tidak ada
     * argumen yang bisa salah ketik menjadi "seluruh perusahaan" (bahaya yang justru
     * menjadi alasan interface ini dipisah dari {@link SalesDashboardClient}).</p>
     *
     * <p><b>{@code VOID} tidak pernah ikut</b> — ia sudah gugur lewat penyaring status,
     * dan invoice yang dibatalkan bukan tagihan. {@code PAID} juga tidak: sisanya nol, dan
     * mengirimnya hanya memperbesar paket sinkron di jaringan lapangan tanpa menambah satu
     * pun pekerjaan yang bisa dikerjakan.</p>
     *
     * <p>Diurutkan {@code dueDate} menaik ({@code NULLS LAST}) — yang paling mendesak
     * dulu, ditetapkan di server supaya "paling mendesak" berarti hal yang sama di setiap
     * layar. Koleksi kosong dijawab daftar kosong, bukan galat.</p>
     */
    List<OutstandingInvoiceSlice> outstandingInvoicesByTrips(Collection<UUID> tripIds);

    /**
     * Dokumen kunjungan sebuah trip — slip (termasuk yang sudah diretur), tagihan, balance,
     * kuitansi, barang gratis, dan tukar barang. Bahan {@code GET /sync/pull} (§15.1),
     * ditambahkan 23 Agu 2026; tagihan menyusul 1 Sep 2026 bersama monitor trip (§14.6).
     *
     * <p>Alasan lengkapnya di {@link VisitDocumentSlice}. Ringkasnya: riwayat kunjungan di
     * aplikasi mobile sebelumnya hidup HANYA di perangkat yang mencatatnya — {@code /sync/pull}
     * cuma membawa slip yang masih terbuka, dan dokumen balance tak punya tabel cache sama
     * sekali. Sales yang ganti HP kehilangan seluruh jejak kunjungannya.</p>
     *
     * <p><b>Satu trip, bukan sekumpulan.</b> Berbeda dari {@link #outstandingInvoicesByTrips}
     * yang melayani daftar lintas-trip, muatan ini hanya dibutuhkan trip yang SEDANG berjalan
     * — dan membuka pintunya untuk banyak trip sekaligus mengundang paket sinkron sebesar
     * seluruh riwayat sales di jaringan lapangan.</p>
     *
     * <p>Trip yang tak punya dokumen apa pun dijawab {@link VisitDocumentSlice#empty()},
     * bukan galat: trip yang baru berangkat memang belum menyerahkan apa-apa.</p>
     */
    VisitDocumentSlice visitDocumentsByTrip(UUID tripId);

    /**
     * Kunjungan sebuah trip beserta koordinat check-in-nya — bahan monitor trip
     * ({@code GET /api/monitoring/trips/{id}}, UC-O-18b), ditambahkan 1 Sep 2026.
     *
     * <p><b>Kenapa DI SINI dan bukan di {@code SalesPerformanceClient}.</b> Keduanya
     * memang membaca tabel yang sama, tetapi LINGKUP pertanyaannya berbeda — dan
     * pembagian lingkup itulah yang membuat ketiga interface di paket ini dipisah.
     * {@code SalesPerformanceClient} bertanya per ORANG lewat sekumpulan trip yang
     * kebetulan miliknya; seluruh methodnya karena itu menerima {@code Collection<UUID>}
     * dan mengembalikan agregat per GRUP, dan sebuah argumen yang salah ketik di sana
     * menjadi laporan penilaian yang salah tentang orang. Yang di sini bertanya "apa yang
     * terjadi di perjalanan INI" — satu trip, tanpa grup, tanpa rentang waktu — lingkup
     * yang sama persis dengan {@link #totalsByTrip} dan {@link #visitDocumentsByTrip}.
     * Menaruhnya di sana berarti membuka pintu banyak-trip untuk muatan per-baris yang
     * hanya pernah dibutuhkan satu trip, dan menaruhnya di {@code SalesDashboardClient}
     * (se-perusahaan) membuat satu koleksi kosong yang lolos mengembalikan JEJAK SELURUH
     * SALES pada layar yang mengaku memantau satu orang.</p>
     *
     * <p><b>Ia satu-satunya method PER-BARIS berlingkup satu trip selain
     * {@link #visitDocumentsByTrip}</b>, dan itu memang yang dibutuhkan: monitor menyusun
     * lini masa dan menaruh titik di peta, dan sebuah total tidak bisa dipetakan.</p>
     *
     * <p>Terurut {@code checkInAt} MENAIK — urutan perjalanan sebagaimana ia terjadi,
     * ditetapkan server supaya "kunjungan terakhir" berarti hal yang sama di setiap layar.
     * Konsekuensi yang dipakai pemanggil: posisi terakhir yang punya koordinat cukup
     * dicari dari BELAKANG larik ini, tanpa query kedua.</p>
     *
     * <p><b>Kunjungan yang DIBATALKAN tidak ikut</b> ({@code canceled_at IS NOT NULL},
     * §7.4). Berbeda dari {@code ActivityRepository.search} yang sengaja menyertakannya
     * sebagai riwayat, monitor menjawab "di mana sales sekarang dan apa yang sudah
     * dikerjakannya": kunjungan yang dibatalkan sudah dibalik seluruh dokumennya, dan
     * membiarkan titiknya berdiri di peta membuat owner menelepon sales tentang toko yang
     * pembatalannya justru sudah tercatat rapi.</p>
     *
     * <p>Walk-in IKUT ({@code kind = WALK_IN}, {@code outletId} null): ia kunjungan yang
     * kebetulan tak beroutlet (UC-S-15), dan menyaringnya membuat sales yang berjualan di
     * pinggir jalan terlihat berhenti bergerak. Pemanggil membedakannya lewat
     * {@code kind}, bukan lewat "yang outletId-nya kosong".</p>
     *
     * <p>Trip tanpa kunjungan dijawab daftar KOSONG, bukan galat — trip {@code PLANNED}
     * yang belum berangkat adalah keadaan yang lazim, dan monitor tetap harus bisa
     * memajang rutenya.</p>
     */
    List<TripActivitySlice> activitiesByTrip(UUID tripId);

    /**
     * Dari sekumpulan outlet, mana saja yang sudah PUNYA kunjungan pada sekumpulan trip —
     * bahan guard "outlet yang sedang dikunjungi tak boleh dikeluarkan dari rute"
     * ({@code RouteServiceImpl}), ditambahkan 2 Sep 2026.
     *
     * <p><b>Mengembalikan HIMPUNAN outlet, bukan boolean.</b> Penyusunan ulang rute
     * mengeluarkan beberapa outlet sekaligus, dan pesan galat yang berbunyi "ada outlet yang
     * masih dikunjungi" memaksa owner mencoba satu per satu untuk menemukan mana. Yang
     * ditolak wajib bisa disebut namanya.</p>
     *
     * <p><b>Lingkupnya trip, bukan sepanjang waktu, dan itu yang menentukan.</b> Pemanggil
     * menyerahkan trip yang masih AKTIF di rute itu saja, sehingga riwayat lama tidak
     * mengunci apa pun: outlet yang dikunjungi tiga trip lalu tetap boleh dikeluarkan. Guard
     * yang menghitung kunjungan sepanjang waktu akan membekukan susunan rute secara
     * permanen — satu kunjungan saja sudah cukup — dan satu-satunya jalan keluar yang
     * tersisa adalah menghapus rutenya lalu membuat yang baru.</p>
     *
     * <p>Kunjungan yang DIBATALKAN tidak dihitung (§7.4): seluruh dokumennya sudah dibalik,
     * jadi tak ada apa pun yang rusak bila outletnya dikeluarkan.</p>
     *
     * <p>Koleksi kosong di salah satu sisi dijawab himpunan kosong, bukan galat — dan
     * pemanggil memang berhenti lebih dulu tanpa menyentuh modul ini, sebab {@code in ()}
     * kosong bukan SQL yang sah.</p>
     */
    Set<UUID> outletIdsWithActivityInTrips(Collection<UUID> outletIds, Collection<UUID> tripIds);
}
