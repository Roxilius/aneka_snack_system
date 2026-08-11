package com.anekasnack.sales.repository;

import com.anekasnack.sales.entity.Invoice;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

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
     * <p>{@code LEFT JOIN} ke saldo kredit, bukan inner: outlet yang punya kelebihan
     * bayar TANPA satu pun invoice tetap harus muncul — saldo kredit yang lenyap dari
     * laporan adalah uang pelanggan yang tak terlacak. (Versi view memakai
     * {@code FULL OUTER JOIN} karena ia menghitung seluruh outlet sekaligus; di sini
     * lingkupnya sudah satu outlet, jadi LEFT JOIN cukup dan lebih terbaca.)</p>
     *
     * <p>Ambang OVERDUE 30 hari mengikuti definisi lama apa adanya (API_CONTRACT §13.1).</p>
     */
    @Query(value = """
            SELECT
                COALESCE(inv.cnt, 0)                                                  AS outstanding_invoice_count,
                COALESCE(inv.outstanding, 0)                                          AS outstanding_amount,
                COALESCE(cred.balance, 0)                                             AS credit_balance,
                GREATEST(COALESCE(inv.outstanding, 0) - COALESCE(cred.balance, 0), 0) AS net_receivable,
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
            LEFT JOIN sales.customer_credit_balances cred ON cred.outlet_id = :outletId
            """, nativeQuery = true)
    ReceivableSummary summarize(@Param("outletId") UUID outletId);

    /**
     * Sisa piutang SELURUH perusahaan — KPI "Total Piutang" dashboard owner (§14.1).
     *
     * <p><b>Dijumlahkan PER OUTLET dulu, baru ditotal</b> — bukan
     * {@code GREATEST(Σoutstanding − Σkredit, 0)} atas seluruh baris sekaligus. Kalau
     * ditotal lebih dulu, kelebihan bayar satu pelanggan akan menutupi tunggakan
     * pelanggan lain, dan owner membaca piutang yang lebih kecil dari yang sebenarnya
     * bisa ditagih. Aturan per outlet-nya identik dengan {@link #summarize} supaya
     * angka di dashboard selalu sama dengan jumlah baris di layar piutang.</p>
     *
     * <p>Invoice walk-in ({@code outlet_id IS NULL}) tidak dikecualikan: seluruhnya
     * jatuh ke satu kelompok {@code NULL} yang tidak pernah punya saldo kredit, jadi
     * tunggakannya tetap terhitung utuh alih-alih hilang diam-diam.</p>
     */
    @Query(value = """
            SELECT COALESCE(SUM(GREATEST(inv.outstanding - COALESCE(cred.balance, 0), 0)), 0)
            FROM (
                SELECT outlet_id,
                       COALESCE(SUM(total_amount - paid_amount), 0) AS outstanding
                FROM sales.invoices
                WHERE status IN ('UNPAID', 'PARTIAL')
                GROUP BY outlet_id
            ) inv
            LEFT JOIN sales.customer_credit_balances cred ON cred.outlet_id = inv.outlet_id
            """, nativeQuery = true)
    long sumNetReceivable();
}
