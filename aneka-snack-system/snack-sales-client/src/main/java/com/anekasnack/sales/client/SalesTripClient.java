package com.anekasnack.sales.client;

import java.util.Collection;
import java.util.List;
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
     * Dokumen kunjungan sebuah trip — slip (termasuk yang sudah diretur) dan balance-nya.
     * Bahan {@code GET /sync/pull} (§15.1), ditambahkan 23 Agu 2026.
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
}
