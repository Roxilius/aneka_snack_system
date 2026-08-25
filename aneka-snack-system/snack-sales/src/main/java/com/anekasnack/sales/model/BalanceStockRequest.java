package com.anekasnack.sales.model;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

import java.util.List;
import java.util.UUID;

/**
 * Request POST /balance-stock — idempotent (API_CONTRACT §9.1).
 * Quotation PENDING: qty laku = qty_quotation − (good+obbf+spoiled),
 * auto-create invoice, quotation → SUCCESS + is_returned.
 * Quotation SUCCESS: hanya stock return, tanpa invoice baru.
 */
public record BalanceStockRequest(
        @NotNull UUID activityId,
        @NotNull UUID quotationId,
        /*
         * Id invoice DARI KLIEN, dan boleh null. Alasannya sama dengan `invoiceId` pada
         * pembuatan slip: kuitansi atas outlet yang membayar di tempat menunjuk
         * `selectedInvoiceIds`, dan tanpa id yang sudah dipegang perangkat, kuitansi itu
         * mustahil diantrekan selagi sales offline.
         *
         * Null pada slip DIRECT SALE, yang memang tidak menerbitkan invoice saat di-balance.
         * Yang memutuskan terbit atau tidak adalah STATUS slipnya, bukan ada-tidaknya nilai
         * ini -- klien yang selalu mengirimnya tetap benar.
         */
        UUID invoiceId,
        @NotEmpty @Valid List<ReturnItem> returnItems,
        String notes,
        /**
         * Foto bukti perhitungan di rak — <b>OPSIONAL</b> (keputusan pemilik proyek,
         * 24 Agu 2026), alasan yang sama dengan {@code CreateQuotationRequest.photoUrls}.
         *
         * <p>Berisi URL hasil {@code POST /files/presign} ber-{@code kind=BALANCE} (§17);
         * URL di luar itu ditolak 400 {@code FILE_URL_INVALID}.</p>
         */
        List<String> photoUrls
) {

    public record ReturnItem(
            @NotNull UUID productId,
            @NotNull @PositiveOrZero Integer qtyGood,
            @NotNull @PositiveOrZero Integer qtyObbf,
            @NotNull @PositiveOrZero Integer qtySpoiled
    ) {
    }
}
