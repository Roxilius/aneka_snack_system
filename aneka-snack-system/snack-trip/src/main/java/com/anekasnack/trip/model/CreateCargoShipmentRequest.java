package com.anekasnack.trip.model;

import com.anekasnack.platform.client.validation.ValidTimeZone;
import com.anekasnack.stock.client.StockCondition;
import com.anekasnack.trip.entity.PackageType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Request POST /cargo/shipments (API_CONTRACT §6.2).
 *
 * <p>Side effect: movement OUT gudang → IN {@code CARGO_IN_TRANSIT}, diagregasi per
 * (produk, kondisi).</p>
 *
 * @param topupRequestId  permintaan top-up yang dipenuhi kiriman ini; opsional — cargo
 *                        boleh dikirim tanpa diminta. Bila diisi, status permintaannya
 *                        bergerak SENDIRI ke {@code FULFILLED}/{@code PARTIALLY_FULFILLED}
 *                        (UC-W-13 Alt-A): tidak ada tombol "Penuhi" yang hanya mengubah
 *                        status tanpa memindahkan barang.
 * @param sourceLocationId lokasi gudang asal — alasan sama dengan muat van.
 * @param totalWeightKg   berat total kiriman; dasar tarif ekspedisi, bukan angka stok.
 * @param createdTz       zona (id IANA) tempat pengiriman dicatat. Bukan diturunkan dari
 *                        {@code destinationCity}: yang dicatat adalah tempat orangnya
 *                        berdiri, bukan tujuan paket.
 */
public record CreateCargoShipmentRequest(
        @NotNull UUID tripId,
        UUID topupRequestId,
        @NotNull UUID sourceLocationId,
        @NotBlank @Size(max = 100) String expedition,
        @Size(max = 100) String trackingNo,
        @NotBlank @Size(max = 100) String destinationCity,
        @Size(max = 200) String destinationLoket,
        LocalDateTime shippedAt,
        LocalDateTime estimatedArrivalAt,
        BigDecimal totalWeightKg,
        String notes,
        @NotEmpty @Valid List<Item> items,
        @NotBlank @ValidTimeZone String createdTz
) {

    /** Satu kemasan dalam packing list; boleh beberapa baris per produk. */
    public record Item(
            @Size(max = 50) String packageLabel,
            @NotNull PackageType packageType,
            @NotNull UUID productId,
            @NotNull @Positive Integer qty,
            @NotNull StockCondition condition,
            BigDecimal weightKg
    ) {
    }
}
