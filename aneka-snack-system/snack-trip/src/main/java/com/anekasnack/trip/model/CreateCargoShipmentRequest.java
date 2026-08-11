package com.anekasnack.trip.model;

import com.anekasnack.platform.client.validation.ValidTimeZone;
import com.anekasnack.stock.client.StockCondition;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Request POST /cargo/shipments (API_CONTRACT §6.2).
 * Side effect: movement OUT gudang → IN CARGO_IN_TRANSIT.
 *
 * @param createdTz zona (id IANA) tempat pengiriman dicatat, mis.
 *                  {@code Asia/Makassar}. Diisi klien dari perangkatnya, bukan diketik
 *                  pengguna dan bukan diturunkan dari {@code destinationCity} — yang
 *                  dicatat adalah tempat orangnya berdiri (loket ekspedisi), bukan
 *                  tujuan paket. Waktunya sendiri tetap disimpan UTC.
 */
public record CreateCargoShipmentRequest(
        @NotNull UUID tripId,
        @NotBlank String expedition,
        String trackingNo,
        @NotBlank String destinationCity,
        String destinationLoket,
        LocalDateTime estimatedArrivalAt,
        @NotEmpty @Valid List<Item> items,
        @NotBlank @ValidTimeZone String createdTz
) {

    public record Item(
            @NotNull UUID productId,
            @NotNull @Positive Integer qty,
            @NotNull StockCondition condition
    ) {
    }
}
