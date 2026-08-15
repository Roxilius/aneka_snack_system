package com.anekasnack.sales.model;

import com.anekasnack.sales.entity.FocReason;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Response FOC + items + photos (API_CONTRACT §10.A.1–10.A.3).
 *
 * @param outletName       nama outlet, atau {@code null} — pada FOC WALK-IN memang tak
 *                         ada outletnya (CHECK {@code foc_walk_in_or_outlet}), dan pada
 *                         outlet yang sudah dihapus yang hilang cuma labelnya.
 * @param totalValue       nilai INFORMASI, BUKAN pendapatan. FOC tak pernah masuk
 *                         hitungan penjualan mana pun (§8.4b, §14.1) — angka rupiah
 *                         telanjang di layar terbaca sebagai penjualan tambahan, jadi
 *                         layar wajib mengatakannya.
 * @param givenByUserName  nama pemberi, atau {@code null} bila akunnya sudah dihapus;
 *                         {@code givenByUserId} tetap ada sebagai jejak yang tak bisa
 *                         hilang.
 * @param createdTz        zona (id IANA) tempat pemberian dicatat; {@code givenAt} di
 *                         atasnya UTC. Klien menampilkan {@code givenAt} MEMAKAI zona ini.
 */
public record FocTransactionResponse(
        UUID id,
        String docNo,
        UUID activityId,
        UUID outletId,
        String outletName,
        UUID tripId,
        boolean isWalkIn,
        String recipientName,
        FocReason reason,
        long totalValue,
        String notes,
        LocalDateTime givenAt,
        List<Item> items,
        List<Photo> photos,
        UUID givenByUserId,
        String givenByUserName,
        String createdTz
) {

    public record Item(
            UUID productId, String productName, int qty, long unitPrice, long subtotal) {
    }

    public record Photo(UUID id, String photoUrl) {
    }
}
