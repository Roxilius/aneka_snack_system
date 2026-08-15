package com.anekasnack.trip.model;

import com.anekasnack.platform.client.validation.ValidTimeZone;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Request POST /stock/titip-pickups — sales mengambil kembali barang titipan
 * (API_CONTRACT §6.4). Boleh SEBAGIAN.
 *
 * <p>Side effect: movement OUT lokasi titip → IN van, {@code pickedQty} naik, dan
 * {@code status} menjadi {@code PICKED_UP} hanya bila SELURUH item sudah habis terambil.</p>
 *
 * <p>Bentuknya berbaris-baris ({@code items[]}), bukan satu qty untuk satu id: satu
 * dokumen titip memuat beberapa kemasan, dan sales yang datang mengambil biasanya
 * membawa sebagian dari beberapa baris sekaligus. Satu permintaan per baris berarti
 * pengambilan yang separuh gagal meninggalkan dokumen titip dalam keadaan tak
 * terdefinisi.</p>
 *
 * @param createdTz zona (id IANA) tempat pengambilan dicatat; movement yang lahir dari
 *                  sini mewarisinya.
 */
public record TitipPickupRequest(
        @NotNull UUID titipId,
        LocalDateTime pickedAt,
        String notes,
        @NotEmpty @Valid List<Item> items,
        @NotBlank @ValidTimeZone String createdTz
) {

    /**
     * @param titipItemId baris titip yang diambil — bukan {@code productId}: produk yang
     *                    sama bisa dititipkan dalam beberapa kemasan, dan hanya id baris
     *                    yang menentukan {@code pickedQty} milik siapa yang naik.
     */
    public record Item(
            @NotNull UUID titipItemId,
            @NotNull @Positive Integer qty
    ) {
    }
}
