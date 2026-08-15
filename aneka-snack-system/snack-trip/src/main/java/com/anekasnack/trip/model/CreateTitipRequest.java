package com.anekasnack.trip.model;

import com.anekasnack.platform.client.validation.ValidTimeZone;
import com.anekasnack.stock.client.StockCondition;
import com.anekasnack.stock.client.TitipPlaceKind;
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
 * Request POST /stock/titips — idempotent (API_CONTRACT §6.4).
 *
 * <p><b>Titip = parkir stok</b> saat van atau cargo penuh, di tempat arbitrer (loket,
 * outlet, rumah kenalan). <b>BUKAN konsinyasi</b>: barangnya tidak dijual, dan sisanya
 * bertahan melewati penutupan trip.</p>
 *
 * <p>Server MEMBUAT-atau-MENEMUKAN lokasi {@code CARGO_TITIP} dari {@code titipPlace} —
 * tempat seperti ini tidak pernah didaftarkan lebih dulu, jadi lokasinya lahir bersama
 * dokumennya. Side effect: movement OUT {@code sourceLocationId} → IN lokasi titip,
 * diagregasi per (produk, kondisi).</p>
 *
 * @param sourceLocationId asal barang: van (umum) atau {@code CARGO_IN_TRANSIT} (sisa
 *                         yang tak muat saat mengambil cargo).
 * @param createdTz        zona (id IANA) tempat penitipan dicatat; movement mewarisinya.
 */
public record CreateTitipRequest(
        @NotNull UUID tripId,
        @NotNull UUID sourceLocationId,
        @NotNull @Valid TitipPlace titipPlace,
        LocalDateTime titipedAt,
        String notes,
        @NotEmpty @Valid List<Item> items,
        @NotBlank @ValidTimeZone String createdTz
) {

    /**
     * Tempat penitipan, diketik bebas di lapangan.
     *
     * <p>{@code name} inilah yang dipakai server untuk menemukan lokasi yang sudah ada —
     * dibandingkan tanpa peduli besar-kecil huruf, supaya menitip dua kali di loket yang
     * sama tidak melahirkan dua lokasi bersaldo separuh-separuh.</p>
     */
    public record TitipPlace(
            @NotBlank @Size(max = 100) String name,
            @NotNull TitipPlaceKind type
    ) {
    }

    /** Satu kemasan dititipkan; boleh beberapa baris per produk. */
    public record Item(
            @Size(max = 50) String packageLabel,
            @NotNull PackageType packageType,
            @NotNull UUID productId,
            @NotNull StockCondition condition,
            @NotNull @Positive Integer qty,
            BigDecimal weightKg
    ) {
    }
}
