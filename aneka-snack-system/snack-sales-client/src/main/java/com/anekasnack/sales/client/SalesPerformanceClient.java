package com.anekasnack.sales.client;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Kontrak baca agregat penjualan untuk penilaian PERFORMA SALES (API_CONTRACT §2.1/§2.2
 * UC-O-23).
 *
 * <p><b>Kenapa interface ketiga, bukan menumpang {@link SalesDashboardClient} atau
 * {@link SalesTripClient}.</b> Ketiganya menjawab pertanyaan dengan LINGKUP yang berbeda:
 * dashboard bertanya se-perusahaan ("berapa penjualan bulan ini"), {@code SalesTripClient}
 * bertanya per perjalanan ("berapa yang dibawa pulang trip ini"), dan yang di sini bertanya
 * per ORANG — lewat sekumpulan trip yang kebetulan miliknya. Menumpangkannya membuat satu
 * argumen kosong yang salah ketik diam-diam mengubah angka satu sales menjadi angka seluruh
 * perusahaan: kekeliruan yang tidak menerbitkan galat, hanya laporan penilaian yang salah
 * tentang orang.</p>
 *
 * <p><b>Modul ini tidak tahu apa itu "sales".</b> Atribusi per sales adalah keputusan
 * pemanggil (K2: seragam lewat {@code trip.trips.sales_user_id}), dan
 * {@code sales.invoices} sendiri hanya punya {@code created_by_user_id} — yang BUKAN
 * atribusi yang dipakai. Karena itu seluruh method di sini menerima TRIP, dan kunci grupnya
 * dibiarkan tak bermakna bagi modul ini: pemanggil boleh memakai {@code salesUserId} atau
 * kunci apa pun, dan modul penjualan tidak perlu ikut berubah bila kelak atribusinya
 * berubah.</p>
 *
 * <p><b>Semua method AGREGAT atau BATCH</b> — tidak satu pun dimaksudkan dipanggil di dalam
 * perulangan pemanggil. Versi per-baris menjadi N+1 LINTAS MODUL, hal termahal di
 * arsitektur ini (conventions.md §3.5). Perulangan per grup yang ada DI DALAM implementasi
 * modul ini adalah hal lain: ia tidak menyeberangi batas modul, dan {@code COUNT(DISTINCT)}
 * memang tidak bisa dilipat dari hasil per-trip (K3).</p>
 *
 * <p><b>Invoice ber-status {@code VOID} TIDAK PERNAH ikut</b> di method mana pun — aturan
 * yang sama dengan {@code InvoiceRepository.sumBetween} dan {@link SalesDashboardClient}.
 * Invoice yang dibatalkan bukan penjualan, dan memasukkannya membuat penilaian seorang
 * sales memuat uang yang tidak pernah ada.</p>
 *
 * <p><b>Penjualan WALK-IN IKUT</b> di {@code totalSales}, {@code invoiceCount},
 * {@code focValue}, dan piutang, tetapi TIDAK di {@code outletVisited} (K14). Itu bukan
 * pengecualian yang perlu ditulis di query: walk-in memang tidak menunjuk outlet mana pun
 * ({@code outlet_id IS NULL}, DB_SCHEMA §3.7), sehingga {@code COUNT(DISTINCT outlet_id)}
 * melewatinya dengan sendirinya.</p>
 *
 * <p><b>Batas ketelitian yang perlu diketahui pembaca angkanya:</b> sisi TULIS modul
 * penjualan belum ada (TECH_DEBT T-2). {@code sales.invoices} baru terisi lewat seed dan
 * {@code sales.receipts} belum terisi sama sekali, jadi angka nol di sini berarti "belum
 * ada yang tercatat", bukan "gagal dibaca" — dan layar penilaian WAJIB mengatakannya (K4),
 * sebab Rp 0 telanjang pada kartu KPI seorang sales terbaca sebagai penilaian, bukan
 * sebagai data yang belum ada.</p>
 *
 * <p>Seluruh rentang berbentuk {@code [from, to)} — batas bawah inklusif, batas atas
 * eksklusif — supaya dua periode berurutan tidak menghitung ganda dokumen yang jatuh persis
 * di perbatasan. {@link Instant} diterima apa adanya: zona adalah keputusan PEMANGGIL (yang
 * menghitung batas harinya di WIB), dan modul penjualan tidak ikut menebaknya.</p>
 */
public interface SalesPerformanceClient {

    /**
     * Agregat penjualan per GRUP trip pada {@code [from, to)}.
     *
     * <p>Kunci peta adalah kunci grup apa pun — modul ini tidak perlu tahu bahwa
     * pemanggilnya memakai salesUserId. {@code COUNT(DISTINCT outlet_id)} dihitung PER GRUP
     * di dalam modul ini: angka distinct tidak bisa dilipat dari hasil per-trip, sebab
     * outlet yang dikunjungi di dua trip akan tercacah dua kali.</p>
     *
     * <p>Grup tanpa dokumen cukup ABSEN dari hasil; pemanggil memakai
     * {@link SalesPerformanceSlice#empty()} sebagai gantinya.</p>
     *
     * <p>Setiap dokumen disaring oleh STEMPEL WAKTUNYA SENDIRI — invoice lewat
     * {@code issued_at}, FOC lewat {@code given_at}, kunjungan lewat {@code check_in_at} —
     * bukan lewat tanggal trip yang menaunginya. Trip lapangan berjalan berhari-hari;
     * menyaring lewat trip membuat seluruh isi sebuah trip masuk atau keluar periode
     * sekaligus, dan laporan "penjualan hari ini" akan memuat penjualan minggu lalu.</p>
     */
    Map<UUID, SalesPerformanceSlice> aggregateByTripGroups(
            Map<UUID, Collection<UUID>> tripIdsByGroup, Instant from, Instant to);

    /**
     * Sisa piutang per grup trip — TANPA rentang, sebab piutang adalah SALDO.
     *
     * <p>Alasan yang sama dengan {@code SalesDashboardClient.totalOutstandingReceivables}:
     * tagihan bulan lalu yang belum dibayar tetap tagihan hari ini, dan menyaringnya
     * menurut periode membuat piutang seorang sales menyusut sendiri setiap pergantian
     * bulan tanpa satu rupiah pun masuk.</p>
     *
     * <p>Hanya invoice yang BELUM LUNAS yang ikut ({@code UNPAID}/{@code PARTIAL}) — yang
     * sudah {@code PAID} bersisa nol, dan {@code VOID} tidak pernah ikut. Grup tanpa
     * tagihan beredar cukup ABSEN; pemanggil menganggapnya nol.</p>
     */
    Map<UUID, Long> outstandingByTripGroups(Map<UUID, Collection<UUID>> tripIdsByGroup);

    /**
     * Outlet unik yang dilayani gabungan seluruh trip — untuk {@code summary.outletVisited}.
     *
     * <p>Terpisah dari {@link #aggregateByTripGroups} dengan sengaja: rekap se-perusahaan
     * TIDAK boleh lahir dari menjumlahkan kolom per baris. Outlet yang dikunjungi dua sales
     * akan tercacah dua kali, dan rekapnya melaporkan jangkauan pasar yang lebih luas
     * daripada yang sebenarnya — angka yang salah tanpa satu pun tanda bahwa ia salah.</p>
     */
    long distinctOutletsVisited(Collection<UUID> tripIds, Instant from, Instant to);

    /**
     * {@code tripId} → agregat penjualan trip itu pada {@code [from, to)}. Drill-down, BATCH.
     *
     * <p>Berbeda dari {@code SalesTripClient.totalsByTrips} yang sengaja TANPA rentang:
     * yang di sana melabeli sebuah trip secara utuh (dasar rekonsiliasi setoran, §6.1),
     * yang di sini melabeli baris trip di dalam sebuah LAPORAN PERIODE — angkanya harus
     * berjumlah sama dengan KPI di atasnya, dan itu hanya benar bila keduanya menyaring
     * jendela waktu yang sama.</p>
     *
     * <p>Trip tanpa invoice pada rentang itu cukup ABSEN; pemanggil memakai
     * {@link SalesTripPerformanceSlice#empty()}.</p>
     */
    Map<UUID, SalesTripPerformanceSlice> aggregateByTrips(Collection<UUID> tripIds, Instant from, Instant to);

    /**
     * Invoice terbaru dari trip-trip itu pada {@code [from, to)}, maksimal {@code limit}.
     *
     * <p>Urutan (terbaru dulu) dan pemotongannya ditetapkan DI DALAM kontrak dan dijalankan
     * DI DATABASE lewat {@code LIMIT}, bukan dengan menarik seluruh invoice lalu memotong
     * list di service (conventions.md §1). Sales yang produktif bisa punya ratusan baris
     * per bulan, dan yang ditampilkan hanya 20.</p>
     */
    List<PerformanceInvoiceSlice> recentInvoices(Collection<UUID> tripIds, Instant from, Instant to, int limit);

    /**
     * FOC terbaru dari trip-trip itu pada {@code [from, to)}, maksimal {@code limit}.
     *
     * <p>Aturan urutan dan pemotongan identik dengan {@link #recentInvoices}. FOC tidak
     * punya status batal, sehingga tak ada yang perlu dikecualikan seperti {@code VOID}
     * pada invoice.</p>
     */
    List<PerformanceFocSlice> recentFocTransactions(Collection<UUID> tripIds, Instant from, Instant to, int limit);

    /**
     * HIMPUNAN outlet yang sudah dilayani sekumpulan trip — bukan cacahnya (§14.3).
     *
     * <p><b>Berbeda dari {@link #distinctOutletsVisited} yang membalas angka, dan bedanya
     * bukan kenyamanan.</b> Dashboard sales harus menjawab "berapa outlet rute ini yang
     * belum disinggahi", dan itu SELISIH HIMPUNAN — bukan pengurangan dua angka. Sales yang
     * membuka outlet baru di luar rute (UC-S-05) akan mengurangi sisa kunjungannya tanpa
     * satu pun perhentian rute benar-benar dilayani bila yang dikurangkan cuma cacahnya,
     * dan angka "tersisa 3 outlet" itu tidak akan pernah terlihat salah.</p>
     *
     * <p><b>TANPA rentang waktu, dengan sengaja.</b> Yang ditanyakan adalah "sudah pernah
     * disinggahi SELAMA TRIP INI", bukan "hari ini": outlet yang dilayani kemarin tidak
     * kembali menjadi pekerjaan hari ini hanya karena jendela dashboard berpindah. Ini
     * satu-satunya angka di layar itu yang lingkupnya seluruh trip, dan layar mengatakannya.</p>
     *
     * <p>Syarat "dilayani" identik dengan {@link #distinctOutletsVisited}
     * ({@code OUTLET_VISIT} + {@code NORMAL} + {@code COMPLETED}) — dua definisi kunjungan
     * yang berbeda di satu layar berarti angka "dikunjungi" dan angka "tersisa" bisa
     * berjumlah lebih besar atau lebih kecil dari isi rutenya. Walk-in tak pernah ikut: ia
     * memang tidak menunjuk outlet mana pun ({@code outlet_id IS NULL}).</p>
     *
     * <p>Koleksi kosong membalas himpunan KOSONG, bukan melempar.</p>
     */
    Set<UUID> visitedOutletIds(Collection<UUID> tripIds);

    /**
     * Σ nilai QUOTATION (surat jalan) yang lahir dari sekumpulan trip — KPI "penjualan"
     * dashboard sales (§14.3). TANPA rentang waktu: lingkupnya TRIP, bukan periode.
     *
     * <p><b>Quotation, bukan invoice, dan itu keputusan owner proyek — bukan kelalaian.</b>
     * Yang ditanyakan sales di tengah perjalanan adalah "berapa barang yang sudah keluar ke
     * outlet", dan pada model konsinyasi barang keluar SEBELUM ada invoice: invoice baru
     * terbit saat balance stock, kerap beberapa hari kemudian dan kadang pada trip
     * berikutnya. Memakai invoice membuat kartu penjualan sales berbunyi Rp 0 sepanjang hari
     * ia justru paling banyak menitipkan barang. Konsekuensinya WAJIB diketahui pembacanya:
     * <b>titipan yang belum laku ikut terhitung</b>, jadi angka ini "barang yang keluar",
     * bukan "uang yang ditagihkan" — dan angka yang ditagihkan memang sudah punya tempatnya
     * sendiri di layar itu ({@code newDebt} dan {@code totalCollected}).</p>
     *
     * <p><b>Tak ada status yang perlu dikecualikan</b>: {@code quotations.status} hanya
     * mengenal {@code PENDING} dan {@code SUCCESS} (CHECK constraint V011 §3.7) — tidak ada
     * keadaan batal/void. {@code PENDING} adalah titipan yang belum di-balance dan
     * {@code SUCCESS} yang sudah; keduanya sama-sama barang yang sudah keluar dari van, jadi
     * keduanya ikut. Bila kelak status batal ditambahkan ke skema, DI SINI-lah tempat ia
     * dibuang — bukan di layar.</p>
     *
     * <p>Walk-in IKUT: {@code quotations.trip_id} NOT NULL termasuk untuk penjualan pinggir
     * jalan, dan barangnya sama-sama keluar dari van trip itu.</p>
     *
     * <p>Koleksi kosong dijawab 0, bukan galat — {@code in ()} bukan SQL yang sah, dan sales
     * tanpa trip berjalan adalah keadaan yang lazim.</p>
     */
    long quotationValueByTrips(Collection<UUID> tripIds);
}
