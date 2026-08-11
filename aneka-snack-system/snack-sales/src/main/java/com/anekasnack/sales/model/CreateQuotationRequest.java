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
 * Request POST /quotations — idempotent (API_CONTRACT §8.1).
 * confirmWithInvoice: false = konsinyasi (PENDING, tanpa invoice);
 * true = direct sale (SUCCESS + invoice auto-create).
 *
 * @param createdTz zona (id IANA) tempat dokumen dibuat, mis. {@code Asia/Makassar}.
 *                  Diisi klien dari perangkatnya, bukan diketik pengguna, dan ikut
 *                  terekam di outbox saat dokumen dibuat — bukan saat di-push, supaya
 *                  dokumen yang mengantre offline tidak memakai zona tempat sinkron.
 *                  Waktunya sendiri tetap disimpan UTC. Invoice yang lahir dari
 *                  quotation ini mewarisi zona yang sama.
 */
public record CreateQuotationRequest(
        UUID activityId,
        @NotNull UUID outletId,
        @NotNull UUID tripId,
        @NotEmpty @Valid List<Item> items,
        boolean confirmWithInvoice,
        String notes,
        @NotBlank @ValidTimeZone String createdTz
) {

    public record Item(
            @NotNull UUID productId,
            @NotNull @Positive Integer qty,
            @NotNull @PositiveOrZero Long unitPrice
    ) {
    }
}
