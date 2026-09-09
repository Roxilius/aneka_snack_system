package com.anekasnack.sales.repository;

import com.anekasnack.sales.entity.Invoice;
import com.anekasnack.sales.entity.InvoiceStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

/**
 * Piutang per outlet — DIHITUNG di sini, bukan dibaca dari view database.
 *
 * <p>Sebelumnya aturannya hidup di VIEW {@code sales.receivables} (V004). View itu
 * dibuang bersama perubahan ini: sejak keputusan 8 Agu 2026 melarang view lintas modul,
 * ia tersisa sebagai satu-satunya view agregat di sistem dan DEV_TASKS sendiri sudah
 * menandainya "utang". Menyimpannya berarti dua tempat berbeda tempat aturan piutang
 * bisa ditulis, dan yang berikutnya menulis pasti memilih salah satu tanpa tahu yang lain
 * ada.</p>
 *
 * <p>Native, bukan JPQL: {@code COUNT(...) FILTER (WHERE ...)} dan {@code BOOL_OR}
 * tidak ada di JPQL. Ini SATU-SATUNYA tempat SQL piutang ditulis — pembaca berikutnya
 * (dashboard owner, layar piutang, {@code /sync/pull}) memanggil repository ini, bukan
 * menyusun ulang aturannya.</p>
 */
public interface ReceivableRepository extends JpaRepository<Invoice, UUID> {

    /**
     * Ringkasan piutang satu outlet. SELALU mengembalikan satu baris — subquery agregat
     * tanpa {@code GROUP BY} menghasilkan satu baris meski outletnya belum pernah
     * bertransaksi, sehingga pemanggil tidak perlu menangani "tidak ada baris" sebagai
     * kasus terpisah.
     *
     * <p>Saldo kredit DICABUT 14 Agu 2026 bersama seluruh fitur refund (V011 §3.9).
     * Query ini dulu me-LEFT JOIN {@code customer_credit_balances} dan mengurangkannya
     * dari tunggakan, sehingga sebaris saldo yang tak punya jalan lahir tetap sanggup
     * memperkecil piutang yang dipajang. {@code netReceivable} ikut dibuang: selama
     * kredit tak ada, ia selalu sama dengan {@code outstandingAmount}.</p>
     *
     * <p>Ambang OVERDUE 30 hari mengikuti definisi lama apa adanya (API_CONTRACT §13.1).</p>
     */
    @Query(value = """
            SELECT
                COALESCE(inv.cnt, 0)                                                  AS outstanding_invoice_count,
                COALESCE(inv.outstanding, 0)                                          AS outstanding_amount,
                inv.oldest_due_date                                                   AS oldest_due_date,
                CASE
                    WHEN inv.oldest_due_date < CURRENT_DATE - INTERVAL '30 days' THEN 'OVERDUE'
                    WHEN COALESCE(inv.outstanding, 0) = 0                        THEN 'PAID'
                    WHEN inv.has_partial                                         THEN 'PARTIAL'
                    ELSE 'PENDING'
                END                                                                   AS status
            FROM (
                SELECT COUNT(*)                                    AS cnt,
                       COALESCE(SUM(total_amount - paid_amount), 0) AS outstanding,
                       MIN(due_date)                                AS oldest_due_date,
                       BOOL_OR(status = 'PARTIAL')                  AS has_partial
                FROM sales.invoices
                WHERE outlet_id = :outletId
                  AND status IN ('UNPAID', 'PARTIAL')
            ) inv
            """, nativeQuery = true)
    ReceivableSummary summarize(@Param("outletId") UUID outletId);

    /**
     * Versi BATCH {@link #summarize} — rekap piutang untuk SEKUMPULAN outlet sekaligus,
     * bahan {@code SalesReceivableClient.summarizeByOutlets} dan paket {@code /sync/pull}
     * (§15.1).
     *
     * <p><b>Aturannya WAJIB tetap identik dengan {@link #summarize}</b>: ambang
     * {@code OVERDUE} 30 hari, definisi "beredar" {@code UNPAID}+{@code PARTIAL}, dan
     * pemilihan status yang sama. Dua salinan aturan piutang yang menyimpang akan membuat
     * angka di ponsel sales berbeda dari angka di layar owner — dan yang berselisih itu
     * dibaca oleh dua orang yang saling menagih, tanpa satu pun dari keduanya melihat
     * tanda kesalahan.</p>
     *
     * <p><b>Satu perbedaan yang disengaja: TIDAK ada baris untuk outlet lunas.</b>
     * {@link #summarize} membungkus agregatnya dalam subquery tanpa {@code GROUP BY}
     * supaya selalu melahirkan satu baris — jalur itu menjawab "berapa piutang outlet
     * INI" dan wajib bisa menjawab nol/{@code PAID}. Yang ini {@code GROUP BY}: outlet
     * tanpa invoice beredar tidak melahirkan grup, jadi status {@code PAID} tidak pernah
     * muncul di sini. Pemanggil menerjemahkan absen sebagai "tidak ada piutang".</p>
     *
     * <p>Native dengan alasan yang sama seperti seluruh kelas ini: {@code BOOL_OR} tidak
     * ada di JPQL.</p>
     */
    @Query(value = """
            SELECT i.outlet_id                                                  AS "outletId",
                   COUNT(*)::int                                                AS "outstandingInvoiceCount",
                   COALESCE(SUM(i.total_amount - i.paid_amount), 0)::bigint     AS "outstandingAmount",
                   MIN(i.due_date)                                              AS "oldestDueDate",
                   CASE
                       WHEN MIN(i.due_date) < CURRENT_DATE - INTERVAL '30 days' THEN 'OVERDUE'
                       WHEN BOOL_OR(i.status = 'PARTIAL')                       THEN 'PARTIAL'
                       ELSE 'PENDING'
                   END                                                          AS "status"
            FROM sales.invoices i
            WHERE i.status IN ('UNPAID', 'PARTIAL')
              AND i.outlet_id IN (:outletIds)
            GROUP BY i.outlet_id
            """, nativeQuery = true)
    List<OutletReceivableRow> summarizeByOutlets(@Param("outletIds") Collection<UUID> outletIds);

    /**
     * Sisa piutang SELURUH perusahaan — KPI "Total Piutang" dashboard owner (§14.1).
     *
     * <p>Penjumlahan per outlet TIDAK lagi dibutuhkan sejak saldo kredit dicabut
     * (14 Agu 2026): tanpa kredit, tak ada kelebihan bayar satu pelanggan yang bisa
     * menutupi tunggakan pelanggan lain, sehingga Σ sisa seluruh invoice sudah sama
     * dengan Σ piutang per outlet. Aturannya tetap identik dengan {@link #summarize}
     * supaya angka dashboard selalu sama dengan jumlah baris di layar piutang.</p>
     *
     * <p>Invoice walk-in ({@code outlet_id IS NULL}) tidak dikecualikan — tunggakannya
     * terhitung utuh alih-alih hilang diam-diam.</p>
     */
    @Query(value = """
            SELECT COALESCE(SUM(total_amount - paid_amount), 0)
            FROM sales.invoices
            WHERE status IN ('UNPAID', 'PARTIAL')
            """, nativeQuery = true)
    long sumNetReceivable();

    /**
     * Daftar piutang SE-PERUSAHAAN beserta sebaran umurnya — layar {@code /owner/receivables}
     * (UC-O-20, API_CONTRACT §13.1a, PRD FR-AR-04).
     *
     * <p><b>Endpoint yang berbeda dari {@link #summarize}, bukan versi longgarnya.</b>
     * Yang itu menjawab "berapa piutang outlet INI" dan wajib bisa membalas nol/`PAID`;
     * yang ini daftar PEKERJAAN — outlet yang lunas tidak pernah menjadi baris (UC-O-20
     * E1), sebab {@code GROUP BY} hanya melahirkan grup bila ada invoice beredar.</p>
     *
     * <p><b>{@code outlet_id IS NOT NULL} disaring eksplisit.</b> Penjualan walk-in
     * berjalan quotation → invoice → receipt sekali jalan sehingga tak pernah berutang;
     * baris ber-{@code outletId} null adalah tagihan yang tak bisa ditagih siapa pun, dan
     * ia akan lolos {@code GROUP BY} sebagai grup tersendiri kalau tidak dibuang di sini.
     * KPI "Total Piutang" (§14.1) sengaja TIDAK ikut disaring — {@link #sumNetReceivable}
     * menghitung saldo perusahaan, bukan daftar penagihan.</p>
     *
     * <p><b>Umur dihitung sejak {@code issued_at}, bukan sejak jatuh tempo</b> (FR-AR-04).
     * Invarian yang dijaga bentuk SQL-nya: keempat ember menutupi seluruh sumbu umur tanpa
     * celah maupun tumpang tindih, dan semuanya menjumlahkan kolom yang sama — sehingga
     * Σ keempatnya SELALU sama dengan {@code outstandingAmount}.</p>
     *
     * <p><b>Agregatnya dibungkus subquery, lalu disaring di luar.</b> Postgres tidak
     * mengizinkan alias hasil dipakai di {@code HAVING}, jadi tanpa bungkus itu ekspresi
     * {@code CASE} penentu status dan keempat ember harus DITULIS ULANG di klausa
     * penyaring — empat salinan aturan uang yang bisa menyimpang sendiri-sendiri saat
     * salah satunya diperbaiki.</p>
     *
     * <p><b>Setiap parameter opsional dibungkus {@code CAST}.</b> Saat nilainya null,
     * Postgres tidak punya apa pun untuk menyimpulkan tipe parameternya dan menolak query
     * dengan {@code could not determine data type} — kegagalan yang hanya muncul pada
     * pemanggilan TANPA saringan, yakni justru pemakaian yang paling umum.</p>
     *
     * <p><b>Urutan ditetapkan di sini, bukan lewat {@code Pageable}</b> (alasan yang sama
     * seperti {@link InvoiceRepository#search}): "paling mendesak" harus berarti hal yang
     * sama di setiap layar. {@code NULLS LAST} disebut eksplisit — invoice tanpa jatuh
     * tempo bukan yang paling mendesak, dan mengandalkan perilaku baku membuat urutannya
     * bergantung pada arah sort yang kebetulan dipakai.</p>
     *
     * <p><b>Duplikasi dengan {@link #summarizeAging} disengaja dan HARUS dijaga:</b> kedua
     * query memakai penyaring yang sama persis supaya rekap dan daftarnya menjawab
     * pertanyaan yang sama. Mengubah salah satu tanpa yang lain menghasilkan rekap yang
     * menjumlahkan baris yang tidak ditampilkan — dan tak ada yang terlihat salah di
     * layar.</p>
     */
    @Query(value = """
            SELECT t.*
            FROM (
                SELECT i.outlet_id                                                  AS "outletId",
                       COUNT(*)::int                                                AS "outstandingInvoiceCount",
                       COALESCE(SUM(i.total_amount - i.paid_amount), 0)::bigint     AS "outstandingAmount",
                       MIN(i.due_date)                                              AS "oldestDueDate",
                       CASE WHEN CURRENT_DATE - MIN(i.due_date) >= 0
                            THEN CURRENT_DATE - MIN(i.due_date) END                 AS "daysOverdue",
                       CASE
                           WHEN MIN(i.due_date) < CURRENT_DATE - INTERVAL '30 days' THEN 'OVERDUE'
                           WHEN BOOL_OR(i.status = 'PARTIAL')                       THEN 'PARTIAL'
                           ELSE 'PENDING'
                       END                                                          AS "status",
                       COALESCE(SUM(i.total_amount - i.paid_amount) FILTER (
                           WHERE CURRENT_DATE - i.issued_at::date <= 30), 0)::bigint         AS "days0To30",
                       COALESCE(SUM(i.total_amount - i.paid_amount) FILTER (
                           WHERE CURRENT_DATE - i.issued_at::date BETWEEN 31 AND 60), 0)::bigint AS "days31To60",
                       COALESCE(SUM(i.total_amount - i.paid_amount) FILTER (
                           WHERE CURRENT_DATE - i.issued_at::date BETWEEN 61 AND 90), 0)::bigint AS "days61To90",
                       COALESCE(SUM(i.total_amount - i.paid_amount) FILTER (
                           WHERE CURRENT_DATE - i.issued_at::date > 90), 0)::bigint          AS "over90"
                FROM sales.invoices i
                WHERE i.status IN ('UNPAID', 'PARTIAL')
                  AND i.outlet_id IS NOT NULL
                  AND (CAST(:outletId AS uuid) IS NULL OR i.outlet_id = CAST(:outletId AS uuid))
                GROUP BY i.outlet_id
            ) t
            WHERE (CAST(:status AS text) IS NULL OR t."status" = CAST(:status AS text))
              AND (CAST(:dueBefore AS date) IS NULL OR t."oldestDueDate" < CAST(:dueBefore AS date))
              AND (CAST(:bucket AS text) IS NULL OR CASE CAST(:bucket AS text)
                       WHEN 'DAYS_0_30'  THEN t."days0To30"
                       WHEN 'DAYS_31_60' THEN t."days31To60"
                       WHEN 'DAYS_61_90' THEN t."days61To90"
                       WHEN 'OVER_90'    THEN t."over90"
                   END > 0)
            ORDER BY t."oldestDueDate" ASC NULLS LAST
            """,
            countQuery = """
            SELECT COUNT(*)
            FROM (
                SELECT MIN(i.due_date)                                              AS "oldestDueDate",
                       CASE
                           WHEN MIN(i.due_date) < CURRENT_DATE - INTERVAL '30 days' THEN 'OVERDUE'
                           WHEN BOOL_OR(i.status = 'PARTIAL')                       THEN 'PARTIAL'
                           ELSE 'PENDING'
                       END                                                          AS "status",
                       COALESCE(SUM(i.total_amount - i.paid_amount) FILTER (
                           WHERE CURRENT_DATE - i.issued_at::date <= 30), 0)                 AS "days0To30",
                       COALESCE(SUM(i.total_amount - i.paid_amount) FILTER (
                           WHERE CURRENT_DATE - i.issued_at::date BETWEEN 31 AND 60), 0)     AS "days31To60",
                       COALESCE(SUM(i.total_amount - i.paid_amount) FILTER (
                           WHERE CURRENT_DATE - i.issued_at::date BETWEEN 61 AND 90), 0)     AS "days61To90",
                       COALESCE(SUM(i.total_amount - i.paid_amount) FILTER (
                           WHERE CURRENT_DATE - i.issued_at::date > 90), 0)                  AS "over90"
                FROM sales.invoices i
                WHERE i.status IN ('UNPAID', 'PARTIAL')
                  AND i.outlet_id IS NOT NULL
                  AND (CAST(:outletId AS uuid) IS NULL OR i.outlet_id = CAST(:outletId AS uuid))
                GROUP BY i.outlet_id
            ) t
            WHERE (CAST(:status AS text) IS NULL OR t."status" = CAST(:status AS text))
              AND (CAST(:dueBefore AS date) IS NULL OR t."oldestDueDate" < CAST(:dueBefore AS date))
              AND (CAST(:bucket AS text) IS NULL OR CASE CAST(:bucket AS text)
                       WHEN 'DAYS_0_30'  THEN t."days0To30"
                       WHEN 'DAYS_31_60' THEN t."days31To60"
                       WHEN 'DAYS_61_90' THEN t."days61To90"
                       WHEN 'OVER_90'    THEN t."over90"
                   END > 0)
            """,
            nativeQuery = true)
    Page<ReceivableAgingRow> searchAging(@Param("outletId") UUID outletId,
                                         @Param("status") String status,
                                         @Param("dueBefore") LocalDate dueBefore,
                                         @Param("bucket") String bucket,
                                         Pageable pageable);

    /**
     * Rekap {@link #searchAging} atas SELURUH hasil filter — kartu ringkasan §13.1a.
     *
     * <p>Dihitung DATABASE, bukan dijumlahkan dari halaman yang tampil (conventions.md §1).
     * Perusahaan dengan 300 outlet berpiutang akan melaporkan angka 20 baris pertama saja
     * bila layar menjumlahkannya sendiri, dan tak ada yang terlihat salah — jumlahnya
     * memang cocok dengan baris yang terlihat.</p>
     *
     * <p>SELALU satu baris, termasuk saat saringannya tidak menyisakan outlet mana pun:
     * agregat tanpa {@code GROUP BY} menghasilkan satu baris dan nolnya datang dari
     * {@code COALESCE}. Pemanggil tidak perlu menangani "tidak ada baris".</p>
     *
     * <p>Penyaringnya WAJIB tetap identik dengan {@link #searchAging} — lihat catatan
     * duplikasi di sana.</p>
     */
    @Query(value = """
            SELECT COUNT(*)::int                                     AS "outletCount",
                   COALESCE(SUM(t."outstandingAmount"), 0)::bigint   AS "totalOutstanding",
                   COALESCE(SUM(t."days0To30"), 0)::bigint           AS "days0To30",
                   COALESCE(SUM(t."days31To60"), 0)::bigint          AS "days31To60",
                   COALESCE(SUM(t."days61To90"), 0)::bigint          AS "days61To90",
                   COALESCE(SUM(t."over90"), 0)::bigint              AS "over90"
            FROM (
                SELECT COALESCE(SUM(i.total_amount - i.paid_amount), 0)             AS "outstandingAmount",
                       MIN(i.due_date)                                              AS "oldestDueDate",
                       CASE
                           WHEN MIN(i.due_date) < CURRENT_DATE - INTERVAL '30 days' THEN 'OVERDUE'
                           WHEN BOOL_OR(i.status = 'PARTIAL')                       THEN 'PARTIAL'
                           ELSE 'PENDING'
                       END                                                          AS "status",
                       COALESCE(SUM(i.total_amount - i.paid_amount) FILTER (
                           WHERE CURRENT_DATE - i.issued_at::date <= 30), 0)                 AS "days0To30",
                       COALESCE(SUM(i.total_amount - i.paid_amount) FILTER (
                           WHERE CURRENT_DATE - i.issued_at::date BETWEEN 31 AND 60), 0)     AS "days31To60",
                       COALESCE(SUM(i.total_amount - i.paid_amount) FILTER (
                           WHERE CURRENT_DATE - i.issued_at::date BETWEEN 61 AND 90), 0)     AS "days61To90",
                       COALESCE(SUM(i.total_amount - i.paid_amount) FILTER (
                           WHERE CURRENT_DATE - i.issued_at::date > 90), 0)                  AS "over90"
                FROM sales.invoices i
                WHERE i.status IN ('UNPAID', 'PARTIAL')
                  AND i.outlet_id IS NOT NULL
                  AND (CAST(:outletId AS uuid) IS NULL OR i.outlet_id = CAST(:outletId AS uuid))
                GROUP BY i.outlet_id
            ) t
            WHERE (CAST(:status AS text) IS NULL OR t."status" = CAST(:status AS text))
              AND (CAST(:dueBefore AS date) IS NULL OR t."oldestDueDate" < CAST(:dueBefore AS date))
              AND (CAST(:bucket AS text) IS NULL OR CASE CAST(:bucket AS text)
                       WHEN 'DAYS_0_30'  THEN t."days0To30"
                       WHEN 'DAYS_31_60' THEN t."days31To60"
                       WHEN 'DAYS_61_90' THEN t."days61To90"
                       WHEN 'OVER_90'    THEN t."over90"
                   END > 0)
            """, nativeQuery = true)
    ReceivableAgingTotals summarizeAging(@Param("outletId") UUID outletId,
                                         @Param("status") String status,
                                         @Param("dueBefore") LocalDate dueBefore,
                                         @Param("bucket") String bucket);

    /**
     * Guard hapus outlet: outlet ini masih punya invoice BEREDAR?
     *
     * <p>Bahan {@code SalesReceivableClient.hasOutstandingReceivable}, yang dipanggil
     * {@code OutletServiceImpl.delete} di modul master (API_CONTRACT §4.5). Definisi
     * "beredar" sengaja SAMA dengan seluruh method di kelas ini — {@code UNPAID} +
     * {@code PARTIAL}. Menuliskannya ulang dengan kata lain di jalur hapus berarti outlet
     * bisa lolos dihapus menurut satu definisi sementara piutangnya tetap muncul di layar
     * menurut definisi yang lain.</p>
     */
    boolean existsByOutletIdAndStatusIn(UUID outletId, Collection<InvoiceStatus> statuses);

    /**
     * Umur piutang PADA TANGGAL {@code asOf} — untuk ekspor Laporan Umur Piutang
     * (UC-O-26 §19). Terlama dulu.
     *
     * <p><b>Kenapa query TERSENDIRI, bukan {@link #searchAging} yang diberi parameter.</b>
     * Keduanya menghitung sisa tagihan dari sumber yang BERBEDA secara mendasar:
     * {@code searchAging} memakai {@code i.paid_amount} — kolom denormalisasi yang selalu
     * berisi keadaan HARI INI dan ditimpa setiap pembayaran — sedangkan yang di sini
     * menjumlahkan {@code receipt_invoice_allocations} sampai tanggal itu saja. Menambahkan
     * {@code :asOf} ke query lama akan menghasilkan laporan yang BERBOHONG dengan rapi:
     * ember umurnya bergeser mengikuti tanggal, tetapi sisa tagihannya tetap angka hari ini —
     * konsisten, dan salah.
     *
     * <p><b>Yang WAJIB tetap sama dengan {@link #searchAging}: batas embernya</b>
     * ({@code <= 30}, {@code 31..60}, {@code 61..90}, {@code > 90}), aturan status
     * ({@code OVERDUE} bila jatuh tempo terlama lewat 30 hari), dan invarian bahwa Σ keempat
     * ember SELALU sama dengan {@code outstandingAmount}. Ketiganya diulang di sini karena
     * bentuk query-nya memang berbeda — bila salah satunya diubah di sana, ubah juga di sini.
     *
     * <p><b>Kuitansi yang di-VOID SESUDAH {@code asOf} tetap dihitung sebagai pembayaran</b>
     * ({@code voided_at > :asOf}): pada tanggal itu uangnya memang sudah diterima, dan
     * membuangnya berarti melaporkan piutang yang saat itu tidak ada.
     *
     * <p><b>Pembatalan invoice juga berlingkup waktu</b> ({@code voided_at > :asOf}), bukan
     * disaring lewat {@code status}. Tagihan yang dibatalkan Oktober MEMANG piutang pada
     * Agustus, dan membuangnya dari laporan Agustus menghapus utang yang saat itu benar-benar
     * ada. Kolomnya lahir 5 Sep 2026 justru untuk ini; sebelumnya hanya {@code status} yang
     * menandainya, sehingga satu-satunya bacaan yang tersedia adalah membuang seluruh dokumen
     * yang kini {@code VOID} — bacaan yang aman tapi salah. CHECK constraint di V011 membuat
     * {@code VOID} tanpa {@code voided_at} mustahil, jadi tak ada baris yang lolos ke laporan
     * tanpa jejak waktunya.
     *
     * <p>Baris ber-sisa NOL tidak muncul: aging adalah daftar PEKERJAAN, bukan daftar outlet.
     *
     * <p>Parameter opsional dibungkus {@code CAST} dengan alasan yang sudah dicatat di
     * {@link #searchAging}: parameter null tanpa konteks tipe ditolak PostgreSQL.
     */
    @Query(value = """
            SELECT t.outlet_id                                                  AS "outletId",
                   COUNT(*)::int                                                AS "outstandingInvoiceCount",
                   COALESCE(SUM(t.outstanding), 0)                              AS "outstandingAmount",
                   MIN(t.due_date)                                              AS "oldestDueDate",
                   CASE WHEN MIN(t.due_date) < CAST(:asOf AS date)
                        THEN (CAST(:asOf AS date) - MIN(t.due_date))::int
                   END                                                          AS "daysOverdue",
                   CASE
                       WHEN MIN(t.due_date) < CAST(:asOf AS date) - INTERVAL '30 days' THEN 'OVERDUE'
                       WHEN BOOL_OR(t.paid > 0)                                        THEN 'PARTIAL'
                       ELSE 'PENDING'
                   END                                                          AS "status",
                   COALESCE(SUM(t.outstanding) FILTER (
                       WHERE CAST(:asOf AS date) - t.issued_date <= 30), 0)             AS "days0To30",
                   COALESCE(SUM(t.outstanding) FILTER (
                       WHERE CAST(:asOf AS date) - t.issued_date BETWEEN 31 AND 60), 0) AS "days31To60",
                   COALESCE(SUM(t.outstanding) FILTER (
                       WHERE CAST(:asOf AS date) - t.issued_date BETWEEN 61 AND 90), 0) AS "days61To90",
                   COALESCE(SUM(t.outstanding) FILTER (
                       WHERE CAST(:asOf AS date) - t.issued_date > 90), 0)              AS "over90"
            FROM (
                SELECT i.id,
                       i.outlet_id,
                       i.issued_at::date                                       AS issued_date,
                       i.due_date,
                       COALESCE(SUM(a.allocated_amount), 0)                    AS paid,
                       i.total_amount - COALESCE(SUM(a.allocated_amount), 0)   AS outstanding
                FROM sales.invoices i
                LEFT JOIN sales.receipts r
                       ON r.received_at::date <= CAST(:asOf AS date)
                      AND (r.voided_at IS NULL OR r.voided_at::date > CAST(:asOf AS date))
                LEFT JOIN sales.receipt_invoice_allocations a
                       ON a.invoice_id = i.id AND a.receipt_id = r.id
                WHERE (i.voided_at IS NULL OR i.voided_at::date > CAST(:asOf AS date))
                  AND i.outlet_id IS NOT NULL
                  AND i.issued_at::date <= CAST(:asOf AS date)
                  AND (CAST(:outletId AS uuid) IS NULL OR i.outlet_id = CAST(:outletId AS uuid))
                GROUP BY i.id, i.outlet_id, i.issued_at, i.due_date, i.total_amount
            ) t
            WHERE t.outstanding > 0
            GROUP BY t.outlet_id
            ORDER BY MIN(t.due_date) ASC NULLS LAST
            LIMIT :maxRows
            """, nativeQuery = true)
    List<ReceivableAgingRow> searchAgingAsOf(@Param("asOf") LocalDate asOf,
                                             @Param("outletId") UUID outletId,
                                             @Param("maxRows") int maxRows);

    /**
     * Rekap {@link #searchAgingAsOf} atas SELURUH hasil saringan — bukan atas baris yang
     * terambil, yang dibatasi {@code maxRows}.
     *
     * <p>Penyaring dan definisi sisanya WAJIB tetap identik dengan {@link #searchAgingAsOf}.
     * Rekap yang penyaringnya menyimpang dari daftarnya adalah cacat yang paling sulit
     * terlihat: kedua angka masuk akal sendiri-sendiri, dan hanya selisihnya yang salah — pada
     * berkas yang sudah diserahkan ke akuntan.
     *
     * <p>SELALU satu baris; nolnya datang dari {@code COALESCE}, jadi tanggal tanpa satu pun
     * piutang tidak perlu ditangani sebagai kasus terpisah (skenario E1).
     */
    @Query(value = """
            SELECT COUNT(*)::int                             AS "outletCount",
                   COALESCE(SUM(o.amount), 0)                AS "totalOutstanding",
                   COALESCE(SUM(o.d0), 0)                    AS "days0To30",
                   COALESCE(SUM(o.d31), 0)                   AS "days31To60",
                   COALESCE(SUM(o.d61), 0)                   AS "days61To90",
                   COALESCE(SUM(o.d90), 0)                   AS "over90"
            FROM (
                SELECT t.outlet_id,
                       SUM(t.outstanding)                                               AS amount,
                       COALESCE(SUM(t.outstanding) FILTER (
                           WHERE CAST(:asOf AS date) - t.issued_date <= 30), 0)             AS d0,
                       COALESCE(SUM(t.outstanding) FILTER (
                           WHERE CAST(:asOf AS date) - t.issued_date BETWEEN 31 AND 60), 0) AS d31,
                       COALESCE(SUM(t.outstanding) FILTER (
                           WHERE CAST(:asOf AS date) - t.issued_date BETWEEN 61 AND 90), 0) AS d61,
                       COALESCE(SUM(t.outstanding) FILTER (
                           WHERE CAST(:asOf AS date) - t.issued_date > 90), 0)              AS d90
                FROM (
                    SELECT i.id,
                           i.outlet_id,
                           i.issued_at::date                                     AS issued_date,
                           i.total_amount - COALESCE(SUM(a.allocated_amount), 0) AS outstanding
                    FROM sales.invoices i
                    LEFT JOIN sales.receipts r
                           ON r.received_at::date <= CAST(:asOf AS date)
                          AND (r.voided_at IS NULL OR r.voided_at::date > CAST(:asOf AS date))
                    LEFT JOIN sales.receipt_invoice_allocations a
                           ON a.invoice_id = i.id AND a.receipt_id = r.id
                    WHERE (i.voided_at IS NULL OR i.voided_at::date > CAST(:asOf AS date))
                      AND i.outlet_id IS NOT NULL
                      AND i.issued_at::date <= CAST(:asOf AS date)
                      AND (CAST(:outletId AS uuid) IS NULL OR i.outlet_id = CAST(:outletId AS uuid))
                    GROUP BY i.id, i.outlet_id, i.issued_at, i.total_amount
                ) t
                WHERE t.outstanding > 0
                GROUP BY t.outlet_id
            ) o
            """, nativeQuery = true)
    ReceivableAgingTotals summarizeAgingAsOf(@Param("asOf") LocalDate asOf,
                                             @Param("outletId") UUID outletId);
}
