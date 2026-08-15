package com.anekasnack.trip.service;

import com.anekasnack.common.web.PageResponse;
import com.anekasnack.trip.entity.TripStatus;
import com.anekasnack.trip.model.CloseTripRequest;
import com.anekasnack.trip.model.CreateTripRequest;
import com.anekasnack.trip.model.TripClosureResponse;
import com.anekasnack.trip.model.TripDetailResponse;
import com.anekasnack.trip.model.TripResponse;
import org.springframework.data.domain.Pageable;

import java.util.Optional;
import java.util.UUID;

/** Trip: buat, daftar, detail, tutup (API_CONTRACT §6.1). */
public interface TripService {

    /** POST /trips — status awal {@code PLANNED}. */
    TripResponse create(CreateTripRequest request, UUID actorId);

    /** GET /trips — berfilter, paginated; nama rute &amp; sales dilengkapi batch. */
    PageResponse<TripResponse> list(UUID salesUserId, TripStatus status, Pageable pageable);

    /** GET /trips/{id} — detail + ringkasan berjalan. */
    TripDetailResponse detail(UUID tripId);

    /**
     * GET /trips/current — trip yang sedang dijalani SATU sales (§6.1).
     *
     * <p>Namanya {@code current}, bukan {@code active}: {@code TripClient} sudah memakai
     * kata "aktif" untuk dua arti berbeda di modul ini ({@code PLANNED}+{@code IN_PROGRESS}
     * pada guard hapus rute, {@code IN_PROGRESS} saja pada KPI dashboard), dan menumpang
     * kata yang sama untuk arti ketiga adalah jebakan bagi pembaca berikutnya.</p>
     *
     * <p>Yang dibalas {@link TripResponse}, BUKAN {@link TripDetailResponse}: detail
     * membawa {@code summary} berisi kas &amp; piutang, dan justru itulah alasan V003
     * menolak memberikan {@code trip:read} kepada sales. Endpoint ini menjawab pertanyaan
     * yang jauh lebih sempit — "trip saya yang mana?" — dan lingkupnya dijamin oleh
     * KONSTRUKSI: {@code salesUserId} datang dari token, tidak pernah dari parameter.</p>
     *
     * <p>{@link Optional#empty()} bila sales tidak sedang menjalani maupun menunggu trip.
     * Itu keadaan NORMAL (antar-trip), bukan kesalahan — pemanggil membalasnya sebagai
     * {@code data: null}, bukan 404.</p>
     */
    Optional<TripResponse> findCurrentForSales(UUID salesUserId);

    /** POST /trips/{id}/close — verifikasi setoran &amp; finalisasi (OWNER). */
    TripClosureResponse close(UUID tripId, CloseTripRequest request, UUID actorId);
}
