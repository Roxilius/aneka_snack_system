package com.anekasnack.sales.service;

import com.anekasnack.sales.model.ActivityResponse;
import com.anekasnack.sales.model.InvoiceResponse;
import com.anekasnack.sales.model.ReceivableResponse;
import com.anekasnack.sales.model.SalesSummaryResponse;
import com.anekasnack.common.web.PageResponse;
import org.springframework.data.domain.Pageable;

import java.util.UUID;

/**
 * SISI BACA modul penjualan yang dibutuhkan back-office (API_CONTRACT §7, §8, §13).
 *
 * <p>Satu service untuk empat pertanyaan yang selalu ditanyakan BERSAMAAN oleh satu
 * layar (halaman detail outlet): berapa penjualannya, berapa piutangnya, apa transaksi
 * terakhirnya, kapan terakhir dikunjungi. Memecahnya jadi empat service berarti empat
 * kali merakit `OutletClient`/`UserClient` yang sama.</p>
 *
 * <p>TIDAK ada method tulis. Invoice lahir dari alur balance stock dan kunjungan dari
 * check-in mobile — keduanya milik sisi tulis modul ini yang belum digarap, dan
 * menambahkannya di sini hanya akan menyamarkan bahwa alurnya belum ada.</p>
 */
public interface OutletSalesService {

    /** Riwayat transaksi satu outlet, terbaru dulu. */
    PageResponse<InvoiceResponse> listInvoices(UUID outletId, Pageable pageable);

    /** Total & jumlah invoice satu outlet dalam {@code days} hari terakhir. */
    SalesSummaryResponse salesSummary(UUID outletId, int days);

    /**
     * Piutang satu outlet. Outlet yang belum pernah bertransaksi tetap mendapat
     * respons ber-nol — layar membedakan "belum ada transaksi" dari "lunas" lewat
     * {@code outstandingInvoiceCount}, bukan lewat 404 yang terbaca sebagai error.
     */
    ReceivableResponse receivable(UUID outletId);

    /** Riwayat kunjungan satu outlet beserta fotonya, terbaru dulu. */
    PageResponse<ActivityResponse> listActivities(UUID outletId, Pageable pageable);
}
