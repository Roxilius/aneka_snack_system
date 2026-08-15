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
 * Request POST /trips/{id}/van-loadings (API_CONTRACT §6.1).
 *
 * <p>Side effect: movement {@code TRANSFER} OUT gudang → IN van, <b>diagregasi per
 * (produk, kondisi)</b>; trip → {@code IN_PROGRESS}.</p>
 *
 * @param sourceLocationId lokasi gudang asal. Wajib disebut, tidak diturunkan dari
 *                         "gudang satu-satunya": instalasi ini kebetulan punya satu
 *                         gudang, dan menebak dari fakta itu berarti dokumen muat van
 *                         diam-diam salah lokasi begitu gudang kedua dibuka.
 * @param createdTz        zona (id IANA) tempat muat van dicatat, mis.
 *                         {@code Asia/Jakarta}. Diisi klien gudang dari perangkatnya.
 *                         Setiap movement yang lahir dari dokumen ini MEWARISI zona ini.
 */
public record CreateVanLoadingRequest(
        @NotNull UUID sourceLocationId,
        LocalDateTime loadedAt,
        @NotEmpty @Valid List<Item> items,
        String notes,
        @NotBlank @ValidTimeZone String createdTz
) {

    /**
     * Satu kemasan dalam packing list — BUKAN satu baris ledger stok.
     *
     * <p>Boleh ada beberapa baris untuk produk yang sama (isi kardus variatif); stok tidak
     * melacak identitas kardus. {@code packageLabel} dan {@code weightKg} opsional dan
     * murni catatan logistik — keduanya tidak pernah sampai ke {@code stock_movements}.</p>
     */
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
