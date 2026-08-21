package com.anekasnack.trip.model;

import com.anekasnack.stock.client.StockCondition;
import com.anekasnack.trip.entity.CargoShipmentStatus;
import com.anekasnack.trip.entity.PackageType;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Response cargo shipment (API_CONTRACT §6.2).
 *
 * <p>Status hanya {@code IN_TRANSIT} → {@code PICKED_UP} (atau {@code CANCELED}).
 * <b>Tidak ada {@code ARRIVED}</b> (dibuang 19 Jul 2026): gudang tidak punya cara
 * mengetahui kapan barang tiba di loket, sehingga status itu akan selalu diisi tebakan.</p>
 *
 * @param topupRequestId permintaan top-up yang dipenuhi kiriman ini; null bila cargo
 *                       dikirim tanpa diminta.
 * @param notes          catatan GUDANG, ditulis saat kiriman dibuat.
 * @param pickedAt       kapan sales mengambilnya; null selama masih {@code IN_TRANSIT}.
 * @param pickupNotes    catatan SALES saat mengambil. Sengaja BUKAN {@code notes}: dua
 *                       field bernama sama di satu respons adalah cara termurah membuat
 *                       catatan sales terbaca sebagai catatan gudang.
 * @param receivedItems  jumlah yang benar-benar diterima per (produk, kondisi); null
 *                       selama belum diambil. Kiriman yang diambil SEBELUM tabel
 *                       {@code cargo_pickup_items} ada juga null — dan layar harus
 *                       MENGAKU tidak tahu alih-alih menyamakannya dengan surat jalan.
 * @param createdTz      zona (id IANA) tempat pengiriman dicatat; {@code shippedAt} di
 *                       atasnya UTC. Klien menampilkan {@code shippedAt} MEMAKAI zona ini.
 */
public record CargoShipmentResponse(
        UUID id,
        String docNo,
        UUID tripId,
        UUID topupRequestId,
        String expedition,
        String trackingNo,
        String destinationCity,
        String destinationLoket,
        LocalDateTime shippedAt,
        LocalDateTime estimatedArrivalAt,
        BigDecimal totalWeightKg,
        CargoShipmentStatus status,
        String notes,
        List<Item> items,
        LocalDateTime pickedAt,
        String pickupNotes,
        List<ReceivedItem> receivedItems,
        String createdTz
) {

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

    /**
     * Satu baris jumlah terima — per (produk, kondisi), BUKAN per kemasan: kardus yang
     * sudah dibuka di loket tidak lagi punya identitas yang bisa dicocokkan.
     *
     * @param qty        pcs diterima; boleh 0 (dikirim, tidak diterima sama sekali).
     * @param shippedQty pcs menurut surat jalan; 0 untuk produk yang tak pernah dikirim.
     * @param variance   {@code qty - shippedQty} dari kolom GENERATED di database.
     */
    public record ReceivedItem(
            UUID productId,
            StockCondition condition,
            int qty,
            int shippedQty,
            int variance
    ) {
    }
}
