package com.anekasnack.trip.service;

import com.anekasnack.common.web.PageResponse;
import com.anekasnack.trip.entity.TopupRequestStatus;
import com.anekasnack.trip.model.CreateTopupRequest;
import com.anekasnack.trip.model.RejectTopupRequest;
import com.anekasnack.trip.model.TopupRequestResponse;
import org.springframework.data.domain.Pageable;

import java.util.UUID;

/**
 * Permintaan top-up (API_CONTRACT §6.3).
 *
 * <p><b>Tidak ada method "penuhi".</b> Pemenuhan ADALAH penerbitan cargo yang menyebut
 * {@code topupRequestId} ({@code CargoService.createShipment}). Aksi "Penuhi" tersendiri
 * hanya akan mengubah status tanpa memindahkan barang — status yang berbohong
 * (UC-W-13 Alt-A).</p>
 */
public interface TopupService {

    /** POST /topup-requests — idempotent; tidak menggerakkan stok. */
    TopupRequestResponse create(CreateTopupRequest request, UUID actorId);

    /** POST /topup-requests/{id}/reject — alasan WAJIB. */
    TopupRequestResponse reject(UUID requestId, RejectTopupRequest request, UUID actorId);

    /** GET /topup-requests — berfilter, paginated. */
    PageResponse<TopupRequestResponse> list(UUID tripId, TopupRequestStatus status,
                                            Pageable pageable);
}
