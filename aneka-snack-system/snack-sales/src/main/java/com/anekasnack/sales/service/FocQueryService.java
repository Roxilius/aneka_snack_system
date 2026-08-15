package com.anekasnack.sales.service;

import com.anekasnack.common.web.PageResponse;
import com.anekasnack.sales.entity.FocReason;
import com.anekasnack.sales.model.FocListSummary;
import com.anekasnack.sales.model.FocTransactionResponse;
import org.springframework.data.domain.Pageable;

import java.time.LocalDate;
import java.util.UUID;

/**
 * SISI BACA laporan FOC / pemberian barang gratis (API_CONTRACT §10.A.2).
 *
 * <p>Tidak akan pernah punya sisi tulis: FOC hanya lahir dari {@code POST /checkout},
 * tidak pernah dicatat sendiri dari layar mana pun. Akhiran {@code QueryService} di sini
 * karena itu bukan penanda sementara, melainkan gambaran tetap.</p>
 */
public interface FocQueryService {

    /**
     * Laporan FOC — {@code content} + {@code summary}. SELURUH parameter opsional.
     *
     * <p><b>TANPA lingkup wajib</b>, sengaja berbeda dari
     * {@link InvoiceQueryService#listInvoices}, {@link ActivityQueryService#listActivities},
     * {@link QuotationQueryService#listQuotations}, dan
     * {@link ReceiptQueryService#listReceipts} yang semuanya menuntut salah satu lingkup.
     * Keempatnya adalah lensa per-outlet/per-trip; ini LAPORAN (UC-O-22). "Berapa banyak
     * barang gratis keluar bulan ini" memang pertanyaan se-perusahaan, dan mewajibkan
     * lingkup membuat laporan itu mustahil tanpa menyebut trip satu per satu — pemakainya
     * harus tahu jawabannya sebelum bertanya. Karena itu {@code SalesScope.requireAny}
     * TIDAK dipakai di sini.</p>
     *
     * <p>Amplopnya bukan {@code PageResponse} polos: rekapnya harus menyertai daftarnya
     * dan dihitung atas SELURUH hasil filter, bukan atas halaman yang tampil.</p>
     *
     * <p>{@code dateTo} INKLUSIF — batas atasnya {@code dateTo + 1 hari} (eksklusif).
     * Membandingkan {@code givenAt <= dateTo.atStartOfDay()} akan membuang seluruh FOC
     * yang diberikan pada hari itu setelah pukul 00:00, yakni semuanya.</p>
     */
    FocListPage listFoc(UUID activityId, UUID tripId, UUID outletId, FocReason reason,
                        LocalDate dateFrom, LocalDate dateTo, Pageable pageable);

    /**
     * Amplop {@code content} + {@code summary} untuk GET /foc-transactions (§10.A.2) —
     * bentuk yang sama dengan {@code TripExpenseService.ExpenseListPage}.
     */
    record FocListPage(
            PageResponse<FocTransactionResponse> content,
            FocListSummary summary
    ) {
    }
}
