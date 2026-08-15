package com.anekasnack.stock.model;

import com.anekasnack.platform.client.validation.ValidTimeZone;
import com.anekasnack.stock.client.StockCondition;
import com.anekasnack.stock.client.StockMovementRef;
import com.anekasnack.stock.client.StockMovementType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.util.UUID;

/**
 * Request POST /stock/movements — movement manual/adjustment (API_CONTRACT §5.2).
 *
 * @param createdTz zona (id IANA) tempat mutasi dicatat, mis. {@code Asia/Makassar}.
 *                  Diisi klien dari perangkatnya, bukan diketik pengguna. Perpindahan
 *                  stok terjadi di mana saja, jadi zonanya tidak bisa diasumsikan
 *                  gudang pusat. Waktunya sendiri tetap disimpan UTC.
 */
public record CreateStockMovementRequest(
        @NotNull UUID productId,
        UUID fromLocationId,
        UUID toLocationId,
        @NotNull @Positive Integer qty,
        @NotNull StockCondition condition,
        @NotNull StockMovementType movementType,
        @NotNull StockMovementRef refType,
        String notes,
        @NotBlank @ValidTimeZone String createdTz
) {
}
