package com.anekasnack.trip.model;

import com.anekasnack.trip.entity.StockTitipStatus;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Response POST /stock/titip-pickups (API_CONTRACT §6.4).
 *
 * <p>{@code titipStatus} ikut karena pengambilan inilah yang mungkin mengubahnya menjadi
 * {@code PICKED_UP} — dan mungkin juga TIDAK, bila masih ada sisa. Membawanya di sini
 * menghindarkan layar memuat ulang dokumen titip hanya untuk mengetahui akibat aksinya
 * sendiri.</p>
 */
public record TitipPickupResponse(
        UUID titipId,
        StockTitipStatus titipStatus,
        UUID vanLocationId,
        LocalDateTime pickedAt,
        String notes,
        List<Item> items,
        String createdTz
) {

    /**
     * @param pickedQty    total kumulatif yang sudah terambil untuk baris ini.
     * @param remainingQty sisa yang MASIH dititipkan — angka yang paling sering dibaca
     *                     sales berikutnya, jadi dihitung server sekali alih-alih di
     *                     setiap layar.
     */
    public record Item(
            UUID titipItemId,
            UUID productId,
            int qty,
            int pickedQty,
            int remainingQty
    ) {
    }
}
