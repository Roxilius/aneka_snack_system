package com.anekasnack.trip.model;

import com.anekasnack.stock.client.StockCondition;
import com.anekasnack.trip.entity.PackageType;
import com.anekasnack.trip.entity.StockTitipStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Response titip barang (API_CONTRACT §6.4).
 *
 * <p>{@code status} tetap {@code OPEN} selama masih ada sisa di baris mana pun — termasuk
 * setelah tripnya DITUTUP. Titip yang belum diambil adalah barang perusahaan yang masih
 * berada di tempat orang lain; menghilangkannya dari daftar saat trip selesai berarti
 * kehilangan jejaknya (UC-O-17 Alt-A).</p>
 *
 * @param titipLocationId lokasi {@code CARGO_TITIP} yang dibuat/ditemukan server.
 * @param titipPlaceName  nama tempatnya, dibawa ulang agar layar tidak perlu memanggil
 *                        daftar lokasi hanya untuk satu label.
 * @param createdTz       zona (id IANA) tempat penitipan dicatat; {@code titipedAt} UTC.
 */
public record StockTitipResponse(
        UUID id,
        UUID tripId,
        UUID sourceLocationId,
        UUID titipLocationId,
        String titipPlaceName,
        LocalDateTime titipedAt,
        String notes,
        StockTitipStatus status,
        List<Item> items,
        String createdTz
) {

    /**
     * @param pickedQty sudah terambil kembali; {@code qty - pickedQty} adalah sisa yang
     *                  masih dititipkan. Keduanya dibawa apa adanya alih-alih hanya
     *                  sisanya, supaya layar bisa menampilkan "40 dari 100 sudah diambil"
     *                  tanpa menyimpan angka awalnya sendiri.
     */
    public record Item(
            UUID id,
            String packageLabel,
            PackageType packageType,
            UUID productId,
            String productName,
            StockCondition condition,
            int qty,
            int pickedQty,
            BigDecimal weightKg
    ) {
    }
}
