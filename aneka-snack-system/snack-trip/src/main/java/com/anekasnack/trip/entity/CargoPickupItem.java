package com.anekasnack.trip.entity;

import com.anekasnack.stock.client.StockCondition;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.UUID;

/**
 * Jumlah yang BENAR-BENAR diterima sales, per (produk, kondisi).
 *
 * <p>Bukan per kemasan seperti {@link CargoShipmentItem}: kardus yang sudah dibuka di
 * loket tidak lagi punya identitas yang bisa dicocokkan dengan label mana pun. Sebelum
 * tabel ini ada, {@code receivedItems} dipakai memindahkan stok lalu dibuang — yang
 * tersisa hanya {@code stock_movements} yang sudah teragregasi, sehingga selisih
 * kirim-vs-terima tidak tersimpan di mana pun dalam sistem.</p>
 */
@Entity
@Table(name = "cargo_pickup_items", schema = "trip")
@Getter
@Setter
@NoArgsConstructor
public class CargoPickupItem {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "pickup_id", nullable = false)
    private CargoPickup pickup;

    /** FK lintas modul ke products(id) — UUID polos. */
    @Column(name = "product_id", nullable = false)
    private UUID productId;

    @Enumerated(EnumType.STRING)
    @Column(name = "condition", nullable = false, length = 20)
    private StockCondition condition = StockCondition.GOOD;

    /**
     * Pcs diterima. Boleh 0 — baris yang dikirim tapi tidak diterima sama sekali tetap
     * disimpan, kalau tidak "0 dari 60" hilang dan selisih terbesar justru jadi
     * satu-satunya yang tak terlihat.
     */
    @Column(name = "qty", nullable = false)
    private Integer qty;

    /** Pcs menurut surat jalan; 0 untuk produk yang tak pernah dikirim. */
    @Column(name = "shipped_qty", nullable = false)
    private Integer shippedQty = 0;

    /**
     * {@code qty - shippedQty}, dihitung DATABASE (kolom GENERATED). Dipetakan
     * read-only: dua sumber untuk satu angka pasti menyimpang suatu hari, dan yang
     * menyimpang diam-diam adalah angka selisih.
     */
    @Column(name = "variance", insertable = false, updatable = false)
    private Integer variance;
}
