package com.anekasnack.sales.service;

import com.anekasnack.sales.model.CreateQuotationRequest;
import com.anekasnack.sales.model.QuotationResponse;

import java.util.UUID;

/**
 * Sisi TULIS stock in slip (API_CONTRACT §8.1) — dokumen yang MENGELUARKAN barang dari van
 * ke sebuah toko, dengan atau tanpa tagihan.
 *
 * <p><b>Dua mode, satu dokumen.</b> {@code confirmWithInvoice = false} → konsinyasi:
 * quotation {@code PENDING}, barang pindah, tagihan belum terbit. {@code true} → direct
 * sale: quotation {@code SUCCESS} + invoice sekaligus. Yang membedakan hanya terbit-tidaknya
 * invoice; barangnya bergerak dengan cara yang persis sama, dan itulah sebabnya keduanya
 * satu tabel.</p>
 */
public interface QuotationService {

    /**
     * Terbitkan stock in slip.
     *
     * @param salesUserId pelaku, dari TOKEN — tidak pernah dari body.
     */
    QuotationResponse create(CreateQuotationRequest request, UUID salesUserId);
}
