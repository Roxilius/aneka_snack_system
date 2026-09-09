package com.anekasnack.sales.repository;

import com.anekasnack.sales.entity.Invoice;
import com.anekasnack.sales.entity.InvoiceStatus;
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
 * Invoice — SISI BACA saja (API_CONTRACT §8). Penerbitan invoice lahir dari alur
 * balance stock di modul penjualan lapangan, bukan dari layar back-office.
 */
public interface InvoiceRepository extends JpaRepository<Invoice, UUID> {

    /**
     * Riwayat transaksi satu outlet, terbaru dulu.
     *
     * <p>Urutan ditetapkan di query, bukan diserahkan ke {@code Pageable}: kartu
     * "Transaksi Terakhir" hanya menampilkan beberapa baris teratas, dan urutan yang
     * bisa diganti pemanggil membuat "terakhir" berarti hal berbeda di tiap layar.</p>
     */
    /**
     * <p><b>{@code outletId} boleh null sejak 12 Agu 2026.</b> Invoice WALK-IN punya
     * {@code outlet_id IS NULL} — di sini nullable-nya hanya konvensi kolom, TANPA
     * CHECK penjaga seperti {@code quotations_walk_in_or_outlet} pada quotation yang
     * melahirkannya. Predikat lama {@code i.outletId = :outletId}
     * tidak pernah benar untuk baris itu — {@code NULL = ?} selalu unknown di SQL.
     * Akibatnya penjualan walk-in bisa TERCATAT tapi tak pernah TERBACA: uangnya
     * masuk database lalu hilang dari setiap layar. {@code tripId} adalah jalan
     * masuknya, sebab {@code invoices.trip_id} NOT NULL termasuk untuk walk-in.</p>
     */
    /**
     * <p><b>{@code activityId} ditambahkan 14 Agu 2026</b> untuk halaman detail kunjungan,
     * yang butuh invoice LENGKAP beserta barisnya — {@code QuotationResponse.invoice} hanya
     * membawa ringkasan tanpa item.</p>
     *
     * <p>Penyaringnya MENEMBUS quotation ({@code i.quotation.activity.id}), bukan lewat
     * kolom sendiri: {@code invoices} memang tak punya {@code activity_id}, dan
     * menambahkannya menduplikasi rantai {@code invoice → quotation → activity} yang sudah
     * ada di skema — dua sumber kebenaran yang bisa menyimpang begitu salah satunya lupa
     * diperbarui.</p>
     *
     * <p><b>Join-nya ditulis EKSPLISIT sebagai {@code left join}</b>, bukan diserahkan ke
     * jalur implisit {@code i.quotation.activity.id}. Hibernate menerjemahkan jalur
     * implisit di klausa {@code where} menjadi INNER join, dan join itu ikut berlaku
     * bahkan ketika {@code :activityId} null — akibatnya invoice yang quotation-nya tak
     * bertaut kunjungan (walk-in, atau data lama) hilang diam-diam dari daftar yang sama
     * sekali tidak menyaring menurut kunjungan.</p>
     */
    /**
     * <p><b>{@code statuses} ditambahkan 14 Agu 2026</b> untuk halaman
     * {@code /owner/receivables/{outletId}}, yang butuh invoice BEREDAR saja
     * ({@code UNPAID} + {@code PARTIAL}). Endpoint {@code /receivables/{outletId}/invoices}
     * tersendiri sengaja TIDAK dibuat (§13.2): ia jalur baca invoice KEDUA, dan aturan
     * "mana yang dianggap beredar" akan hidup di dua tempat.</p>
     *
     * <p><b>{@code statuses} WAJIB terisi — TIDAK boleh null maupun kosong</b>, berbeda
     * dari ketiga parameter di atasnya. Pemanggil yang tidak menyaring mengirim
     * SELURUH konstanta {@link com.anekasnack.sales.entity.InvoiceStatus}, sehingga
     * predikatnya selalu berbentuk {@code i.status in :statuses}. Dua hal yang tidak bisa
     * ditempuh: {@code in ()} kosong bukan SQL yang sah, dan penjaga
     * {@code :statuses is null} tidak bisa diandalkan pada parameter KOLEKSI — Hibernate
     * mengembangkan koleksi menjadi daftar literal sebelum predikatnya dievaluasi,
     * sehingga bentuk yang lolos pada parameter skalar justru pecah di sini.</p>
     */
    @Query("""
            select i from Invoice i
            left join i.quotation q
            left join q.activity a
            where (:outletId is null or i.outletId = :outletId)
              and (:tripId is null or i.tripId = :tripId)
              and (:activityId is null or a.id = :activityId)
              and i.status in :statuses
            order by i.issuedAt desc
            """)
    Page<Invoice> search(@Param("outletId") UUID outletId,
                         @Param("tripId") UUID tripId,
                         @Param("activityId") UUID activityId,
                         @Param("statuses") Collection<InvoiceStatus> statuses,
                         Pageable pageable);

    /**
     * Ringkasan penjualan satu outlet sejak sebuah waktu — dihitung DB, bukan dengan
     * menjumlahkan halaman invoice di layar (conventions.md §1: angka agregat selalu
     * dari backend; daftar di layar hanya memuat satu halaman).
     *
     * <p>{@code VOID} dikecualikan: invoice yang dibatalkan bukan penjualan, dan
     * memasukkannya membuat KPI 30 hari melaporkan uang yang tidak pernah ada.</p>
     */
    @Query("""
            select new com.anekasnack.sales.repository.SalesTotal(
                       coalesce(sum(i.totalAmount), 0L), count(i))
            from Invoice i
            where i.outletId = :outletId
              and i.issuedAt >= :since
              and i.status <> com.anekasnack.sales.entity.InvoiceStatus.VOID
            """)
    SalesTotal sumSince(@Param("outletId") UUID outletId, @Param("since") LocalDateTime since);

    /**
     * Ringkasan penjualan SE-PERUSAHAAN pada rentang {@code [from, to)} — dasar KPI
     * dashboard owner (API_CONTRACT §14.1).
     *
     * <p>Terpisah dari {@link #sumSince} yang mewajibkan {@code outletId}: menjadikan
     * outlet opsional di satu method berarti sebuah salah ketik {@code null} diam-diam
     * mengubah "penjualan satu toko" menjadi "penjualan seluruh perusahaan". Dua nama
     * berbeda untuk dua pertanyaan berbeda.</p>
     *
     * <p>Batas atas EKSKLUSIF supaya periode berurutan tidak menghitung ganda transaksi
     * yang jatuh persis di perbatasan tengah malam. {@code VOID} dikecualikan, alasan
     * yang sama dengan {@link #sumSince}.</p>
     *
     * <p><b>Batasnya {@code LocalDateTime} berisi UTC</b>, dan itu hanya benar selama JVM
     * berjalan di UTC — dijamin {@code UtcTimeZoneVerifier} yang menolak boot bila tidak.
     * Alasannya: parameter {@code LocalDateTime} ditafsirkan di zona JVM saat di-bind,
     * sehingga di server WIB jendelanya mundur 7 jam dan invoice 31 Juli ikut terhitung
     * sebagai penjualan Agustus (terukur pada database nyata, 11 Agu 2026). {@code Instant}
     * tidak bisa dipakai di sini — Hibernate menolaknya terhadap atribut
     * {@code LocalDateTime} ({@code QueryArgumentException}).</p>
     */
    @Query("""
            select new com.anekasnack.sales.repository.SalesTotal(
                       coalesce(sum(i.totalAmount), 0L), count(i))
            from Invoice i
            where i.issuedAt >= :from
              and i.issuedAt < :to
              and i.status <> com.anekasnack.sales.entity.InvoiceStatus.VOID
            """)
    SalesTotal sumBetween(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);

    /**
     * Penjualan per HARI KALENDER pada zona {@code zoneId} — sumber grafik tren (§14.1).
     *
     * <p>Native, bukan JPQL: {@code AT TIME ZONE} tidak ada di JPQL, dan tanpa itu
     * pengelompokan terjadi di UTC — penjualan pukul 00:00–07:00 WIB akan jatuh ke
     * batang "kemarin" pada grafik yang sumbunya dibaca sebagai WIB.</p>
     *
     * <p>Dua kali {@code AT TIME ZONE} memang disengaja: kolomnya
     * {@code timestamp without time zone} berisi UTC (DB_SCHEMA §1), jadi yang pertama
     * memberitahu Postgres bahwa angka itu UTC, yang kedua memindahkannya ke zona
     * tampilan. Satu saja menghasilkan pergeseran diam-diam sebesar offset zona.</p>
     *
     * <p>Perhatikan bahwa {@code AT TIME ZONE} hanya ada di SELECT (untuk menentukan
     * batang mana), TIDAK di WHERE: memfungsikan kolom pada penyaringan membuat
     * predikatnya non-sargable dan index {@code issued_at} berhenti terpakai. Batasnya
     * ikut aturan {@link #sumBetween}.</p>
     *
     * <p>Hari tanpa transaksi TIDAK muncul sebagai baris (sifat {@code group by});
     * pemanggil yang mengisinya dengan nol.</p>
     */
    @Query(value = """
            SELECT (i.issued_at AT TIME ZONE 'UTC' AT TIME ZONE :zoneId)::date AS bucket_date,
                   COALESCE(SUM(i.total_amount), 0)                            AS amount
            FROM sales.invoices i
            WHERE i.issued_at >= :from
              AND i.issued_at < :to
              AND i.status <> 'VOID'
            GROUP BY 1
            ORDER BY 1
            """, nativeQuery = true)
    List<SalesDayRow> sumByDayBetween(@Param("from") LocalDateTime from,
                                      @Param("to") LocalDateTime to,
                                      @Param("zoneId") String zoneId);

    /**
     * Invoice terbaru SE-PERUSAHAAN, terbaru dulu — kartu "Transaksi Terakhir" (§14.1).
     *
     * <p>Urutan ditetapkan di query dengan alasan yang sama seperti
     * {@link #findByOutletId}: "terakhir" harus berarti hal yang sama di setiap layar.
     * Jumlah baris dibatasi pemanggil lewat {@code Pageable}.</p>
     */
    @Query("""
            select i from Invoice i
            where i.status <> com.anekasnack.sales.entity.InvoiceStatus.VOID
            order by i.issuedAt desc
            """)
    List<Invoice> findRecent(Pageable pageable);

    /**
     * Invoice yang lahir dari sekumpulan quotation — mengisi
     * {@code QuotationResponse.invoice}.
     *
     * <p>Rantai `activity → quotation → invoice` sudah ada di skema
     * ({@code invoices.quotation_id} NOT NULL) tetapi tak pernah dibaca siapa pun sampai
     * halaman detail kunjungan dibuat (14 Agu 2026). Diambil BATCH untuk seluruh halaman,
     * bukan per quotation.</p>
     */
    @Query("select i from Invoice i where i.quotation.id in :quotationIds")
    List<Invoice> findByQuotationIdIn(@Param("quotationIds") Collection<UUID> quotationIds);

    /**
     * Tagihan yang TERBIT di sebuah trip — muatan dokumen kunjungan
     * ({@code VisitDocumentSlice.InvoiceSlice}, 1 Sep 2026).
     *
     * <p><b>Berbeda dari {@link #findOutstandingByTripIds}, dan bedanya adalah alasan query
     * ini ada.</b> Yang di sana melayani PENAGIHAN, jadi ia membuang yang sudah lunas — sisanya
     * nol dan tak ada yang bisa ditagih. Yang di sini melayani RIWAYAT: tagihan yang menghilang
     * dari lini masa tepat pada saat ia dibayar menghapus kejadian yang paling ingin dilihat
     * pembacanya, dan tak ada satu pun tanda bahwa ada yang hilang. Karena itu {@code PAID}
     * IKUT.</p>
     *
     * <p><b>Hanya {@code VOID} yang dibuang</b> — aturan yang sama dengan {@link #sumBetween}
     * dan seluruh jalur baca penjualan lain: tagihan yang dibatalkan bukan tagihan. Penyaring
     * yang sama juga dipakai {@code QuotationRepository.findVisitDocumentsByTrip}, sehingga
     * slip batal dan tagihan batal hilang bersamaan dari muatan yang sama — slip yang tinggal
     * sementara tagihannya lenyap akan terbaca sebagai dokumen yang tak pernah menagih.</p>
     *
     * <p>Terurut {@code issuedAt} MENAIK, sama dengan slip: urutan penerbitan sebagaimana ia
     * terjadi, ditetapkan server supaya pemanggil tidak melahirkan urutan keduanya sendiri.</p>
     */
    @Query("""
            select i from Invoice i
            where i.tripId = :tripId
              and i.status <> com.anekasnack.sales.entity.InvoiceStatus.VOID
            order by i.issuedAt asc
            """)
    List<Invoice> findVisitDocumentsByTrip(@Param("tripId") UUID tripId);

    /**
     * Tagihan yang DITERBITKAN sebuah kunjungan — bahan pembatalan (§7.4).
     *
     * <p>Berbeda dari {@link #findByQuotationIdIn}, dan justru selisih itulah alasan kolom
     * {@code invoices.activity_id} ada. Balance stock di kunjungan B menerbitkan tagihan atas
     * slip milik kunjungan A: lewat rantai quotation tagihan itu terbaca milik A, padahal yang
     * melahirkannya B — dan pembatalan B harus mem-{@code VOID}-nya, sebab angkanya lahir dari
     * perhitungan "laku = dikirim − diretur" yang barusan dibatalkan.</p>
     *
     * <p>Pemanggilnya menggabungkan hasil kedua method ini; irisannya (jalur direct sale,
     * yang penerbit dan pemilik slipnya sama) dibuang dengan {@code Set}.</p>
     */
    @Query("select i from Invoice i where i.activityId = :activityId")
    List<Invoice> findByActivityId(@Param("activityId") UUID activityId);

    /**
     * Invoice BEREDAR pada sekumpulan trip — bahan
     * {@code SalesTripClient.outstandingInvoicesByTrips} untuk paket {@code /sync/pull}
     * (§15.1).
     *
     * <p><b>Constructor expression ke proyeksi, bukan {@code List<Invoice>} yang
     * dipetakan di service:</b> yang dikirim ke perangkat hanya sebelas kolom, sedangkan
     * memuat entity berarti ikut menyeret {@code quotation} beserta rantainya. Bentuk ini
     * juga membuat {@code outstandingAmount} lahir dari SQL yang sama dengan penyaring
     * statusnya, sehingga baris bersisa nol mustahil ikut.</p>
     *
     * <p>Proyeksinya {@link OutstandingInvoiceRow} — milik repository dan masih membawa
     * {@code InvoiceStatus} apa adanya, BUKAN slice kontrak yang String. Penerjemahan
     * enum→String dikerjakan di service, bukan diselipkan ke HQL: bentuk seperti
     * {@code str(status)} membuat kebenaran kontrak lintas modul bergantung pada dialek
     * database, dan yang gagal karenanya baru terlihat saat runtime.</p>
     *
     * <p><b>Statusnya ditulis sebagai konstanta, bukan diterima sebagai parameter.</b>
     * Definisi "beredar" di seluruh modul ini adalah {@code UNPAID} + {@code PARTIAL}
     * (lihat {@code ReceivableRepository}); menjadikannya parameter berarti jalur sinkron
     * bisa memakai definisi lain tanpa ada yang menyadarinya, dan yang terlihat di ponsel
     * sales bukan galat melainkan daftar tagihan yang berbeda dari layar owner.
     * {@code VOID} otomatis gugur — invoice batal bukan tagihan.</p>
     *
     * <p>{@code order by} di query, bukan lewat {@code Pageable} (alasan yang sama dengan
     * {@link #search}): "paling mendesak" harus berarti hal yang sama di setiap layar.
     * {@code nulls last} disebut eksplisit — invoice tunai/walk-in tak berjatuh tempo, dan
     * mengandalkan perilaku baku membuat urutannya bergantung pada arah sort yang
     * kebetulan dipakai.</p>
     */
    @Query("""
            select new com.anekasnack.sales.repository.OutstandingInvoiceRow(
                       i.id, i.docNo, i.tripId, i.outletId,
                       i.totalAmount, i.paidAmount, i.totalAmount - i.paidAmount,
                       i.status, i.issuedAt, i.createdTz, i.dueDate)
            from Invoice i
            where i.tripId in :tripIds
              and i.status in (com.anekasnack.sales.entity.InvoiceStatus.UNPAID,
                               com.anekasnack.sales.entity.InvoiceStatus.PARTIAL)
            order by i.dueDate asc nulls last, i.issuedAt asc
            """)
    List<OutstandingInvoiceRow> findOutstandingByTripIds(
            @Param("tripIds") Collection<UUID> tripIds);

    /**
     * Penjualan &amp; sisa piutang per TRIP, untuk sekumpulan trip sekaligus — bahan
     * {@code SalesTripClient.totalsByTrips} (ringkasan trip, API_CONTRACT §6.1).
     *
     * <p>Batch dan {@code group by}, bukan satu query per trip: pemanggilnya melabeli
     * satu halaman daftar trip, dan versi per-baris menjadi N+1 lintas modul.</p>
     *
     * <p>{@code VOID} dikecualikan dari KEDUA angka, alasan yang sama dengan
     * {@link #sumSince}. Piutang hanya dari invoice {@code UNPAID}/{@code PARTIAL} —
     * yang sudah {@code PAID} bersisa nol, dan menyertakannya hanya menambah kolom nol
     * yang harus dijelaskan.</p>
     *
     * <p>Trip tanpa satu pun invoice cukup ABSEN dari hasil; pemanggil menganggapnya nol.</p>
     */
    @Query("""
            select new com.anekasnack.sales.repository.TripInvoiceTotals(
                       i.tripId,
                       coalesce(sum(i.totalAmount), 0L),
                       coalesce(sum(case when i.status in (
                                             com.anekasnack.sales.entity.InvoiceStatus.UNPAID,
                                             com.anekasnack.sales.entity.InvoiceStatus.PARTIAL)
                                         then i.totalAmount - i.paidAmount else 0L end), 0L))
            from Invoice i
            where i.tripId in :tripIds
              and i.status <> com.anekasnack.sales.entity.InvoiceStatus.VOID
            group by i.tripId
            """)
    List<TripInvoiceTotals> sumByTrips(@Param("tripIds") Collection<UUID> tripIds);

    /**
     * Penjualan per TRIP yang dibatasi PERIODE — bahan performa sales (UC-O-23 §2.1/§2.2).
     *
     * <p>Terpisah dari {@link #sumByTrips} yang sengaja tanpa rentang. Keduanya menjawab
     * pertanyaan berbeda: yang di sana "berapa yang dibawa pulang trip ini" (dasar setoran,
     * §6.1), yang di sini "berapa yang terjual pada bulan yang sedang dinilai". Menjadikan
     * rentangnya opsional di satu method berarti sebuah {@code null} yang salah ketik
     * diam-diam mengubah laporan periode menjadi laporan sepanjang trip — trip lapangan
     * kerap melintasi pergantian bulan, jadi angkanya memang berbeda, dan tidak ada galat
     * yang menandainya.</p>
     *
     * <p>Penyaringnya {@code issued_at}, yakni stempel waktu DOKUMEN itu sendiri, bukan
     * tanggal trip yang menaunginya: menyaring lewat trip membuat seluruh isi sebuah trip
     * masuk atau keluar periode sekaligus.</p>
     *
     * <p>{@code VOID} dikecualikan dan batas atas EKSKLUSIF, alasan yang sama dengan
     * {@link #sumBetween}; batasnya {@code LocalDateTime} berisi UTC dengan syarat yang sama
     * pula (JVM UTC, dijaga {@code UtcTimeZoneVerifier}).</p>
     *
     * <p>Trip tanpa invoice pada rentang itu cukup ABSEN dari hasil ({@code group by});
     * pemanggil menganggapnya nol.</p>
     */
    @Query("""
            select new com.anekasnack.sales.repository.TripPerformanceTotals(
                       i.tripId,
                       coalesce(sum(i.totalAmount), 0L),
                       count(i))
            from Invoice i
            where i.tripId in :tripIds
              and i.issuedAt >= :from
              and i.issuedAt < :to
              and i.status <> com.anekasnack.sales.entity.InvoiceStatus.VOID
            group by i.tripId
            """)
    List<TripPerformanceTotals> sumByTripsBetween(@Param("tripIds") Collection<UUID> tripIds,
                                                  @Param("from") LocalDateTime from,
                                                  @Param("to") LocalDateTime to);

    /**
     * Invoice terbaru dari sekumpulan trip pada {@code [from, to)}, terbaru dulu — daftar
     * dokumen di halaman drill-down performa sales (§2.2).
     *
     * <p>Batas jumlah baris diterapkan pemanggil lewat {@code Pageable} dan dijalankan DB
     * sebagai {@code LIMIT}, bukan dengan menarik seluruh invoice lalu memotong list di
     * service. Urutan ditetapkan di query dengan alasan yang sama seperti
     * {@link #findRecent}: "terbaru" harus berarti hal yang sama di setiap layar.</p>
     *
     * <p>Sengaja TIDAK menumpang {@link #search}, yang menyaring per SATU trip dan
     * mengembalikan {@code Page}: halaman ini merangkum beberapa trip sekaligus, dan
     * cacah total yang dihitung {@code Page} adalah query kedua yang hasilnya tidak
     * dipakai — daftarnya memang hanya memajang 20 baris terbaru, bukan paginasi.</p>
     */
    @Query("""
            select i from Invoice i
            where i.tripId in :tripIds
              and i.issuedAt >= :from
              and i.issuedAt < :to
              and i.status <> com.anekasnack.sales.entity.InvoiceStatus.VOID
            order by i.issuedAt desc
            """)
    List<Invoice> findRecentByTrips(@Param("tripIds") Collection<UUID> tripIds,
                                    @Param("from") LocalDateTime from,
                                    @Param("to") LocalDateTime to,
                                    Pageable pageable);

    /**
     * Σ sisa tagihan yang lahir dari satu kunjungan — penjaga penutupan walk-in
     * (§10.A.1, 26 Agu 2026).
     *
     * <p>Ditanyakan lewat quotation, bukan kolom {@code activity_id} di invoice: invoice
     * tidak punya kolom itu, dan tautannya memang lewat slip yang melahirkannya
     * ({@code invoices.quotation_id} NOT NULL). Satu query agregat, bukan menarik seluruh
     * invoice lalu menjumlahkannya di service — yang dibutuhkan pemanggil cuma satu angka,
     * dan barisnya tidak pernah dipakai untuk apa pun.</p>
     *
     * <p>{@code VOID} dikecualikan: tagihan yang dibatalkan bukan uang yang masih ditunggu,
     * dan menahan penutupan karenanya berarti penjualan yang koreksinya sudah benar tak
     * pernah bisa ditutup. {@code coalesce} untuk kunjungan yang belum menerbitkan tagihan
     * sama sekali — {@code SUM} atas himpunan kosong bernilai null, dan null yang dibalas ke
     * {@code long} melempar NPE saat unboxing, persis pada checkout tanpa penjualan yang
     * justru bentuk paling lazim.</p>
     */
    @Query("""
            select coalesce(sum(i.totalAmount - i.paidAmount), 0L) from Invoice i
            where i.quotation.activity.id = :activityId
              and i.status <> com.anekasnack.sales.entity.InvoiceStatus.VOID
            """)
    long sumOutstandingByActivity(@Param("activityId") UUID activityId);

    /**
     * Invoice yang terbit pada {@code [from, to)} untuk ekspor Laporan Penjualan
     * (UC-O-26 §19).
     *
     * <p><b>Terpisah dari {@link #search} walau saringannya mirip.</b> Tiga bedanya
     * menentukan: batas atasnya EKSKLUSIF supaya dua periode berurutan tidak menghitung
     * ganda invoice di perbatasan; urutannya MENAIK sebab berkas dibaca dari awal periode
     * ke akhir; dan {@code statuses} adalah KUMPULAN, bukan satu nilai — laporan pajak
     * kerap meminta beberapa status sekaligus.
     *
     * <p><b>{@code VOID} ikut bila diminta</b>, menyimpang dari {@code sumBetween} dan
     * seluruh agregat modul ini yang selalu membuangnya. Sebabnya pembacanya berbeda:
     * berkas ini diserahkan ke pemeriksa pajak, dan nomor dokumen yang BOLONG justru yang
     * paling perlu bisa dijelaskan. Kolom {@code status} karena itu selalu ikut tercetak.
     *
     * <p>{@code statuses} kosong berarti SEMUA — dijaga {@code :#{#statuses == null}}, sebab
     * {@code in ()} pada koleksi kosong adalah SQL yang tidak sah di PostgreSQL. Pemanggil
     * mengirim {@code null}, bukan koleksi kosong.
     *
     * <p>Batasnya {@code LocalDateTime} berisi UTC dengan syarat yang sama seperti
     * {@link #sumBetween}: parameter {@code Instant} ditolak Hibernate untuk kolom
     * {@code timestamp without time zone}, dan pemanggil yang mengonversinya di satu tempat
     * adalah satu-satunya bentuk yang tidak menggeser batas periode sejauh offset zona.
     */
    @Query("""
            select i from Invoice i
            where i.issuedAt >= :from
              and i.issuedAt < :to
              and (:outletId is null or i.outletId = :outletId)
              and (:statuses is null or i.status in :statuses)
            order by i.issuedAt asc
            """)
    List<Invoice> searchForExport(@Param("from") LocalDateTime from,
                                  @Param("to") LocalDateTime to,
                                  @Param("outletId") UUID outletId,
                                  @Param("statuses") Collection<InvoiceStatus> statuses,
                                  Pageable pageable);

    /**
     * Rekap invoice atas SELURUH hasil saringan — bukan atas baris yang terambil, yang
     * dibatasi {@code maxRows}.
     *
     * <p>Penyaringnya WAJIB tetap identik dengan {@link #searchForExport}. Rekap yang
     * penyaringnya menyimpang dari daftarnya adalah cacat yang paling sulit terlihat: kedua
     * angka masuk akal sendiri-sendiri, dan hanya selisihnya yang salah — pada berkas yang
     * sudah diserahkan ke akuntan.
     */
    @Query("""
            select new com.anekasnack.sales.repository.InvoiceExportTotal(
                       count(i),
                       coalesce(sum(i.totalAmount), 0L),
                       coalesce(sum(i.paidAmount), 0L))
            from Invoice i
            where i.issuedAt >= :from
              and i.issuedAt < :to
              and (:outletId is null or i.outletId = :outletId)
              and (:statuses is null or i.status in :statuses)
            """)
    InvoiceExportTotal sumForExport(@Param("from") LocalDateTime from,
                          @Param("to") LocalDateTime to,
                          @Param("outletId") UUID outletId,
                          @Param("statuses") Collection<InvoiceStatus> statuses);
}
