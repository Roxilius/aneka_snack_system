package com.anekasnack.stock.model;

import com.anekasnack.platform.client.validation.ValidTimeZone;
import com.anekasnack.stock.client.StockCondition;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * Request POST /stock/opnames (API_CONTRACT §5.4).
 * system_qty diambil server dari stock_balances saat opname; klien hanya
 * mengirim hitung fisik (actualQty). tripId diisi untuk opname akhir trip van.
 *
 * @param createdTz zona (id IANA) tempat opname dilakukan, mis. {@code Asia/Makassar}.
 *                  Diisi klien dari perangkatnya, bukan diketik pengguna. Opname akhir
 *                  trip van dilakukan sales di tempat dia berada, bukan di gudang
 *                  pusat. Waktunya sendiri tetap disimpan UTC.
 */
public record CreateStockOpnameRequest(
        @NotNull UUID locationId,
        LocalDate opnameDate,
        UUID tripId,
        String notes,
        @NotEmpty List<@Valid Item> items,
        @NotBlank @ValidTimeZone String createdTz
) {

    public record Item(
            @NotNull UUID productId,
            @NotNull StockCondition condition,
            @NotNull @PositiveOrZero Integer actualQty
    ) {
    }
}
