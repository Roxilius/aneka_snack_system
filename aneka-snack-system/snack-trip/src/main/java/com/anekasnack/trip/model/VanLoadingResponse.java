package com.anekasnack.trip.model;

import com.anekasnack.stock.client.StockCondition;
import com.anekasnack.trip.entity.PackageType;
import com.anekasnack.trip.entity.TripStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Response van loading (API_CONTRACT §6.1).
 *
 * <p>{@code tripStatus} ikut dibawa karena muat van MENGUBAHNYA menjadi
 * {@code IN_PROGRESS} sebagai akibat, bukan lewat aksi terpisah (UC-O-16 Alt-A). Tanpa
 * itu layar gudang harus memuat ulang trip hanya untuk mengetahui apa yang baru saja
 * dilakukannya sendiri.</p>
 *
 * @param createdTz zona (id IANA) tempat muat van dicatat; {@code loadedAt} di atasnya
 *                  UTC. Klien menampilkan {@code loadedAt} MEMAKAI zona ini.
 */
public record VanLoadingResponse(
        UUID id,
        UUID tripId,
        TripStatus tripStatus,
        UUID sourceLocationId,
        UUID vanLocationId,
        LocalDateTime loadedAt,
        String notes,
        List<Item> items,
        String createdTz
) {

    /** Baris packing list apa adanya — label & berat ikut, sebab inilah dokumennya. */
    public record Item(
            UUID id,
            String packageLabel,
            PackageType packageType,
            UUID productId,
            int qty,
            StockCondition condition,
            BigDecimal weightKg
    ) {
    }
}
