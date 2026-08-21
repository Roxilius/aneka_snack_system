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

    /**
     * GET /cargo/shipments — berfilter, paginated.
     *
     * @param restrictToSalesUserId batas KEPEMILIKAN, bukan filter biasa. {@code null}
     *                              berarti pemanggil memegang {@code cargo:read} dan
     *                              melihat seluruh kiriman; berisi id berarti ia hanya
     *                              memegang {@code cargo:read_own}, sehingga hasilnya
     *                              dipaksa tersaring ke trip milik id itu. Nilainya
     *                              SELALU berasal dari token — tak pernah dari parameter
     *                              permintaan, sebab parameter bisa diisi id orang lain.
     *                              Ia menyempitkan {@code tripId}, tak pernah
     *                              melebarkannya.
     */
    PageResponse<CargoShipmentResponse> list(UUID tripId, CargoShipmentStatus status,
                                             UUID restrictToSalesUserId, Pageable pageable);

    /**
     * GET /cargo/shipments/{id} — satu kiriman beserta packing list &amp; jumlah terimanya.
     *
     * <p>Bentuk responsnya PERSIS sama dengan satu elemen {@link #list} — perakitannya
     * memang dipakai ulang, bukan ditulis kedua kalinya. Halaman rincian yang menerima
     * bentuk sedikit berbeda dari daftarnya akan menyimpang diam-diam begitu salah satu
     * sisi bertambah field, dan yang paling mungkin ikut menyimpang adalah angka selisih.</p>
     *
     * @param restrictToSalesUserId batas kepemilikan, artinya sama dengan di {@link #list}.
     *                              Kiriman milik trip orang lain diperlakukan seperti TIDAK
     *                              ADA, bukan ditolak 403: membedakan "tidak ada" dari "ada
     *                              tapi bukan milikmu" tetap membocorkan keberadaannya, dan
     *                              id kiriman gampang ditebak berurutan.
     * @throws com.anekasnack.common.exception.ResourceNotFoundException bila id tak ada —
     *         atau ada tetapi di luar batas kepemilikan pemanggil.
     */
    CargoShipmentResponse get(UUID shipmentId, UUID restrictToSalesUserId);
}
