package com.anekasnack.trip.service;

import com.anekasnack.common.web.PageResponse;
import com.anekasnack.trip.entity.StockTitipStatus;
import com.anekasnack.trip.model.CreateTitipRequest;
import com.anekasnack.trip.model.StockTitipResponse;
import com.anekasnack.trip.model.TitipPickupRequest;
import com.anekasnack.trip.model.TitipPickupResponse;
import org.springframework.data.domain.Pageable;

import java.util.UUID;

/** Titip barang — parkir stok, BUKAN konsinyasi (API_CONTRACT §6.4). */
public interface TitipService {

    /** POST /stock/titips — idempotent; movement OUT asal → IN lokasi titip ad-hoc. */
    StockTitipResponse create(CreateTitipRequest request, UUID actorId);

    /** POST /stock/titip-pickups — ambil sebagian/penuh; movement OUT titip → IN van. */
    TitipPickupResponse pickup(TitipPickupRequest request, UUID actorId);

    /**
     * GET /stock/titips — berfilter, paginated.
     *
     * <p>{@code tripId} opsional: {@code ?status=OPEN} tanpa trip menjawab "apa saja yang
     * masih dititipkan", termasuk milik trip yang sudah ditutup.</p>
     */
    PageResponse<StockTitipResponse> list(UUID tripId, StockTitipStatus status, Pageable pageable);
}
