package com.anekasnack.sales.repository;

import com.anekasnack.sales.entity.Receipt;
import com.anekasnack.sales.entity.ReceiptStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

/**
 * Bukti terima pembayaran.
 *
 * <p>Sisi TULIS-nya dibuka 15 Agu 2026 lewat {@code ReceiptServiceImpl} — pencatatan
 * pembayaran KANTOR (§8.5a) dan pembatalan (§8.8) — lalu menyusul pencatatan pembayaran
 * LAPANGAN (§8.5) pada 24 Agu 2026. Penyimpanannya memakai {@code JpaRepository.save}
 * biasa, jadi tak ada method tulis khusus di sini.</p>
 */
public interface ReceiptRepository extends JpaRepository<Receipt, UUID> {

    /**
     * Kuitansi milik satu trip, urut waktu terima — bahan muatan {@code /sync/pull}
     * (§15.1, {@code VisitDocumentSlice}).
     *
     * <p>Kuitansi {@code VOID} IKUT, dan itu disengaja: perangkat harus bisa BERHENTI
     * mengaku sebuah tagihan sudah dibayar ketika kantor membatalkan penerimaannya.
     * Menyaringnya di sini akan meninggalkan perangkat dengan keadaan lama tanpa satu pun
     * tanda bahwa keadaan itu sudah dicabut.</p>
     *
     * <p>Kuitansi KANTOR tak pernah ikut tanpa penjaga tambahan — {@code trip_id}-nya NULL,
     * dan NULL tak cocok dengan trip mana pun. Itu benar: uang yang disetor langsung ke
     * owner bukan bagian dari kunjungan siapa pun.</p>
     */
    List<Receipt> findByTripIdOrderByReceivedAtAsc(UUID tripId);

    /**
     * Daftar kuitansi dalam satu lingkup: {@code invoiceId} ATAU {@code tripId} ATAU
     * {@code outletId}. Ketiganya opsional di JPQL dan keharusan "salah satu" dijaga
     * service ({@code SalesScope}) — pola yang sama dengan {@code ActivityRepository}.
     *
     * <p><b>{@code invoiceId} disaring lewat {@code exists}, BUKAN join ke alokasinya.</b>
     * {@code receipts} tak punya {@code invoice_id}: hubungannya banyak-ke-banyak lewat
     * {@code receipt_invoice_allocations}, sebab satu kuitansi bisa menutup beberapa
     * invoice sekaligus. Menuliskannya sebagai join biasa membuat setiap kuitansi muncul
     * SEKALI PER ALOKASI begitu penyaringnya bukan alokasi itu sendiri — kuitansi
     * dua-invoice akan terbaca dua kali, {@code totalElements} melaporkan angka yang lebih
     * besar dari jumlah kuitansi yang sebenarnya, dan paginasi ikut bergeser. Seed sudah
     * memuat kuitansi seperti itu ({@code OR-…-900002} melunasi dua invoice), jadi
     * kesalahan ini muncul pada permintaan pertama. {@code distinct} bisa menambalnya,
     * tetapi {@code exists} menyatakan maksudnya lebih jujur: yang ditanyakan adalah
     * "kuitansi yang PUNYA alokasi ke invoice ini", bukan alokasinya.</p>
     *
     * <p><b>{@code status} opsional dan default-nya TIDAK menyaring VOID.</b> Ini uang:
     * jejak penerimaan yang pernah dicatat lalu dibatalkan justru bagian yang harus
     * bertahan. Yang wajib mengabaikan VOID adalah PERHITUNGAN uang — lihat
     * {@link #sumByTrips} di bawah — bukan daftar ini.</p>
     *
     * <p><b>Batas waktunya disaring atas {@code receivedAt}, bukan {@code createdAt}.</b>
     * Yang ditanyakan pemakainya adalah kapan uangnya DITERIMA di lapangan; {@code
     * createdAt} adalah kapan barisnya sampai ke database, dan keduanya berbeda pada
     * kuitansi yang dicatat offline lalu tersinkron belakangan — persis keadaan yang paling
     * sering terjadi pada sales di jalan.</p>
     *
     * <p><b>Batas waktunya di-{@code cast} eksplisit.</b> Ditulis polos sebagai
     * {@code :from is null or …}, PostgreSQL menolak SELURUH query dengan
     * {@code could not determine data type of parameter} begitu batasnya null: parameter
     * yang hanya muncul di sisi kiri {@code is null} tidak punya konteks tipe apa pun —
     * dan panggilan TANPA tanggal justru yang paling sering. UUID dan enum di atasnya lolos
     * karena driver mengirimkan tipenya sendiri; timestamp tidak. Alasan yang sama sudah
     * dicatat di {@code FocTransactionRepository.search} dan
     * {@code TripExpenseRepository.search}.</p>
     *
     * <p>{@code receivedAt desc} ditetapkan di query: tanpa urutan eksplisit PostgreSQL
     * bebas mengembalikan baris berbeda antar panggilan, dan paginasi jadi tidak stabil —
     * sebuah baris bisa muncul dua kali atau tidak sama sekali saat pengguna berpindah
     * halaman.</p>
     */
    @Query("""
            select r from Receipt r
            where (:invoiceId is null or exists (
                      select 1 from ReceiptInvoiceAllocation a
                      where a.receipt = r and a.invoice.id = :invoiceId))
              and (:tripId is null or r.tripId = :tripId)
              and (:outletId is null or r.outletId = :outletId)
              and (:status is null or r.status = :status)
              and (cast(:from as LocalDateTime) is null or r.receivedAt >= :from)
              and (cast(:to as LocalDateTime) is null or r.receivedAt < :to)
            order by r.receivedAt desc
            """)
    Page<Receipt> search(@Param("invoiceId") UUID invoiceId,
                         @Param("tripId") UUID tripId,
                         @Param("outletId") UUID outletId,
                         @Param("status") ReceiptStatus status,
                         @Param("from") LocalDateTime from,
                         @Param("to") LocalDateTime to,
                         Pageable pageable);

    /**
     * Kuitansi yang dicatat DI DALAM sebuah kunjungan — bahan pembatalan (§7.4).
     *
     * <p>Berdiri di samping penelusuran lewat alokasi, tidak menggantikannya: kuitansi
     * lapangan boleh dicatat tanpa alokasi apa pun, dan uang yang diterima di dalam kunjungan
     * yang dinyatakan tidak terjadi tak punya dokumen yang menaunginya. Sebaliknya, kuitansi
     * KANTOR yang melunasi tagihan kunjungan ini ber-{@code activity_id} null dan hanya
     * terjangkau lewat alokasinya — karena itu keduanya dipakai bersama.</p>
     *
     * <p>Yang sudah {@code VOID} ikut terjaring; penyaringnya di service, yang memang harus
     * bisa melewatinya alih-alih mencoba mem-void-nya untuk kedua kali.</p>
     */
    @Query("select r from Receipt r where r.activity.id = :activityId")
    List<Receipt> findByActivityId(@Param("activityId") UUID activityId);

    /**
     * Total uang TUNAI yang pernah diterima DI LAPANGAN dan masih harus disetor —
     * setengah dari KPI "kas belum disetor" (API_CONTRACT §14.1).
     *
     * <p>Tanpa rentang waktu: yang ditanya bukan "berapa kas bulan ini" melainkan
     * "berapa kas yang masih ada di tangan sales". Kas yang ditagih Juli dan belum
     * disetor sampai sekarang tetap harus muncul.</p>
     *
     * <p>{@code transfer_amount} sengaja TIDAK ikut — uang yang masuk rekening tidak
     * pernah perlu disetor, dan menjumlahkannya membuat KPI ini melaporkan uang yang
     * sudah sampai ke owner sebagai uang yang belum sampai.</p>
     *
     * <p><b>Dua saringan ditambahkan 15 Agu 2026, saat jalur TULIS kuitansi dibuka</b> —
     * sampai hari itu tabelnya kosong sehingga keduanya tak bergejala:</p>
     *
     * <ol>
     *   <li><b>{@code r.tripId is not null}.</b> Kuitansi KANTOR (§8.5a) mencatat uang
     *       yang diterima owner SENDIRI — outlet menyetorkannya langsung, tunai di kantor
     *       maupun transfer. Uang itu tidak pernah singgah di tangan sales, jadi
     *       menghitungnya sebagai "belum disetor" membuat owner menagih setoran kepada
     *       dirinya sendiri, dan angkanya tidak akan pernah bisa dinolkan oleh penutupan
     *       trip mana pun.</li>
     *   <li><b>{@code status = ACTIVE}.</b> Kuitansi yang di-{@code VOID} adalah
     *       penerimaan yang dibatalkan; uangnya tidak pernah jadi ada, sehingga tak ada
     *       yang perlu disetor. {@link #sumByTrips} sudah menyaringnya sejak awal, dan
     *       selama keduanya berbeda aturan, dua angka yang dibaca dari satu kejadian yang
     *       sama bisa saling bertentangan di layar.</li>
     * </ol>
     */
    @Query("""
            select coalesce(sum(r.cashAmount), 0L) from Receipt r
            where r.tripId is not null
              and r.status = com.anekasnack.sales.entity.ReceiptStatus.ACTIVE
            """)
    long sumCashAmount();

    /**
     * Uang tunai &amp; transfer yang diterima per TRIP, untuk sekumpulan trip sekaligus —
     * bahan {@code SalesTripClient.totalsByTrips} (ringkasan trip, API_CONTRACT §6.1).
     *
     * <p>Hanya receipt {@code ACTIVE}. Receipt yang di-{@code VOID} adalah penerimaan yang
     * dibatalkan; menghitungnya membuat owner menagih setoran atas uang yang tidak pernah
     * jadi diterima. {@link #sumCashAmount} di atas kini menyaring hal yang sama
     * (15 Agu 2026) — sebelumnya tidak, dan selama itu dua angka yang lahir dari satu
     * kejadian yang sama bisa saling bertentangan di layar.</p>
     *
     * <p>Penyaring {@code r.tripId in :tripIds} sekaligus membuang kuitansi KANTOR
     * (§8.5a) tanpa penjaga tambahan: {@code tripId}-nya NULL, dan NULL tak pernah cocok
     * dengan {@code IN} apa pun. Itu memang benar — uang yang disetor langsung ke owner
     * bukan bagian dari rekonsiliasi setoran trip.</p>
     *
     * <p><b>Sejak 19 Agu 2026 ia juga menjadi sumber dua KPI dashboard sales</b>
     * ({@code totalCollected} dan {@code cashOnHand}, §14.3) lewat
     * {@code SalesTripClient.totalsByTrip}. Varian ber-rentang
     * {@code sumCollectedByTripsBetween} yang dulu melayani dashboard itu DIHAPUS pada
     * tanggal yang sama, bersama {@code ?period=}: dashboard sales adalah potret trip
     * berjalan, bukan laporan periode. Yang penting dari penyatuan itu bukan penghematan
     * satu query melainkan bahwa "kas yang harus disetor" di ponsel sales dan angka
     * rekonsiliasi saat trip ditutup lahir dari SATU perhitungan — dua salinan yang
     * berselisih akan dipertengkarkan di meja setoran, dan tak ada satu pun yang bisa
     * dibuktikan benar.</p>
     *
     * <p>Trip tanpa penerimaan cukup ABSEN dari hasil; pemanggil menganggapnya nol.</p>
     */
    @Query("""
            select new com.anekasnack.sales.repository.TripReceiptTotals(
                       r.tripId,
                       coalesce(sum(r.cashAmount), 0L),
                       coalesce(sum(r.transferAmount), 0L))
            from Receipt r
            where r.tripId in :tripIds
              and r.status = com.anekasnack.sales.entity.ReceiptStatus.ACTIVE
            group by r.tripId
            """)
    List<TripReceiptTotals> sumByTrips(@Param("tripIds") Collection<UUID> tripIds);

    /**
     * Kuitansi yang diterima pada {@code [from, to)} untuk ekspor Laporan Penjualan
     * (UC-O-26 §19), terlama dulu.
     *
     * <p><b>Kuitansi {@code VOID} IKUT</b>, tanpa saringan status sama sekali. Uang yang
     * pernah dicatat lalu dibatalkan adalah kejadian yang harus bisa dijelaskan, bukan
     * kejadian yang dihapus dari laporan — alasan yang sama dengan invoice {@code VOID}.
     * Kolom {@code status} + {@code voidedAt} karena itu wajib ikut tercetak; tanpanya
     * pembaca menjumlahkan pembatalan sebagai uang yang benar-benar diterima.
     *
     * <p>Batas atas EKSKLUSIF, urutan MENAIK — alasan yang sama seperti
     * {@code InvoiceRepository.searchForExport}.
     */
    @Query("""
            select r from Receipt r
            where r.receivedAt >= :from
              and r.receivedAt < :to
              and (:outletId is null or r.outletId = :outletId)
            order by r.receivedAt asc
            """)
    List<Receipt> searchForExport(@Param("from") LocalDateTime from,
                                  @Param("to") LocalDateTime to,
                                  @Param("outletId") UUID outletId,
                                  Pageable pageable);

    /**
     * Rekap penerimaan atas SELURUH hasil saringan.
     *
     * <p><b>Kuitansi {@code VOID} sengaja TIDAK dijumlahkan</b> di sini, berbeda dari
     * {@link #searchForExport} yang memuatnya sebagai baris. Pembedaan itu disengaja:
     * daftarnya menjawab "apa yang pernah tercatat", rekapnya menjawab "berapa uang yang
     * benar-benar masuk" — dan rekap yang memuat pembatalan akan melaporkan uang yang tak
     * pernah ada. Perakit berkas WAJIB menuliskan pembedaan ini di sheet Ringkasan;
     * pembaca yang menjumlahkan sendiri kolom daftarnya akan mendapat angka lain, dan
     * selisih yang tak dijelaskan pada laporan keuangan terbaca sebagai kesalahan.
     */
    @Query("""
            select new com.anekasnack.sales.repository.ReceiptExportTotal(
                       count(r),
                       coalesce(sum(r.cashAmount), 0L),
                       coalesce(sum(r.transferAmount), 0L))
            from Receipt r
            where r.receivedAt >= :from
              and r.receivedAt < :to
              and (:outletId is null or r.outletId = :outletId)
              and r.status = com.anekasnack.sales.entity.ReceiptStatus.ACTIVE
            """)
    ReceiptExportTotal sumForExport(@Param("from") LocalDateTime from,
                          @Param("to") LocalDateTime to,
                          @Param("outletId") UUID outletId);
}
