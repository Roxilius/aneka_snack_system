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
 * Request POST /cargo/shipments/{id}/pickup (API_CONTRACT §6.2).
 *
 * <p>Side effect: movement OUT {@code CARGO_IN_TRANSIT} → IN van; shipment →
 * {@code PICKED_UP}. Langsung dari {@code IN_TRANSIT}, <b>tanpa singgah di
 * {@code ARRIVED}</b> — status itu dibuang 19 Jul 2026.</p>
 *
 * <p><b>Tidak ada {@code titipItems} di sini.</b> Dulu ada, dan itu keliru: bila van
 * penuh, sisanya dititipkan lewat {@code POST /stock/titips} yang berdiri sendiri
 * (§6.4, {@code sourceLocationId = CARGO_IN_TRANSIT}). Menumpangkan penitipan ke
 * pengambilan berarti satu endpoint menerbitkan dua dokumen berbeda jenis, dan titip
 * yang lahir di sana tidak akan pernah bisa dibatalkan tanpa membatalkan pengambilannya.</p>
 *
 * @param createdTz zona (id IANA) tempat pengambilan dicatat — loket kota tujuan, yang
 *                  bisa berbeda zona dari gudang pengirim.
 */
public record CargoPickupRequest(
        LocalDateTime pickedAt,
        String notes,
        @NotEmpty @Valid List<ReceivedItem> receivedItems,
        @NotBlank @ValidTimeZone String createdTz
) {

    /**
     * Barang yang benar-benar diterima — dalam pcs, tanpa struktur kemasan.
     *
     * <p>Berbeda dari packing list pengirimannya dengan sengaja: yang dihitung sales di
     * loket adalah isinya, dan kardus boleh saja sudah dibuka atau digabung di jalan.</p>
     */
    public record ReceivedItem(
            @NotNull UUID productId,
            @NotNull @Positive Integer qty,
            @NotNull StockCondition condition
    ) {
    }
}
