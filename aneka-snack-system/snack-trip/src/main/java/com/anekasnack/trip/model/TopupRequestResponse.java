package com.anekasnack.trip.model;

import com.anekasnack.trip.entity.TopupRequestStatus;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Response permintaan top-up (API_CONTRACT §6.3).
 *
 * <p>Status bergerak SENDIRI ke {@code FULFILLED}/{@code PARTIALLY_FULFILLED} saat gudang
 * menerbitkan cargo yang menyebut permintaan ini — tidak ada aksi "Penuhi" tersendiri.
 * Satu-satunya aksi manual adalah {@code REJECTED} (alasan wajib).</p>
 *
 * @param cargoShipmentId cargo yang memenuhi; null selama masih {@code PENDING} atau
 *                        {@code REJECTED}. Ada di sini supaya gudang bisa melompat dari
 *                        kotak masuk ke kiriman yang menjawabnya.
 * @param rejectReason    alasan penolakan; null selain status {@code REJECTED}.
 * @param createdTz       zona (id IANA) tempat permintaan diajukan; {@code requestedAt}
 *                        di atasnya UTC.
 */
public record TopupRequestResponse(
        UUID id,
        UUID tripId,
        UUID requestedByUserId,
        String requestedByUserName,
        String destination,
        String notes,
        TopupRequestStatus status,
        String rejectReason,
        UUID cargoShipmentId,
        LocalDateTime requestedAt,
        List<Item> items,
        String createdTz
) {

    /**
     * @param fulfilledQty berapa pcs yang benar-benar dikirim untuk produk ini; 0 selama
     *                     belum ada cargo. Dipajang berdampingan dengan {@code qty} agar
     *                     "terpenuhi sebagian" bisa dibaca sebagai angka, bukan hanya
     *                     sebagai label status.
     */
    public record Item(
            UUID id,
            UUID productId,
            String productName,
            int qty,
            int fulfilledQty
    ) {
    }
}
