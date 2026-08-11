package com.anekasnack.sales.model;

import com.anekasnack.platform.client.validation.ValidTimeZone;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;

import java.util.List;
import java.util.UUID;

/**
 * Request POST /walk-in-sales — 1 klik: quotation SUCCESS + invoice + receipt
 * dalam satu transaksi (API_CONTRACT §10.1). Wajib full payment:
 * cash+transfer = total; transfer > 0 wajib ref + evidence.
 *
 * @param createdTz zona (id IANA) tempat penjualan terjadi, mis.
 *                  {@code Asia/Makassar}. Diisi klien dari perangkatnya, bukan diketik
 *                  pengguna, dan justru di sinilah ia paling tak tergantikan: walk-in
 *                  tidak punya outlet, sehingga zonanya mustahil diturunkan dari data
 *                  lain. Keempat dokumen yang lahir dari satu request ini (quotation,
 *                  invoice, receipt, activity) memakai zona yang sama.
 */
public record WalkInSaleRequest(
        @NotNull UUID tripId,
        UUID activityId,
        String customerName,
        String customerPhone,
        @NotEmpty @Valid List<Item> items,
        @NotNull @PositiveOrZero Long cashAmount,
        @NotNull @PositiveOrZero Long transferAmount,
        String transferRef,
        List<String> evidenceUrls,
        @NotBlank @ValidTimeZone String createdTz
) {

    public record Item(
            @NotNull UUID productId,
            @NotNull @Positive Integer qty,
            @NotNull @PositiveOrZero Long unitPrice
    ) {
    }
}
