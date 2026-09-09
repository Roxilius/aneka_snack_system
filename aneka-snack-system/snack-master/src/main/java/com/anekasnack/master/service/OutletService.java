package com.anekasnack.master.service;

import com.anekasnack.master.client.OutletClient;
import com.anekasnack.master.entity.OutletStatus;
import com.anekasnack.master.model.OutletRequest;
import com.anekasnack.master.model.OutletResponse;
import com.anekasnack.common.web.PageResponse;
import org.springframework.data.domain.Pageable;

import java.util.UUID;

/**
 * Use case outlet (API_CONTRACT §4.5, FR-MD-03/04) sekaligus impl kontrak
 * lintas modul {@link OutletClient}.
 */
public interface OutletService extends OutletClient {

    PageResponse<OutletResponse> list(OutletStatus status, String search, UUID provinceId,
                                      Pageable pageable);

    /**
     * Satu outlet — sumber halaman detail {@code /owner/outlets/{id}}.
     *
     * <p>Berbeda dari {@link #getOutlet(UUID)} yang melayani modul lain lewat
     * {@link OutletClient}: yang itu hanya membawa id/nama/status secukupnya untuk
     * memeriksa outlet layak transaksi, sedangkan ini membawa {@code OutletResponse}
     * penuh (alamat, kontak, koordinat, price code) yang memang dipajang layar.</p>
     */
    OutletResponse get(UUID id);

    /**
     * Buat outlet — selalu {@code ACTIVE}, siapa pun pembuatnya (persetujuan owner dicabut
     * 2 Sep 2026). {@code request.id()} yang terisi dipakai apa adanya sebagai PK (pola
     * J8); bentrok dibalas 409. {@code request.tripId()} yang menunjuk trip berjalan
     * menyisipkan outlet ini ke rute trip itu.
     *
     * @param isOwner hanya menentukan apakah owner perlu DIKABARI, bukan status outlet.
     */
    OutletResponse create(OutletRequest request, UUID userId, boolean isOwner);

    OutletResponse update(UUID id, OutletRequest request);

    void delete(UUID id);
}
