package com.anekasnack.master.service;

import com.anekasnack.master.model.AssignRouteOutletsRequest;
import com.anekasnack.master.model.RouteRequest;
import com.anekasnack.master.model.RouteResponse;
import com.anekasnack.common.web.PageResponse;
import org.springframework.data.domain.Pageable;

import java.util.UUID;

/** Use case rute kunjungan van (API_CONTRACT §4.7, FR-MD-05). */
public interface RouteService {

    /** {@code search} menyaring berdasarkan NAMA rute; {@code null}/kosong = seluruh rute. */
    PageResponse<RouteResponse> list(String search, Pageable pageable);

    /**
     * Rute yang MEMUAT sebuah outlet — sumber kartu "Masuk rute" di halaman detail
     * outlet. Satu outlet boleh berada di lebih dari satu rute, jadi tetap berhalaman.
     */
    PageResponse<RouteResponse> listByOutlet(UUID outletId, Pageable pageable);

    /**
     * Satu rute beserta SELURUH susunan outletnya — sumber halaman
     * {@code /owner/routes/{id}}. Sebelum ini daftar adalah satu-satunya jalan membaca
     * rute, dan itu yang membuat halaman penyusun urutan mustahil (pola yang sama sudah
     * dilunasi untuk outlet: {@code GET /outlets/{id}}).
     */
    RouteResponse get(UUID id);

    RouteResponse create(RouteRequest request);

    /** Hanya nama/deskripsi — susunan outlet lewat {@link #assignOutlets}. */
    RouteResponse update(UUID id, RouteRequest request);

    /** Replace seluruh susunan outlet route (idempotent). */
    RouteResponse assignOutlets(UUID id, AssignRouteOutletsRequest request);

    void delete(UUID id);
}
