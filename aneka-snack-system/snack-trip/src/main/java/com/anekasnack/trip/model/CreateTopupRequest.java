package com.anekasnack.trip.model;

import com.anekasnack.platform.client.validation.ValidTimeZone;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

/**
 * Request POST /topup-requests — idempotent (API_CONTRACT §6.3).
 *
 * <p>Sales meminta tambahan stok saat van menipis di tengah rute. <b>Tidak menggerakkan
 * stok sama sekali</b>: ini permintaan, bukan pengiriman. Barangnya berpindah kelak lewat
 * {@code POST /cargo/shipments} yang menyebut {@code topupRequestId}.</p>
 *
 * @param destination usulan loket/kota tujuan. USULAN, bukan keputusan — gudang yang
 *                    menetapkan tujuan aktual saat membuat cargo, sebab hanya gudang yang
 *                    tahu ekspedisi mana yang melayani rute itu hari ini.
 * @param createdTz   zona (id IANA) tempat permintaan diajukan, dari perangkat sales.
 */
public record CreateTopupRequest(
        @NotNull UUID tripId,
        @Size(max = 200) String destination,
        String notes,
        @NotEmpty @Valid List<Item> items,
        @NotBlank @ValidTimeZone String createdTz
) {

    /**
     * Baris permintaan — {@code qty} dalam pcs, tanpa struktur kemasan.
     *
     * <p>Sengaja BUKAN packing list: sales meminta sejumlah barang, dan bagaimana barang
     * itu dikardusi adalah keputusan gudang saat mengirim.</p>
     */
    public record Item(
            @NotNull UUID productId,
            @NotNull @Positive Integer qty
    ) {
    }
}
