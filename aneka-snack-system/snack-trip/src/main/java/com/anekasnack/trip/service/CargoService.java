package com.anekasnack.trip.service;

import com.anekasnack.common.web.PageResponse;
import com.anekasnack.trip.entity.CargoShipmentStatus;
import com.anekasnack.trip.model.CargoPickupRequest;
import com.anekasnack.trip.model.CargoPickupResponse;
import com.anekasnack.trip.model.CargoShipmentResponse;
import com.anekasnack.trip.model.CreateCargoShipmentRequest;
import org.springframework.data.domain.Pageable;

import java.util.UUID;

/** Kiriman cargo &amp; pengambilannya di loket (API_CONTRACT §6.2). */
public interface CargoService {

    /**
     * POST /cargo/shipments — movement OUT gudang → IN {@code CARGO_IN_TRANSIT}.
     *
     * <p>Bila {@code topupRequestId} diisi, status permintaannya bergerak SENDIRI ke
     * {@code FULFILLED}/{@code PARTIALLY_FULFILLED}. Inilah satu-satunya cara memenuhi
     * top-up — tidak ada aksi "Penuhi" tersendiri (UC-W-13 Alt-A).</p>
     */
    CargoShipmentResponse createShipment(CreateCargoShipmentRequest request, UUID actorId);

    /** POST /cargo/shipments/{id}/pickup — movement OUT transit → IN van; → {@code PICKED_UP}. */
    CargoPickupResponse pickup(UUID shipmentId, CargoPickupRequest request, UUID actorId);

    /** GET /cargo/shipments — berfilter, paginated. */
    PageResponse<CargoShipmentResponse> list(UUID tripId, CargoShipmentStatus status,
                                             Pageable pageable);
}
