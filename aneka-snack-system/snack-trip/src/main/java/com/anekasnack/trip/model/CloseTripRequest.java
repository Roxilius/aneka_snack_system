package com.anekasnack.trip.model;

import com.anekasnack.platform.client.validation.ValidTimeZone;
import com.anekasnack.stock.client.StockCondition;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

import java.util.List;
import java.util.UUID;

/**
 * Request POST /trips/{id}/close — idempotent (API_CONTRACT §6.1).
 * opnameItems = hitung fisik sisa van; selisih men-generate adjustment
 * + dokumen opname (OP-...). Trip → CLOSED.
 *
 * @param createdTz zona (id IANA) tempat trip ditutup, mis. {@code Asia/Makassar}.
 *                  Diisi klien dari perangkatnya, bukan diketik pengguna. Menerangkan
 *                  {@code closedAt}, yang tetap disimpan UTC — sales menutup trip di
 *                  tempat dia berada. Dokumen opname (OP-...) yang lahir dari request
 *                  ini mewarisi zona yang sama.
 */
public record CloseTripRequest(
        @NotNull @PositiveOrZero Long cashDeposited,
        String notes,
        @Valid List<OpnameItem> opnameItems,
        @NotBlank @ValidTimeZone String createdTz
) {

    public record OpnameItem(
            @NotNull UUID productId,
            @NotNull StockCondition condition,
            @NotNull @PositiveOrZero Integer actualQty
    ) {
    }
}
