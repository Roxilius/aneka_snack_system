package com.anekasnack.sales.service;

import com.anekasnack.common.web.PageResponse;
import com.anekasnack.sales.model.QuotationResponse;
import org.springframework.data.domain.Pageable;

import java.util.UUID;

/**
 * SISI BACA quotation / Stock In Slip (API_CONTRACT §8.1) — dibuka 14 Agu 2026.
 *
 * <p>Berakhiran {@code QueryService}: quotation terbit dari alur penjualan lapangan,
 * bukan dari layar back-office. Nama {@code QuotationService} disisakan untuk sisi tulis
 * itu (TECH_DEBT T-2).</p>
 */
public interface QuotationQueryService {

    /**
     * Quotation dalam satu lingkup — {@code activityId} ATAU {@code tripId}, salah satu
     * wajib.
     *
     * <p>Dibuka untuk menjawab "kunjungan ini menghasilkan apa". Rantai
     * `activity → quotation → invoice` sudah ada di skema ({@code quotations.activity_id},
     * {@code invoices.quotation_id}) tetapi tak pernah dikeluarkan API, sehingga owner
     * melihat kunjungan dan invoice berdampingan tanpa tahu mana lahir dari mana.</p>
     *
     * <p>Responsnya membawa {@code invoice} sebagai RINGKASAN (tanpa item). Yang
     * membutuhkan invoice lengkap beserta barisnya memakai
     * {@code InvoiceQueryService.listInvoices} ber-{@code activityId}.</p>
     */
    PageResponse<QuotationResponse> listQuotations(UUID activityId, UUID tripId, Pageable pageable);
}
