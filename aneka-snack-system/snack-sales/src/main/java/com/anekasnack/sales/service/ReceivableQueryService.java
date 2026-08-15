package com.anekasnack.sales.service;

import com.anekasnack.common.web.PageResponse;
import com.anekasnack.sales.model.ReceivableAgingBucket;
import com.anekasnack.sales.model.ReceivableAgingResponse;
import com.anekasnack.sales.model.ReceivableAgingStatus;
import com.anekasnack.sales.model.ReceivableAgingSummary;
import com.anekasnack.sales.model.ReceivableResponse;
import org.springframework.data.domain.Pageable;

import java.time.LocalDate;
import java.util.UUID;

/**
 * SISI BACA piutang satu outlet (API_CONTRACT §8.8).
 *
 * <p>Berakhiran {@code QueryService} dengan alasan yang sama seperti
 * {@link InvoiceQueryService}: tidak ada sisi tulisnya. Piutang tidak pernah ditulis
 * langsung — ia TURUNAN dari invoice dan alokasi kuitansi, dan seluruh aturannya
 * (termasuk ambang OVERDUE 30 hari) hidup di {@code ReceivableRepository}.</p>
 */
public interface ReceivableQueryService {

    /**
     * Piutang berjalan satu outlet.
     *
     * <p>Outlet yang belum pernah bertransaksi tetap mendapat respons ber-nol — layar
     * membedakan "belum ada transaksi" dari "lunas" lewat
     * {@code outstandingInvoiceCount}, bukan lewat 404 yang terbaca sebagai error.</p>
     */
    ReceivableResponse receivable(UUID outletId);

    /**
     * Daftar piutang SE-PERUSAHAAN beserta sebaran umurnya — {@code content} +
     * {@code summary}. SELURUH parameter opsional (API_CONTRACT §13.1a, UC-O-20).
     *
     * <p><b>Berbeda dari {@link #receivable(UUID)}, bukan versi longgarnya.</b> Yang itu
     * menjawab "berapa piutang outlet INI" dan WAJIB bisa membalas nol/{@code PAID} untuk
     * outlet yang sehat; yang ini daftar PEKERJAAN — outlet lunas tidak pernah menjadi
     * baris (UC-O-20 E1), sehingga {@code PAID} mustahil muncul dan
     * {@link ReceivableAgingStatus} memang tidak memilikinya.</p>
     *
     * <p><b>TANPA lingkup wajib</b>, sejajar {@link FocQueryService#listFoc} dan berbeda
     * dari {@link InvoiceQueryService#listInvoices} yang menuntut salah satu lingkup:
     * "siapa saja yang masih berutang" memang pertanyaan se-perusahaan, dan mewajibkan
     * outlet membuat laporannya mustahil tanpa menyebut outlet satu per satu — pemakainya
     * harus tahu jawabannya sebelum bertanya.</p>
     *
     * <p>Amplopnya bukan {@code PageResponse} polos: rekapnya harus menyertai daftarnya
     * dan dihitung DATABASE atas SELURUH hasil filter, bukan atas halaman yang tampil.</p>
     *
     * <p><b>Sort dari {@code pageable} DIBUANG implementasi</b> — urutannya sudah
     * ditetapkan query native ({@code ORDER BY MIN(due_date) ASC NULLS LAST}); lihat
     * alasannya di implementasi.</p>
     */
    ReceivableAgingPage listAging(UUID outletId, ReceivableAgingStatus status,
                                  LocalDate dueBefore, ReceivableAgingBucket bucket,
                                  Pageable pageable);

    /**
     * Amplop {@code content} + {@code summary} untuk GET /receivables/aging (§13.1a) —
     * bentuk yang sama dengan {@link FocQueryService.FocListPage}.
     */
    record ReceivableAgingPage(
            PageResponse<ReceivableAgingResponse> content,
            ReceivableAgingSummary summary
    ) {
    }
}
