package com.anekasnack.stock.model;

import com.anekasnack.stock.client.StockCondition;
import jakarta.validation.Valid;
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
 */
public record CreateStockOpnameRequest(
        @NotNull UUID locationId,
        LocalDate opnameDate,
        UUID tripId,
        String notes,
        @NotEmpty @Valid List<Item> items
) {

    public record Item(
            @NotNull UUID productId,
            @NotNull StockCondition condition,
            @NotNull @PositiveOrZero Integer actualQty
    ) {
    }
}
