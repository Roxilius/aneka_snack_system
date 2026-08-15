package com.anekasnack.trip.service;

import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.common.exception.ResourceNotFoundException;
import com.anekasnack.master.client.ProductClient;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.stock.client.StockClient;
import com.anekasnack.stock.client.StockLocationClientResponse;
import com.anekasnack.stock.client.StockLocationType;
import com.anekasnack.trip.entity.Trip;
import com.anekasnack.trip.entity.TripStatus;
import com.anekasnack.trip.repository.TripRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.Collection;
import java.util.Set;
import java.util.UUID;

/**
 * Pemeriksaan bersama lintas service modul trip.
 *
 * <p>Dipisah karena enam service di modul ini menanyakan hal yang persis sama sebelum
 * bertindak: tripnya ada? sedang berjalan? lokasinya bertipe benar? produknya dikenal?
 * Enam salinan berarti enam peluang salah satunya lupa memeriksa — dan yang lupa tidak
 * menghasilkan galat, hanya dokumen yang menunjuk barang atau tempat yang tidak ada.
 * Pola yang sama sudah dipakai {@code StockLookup} di modul stok.</p>
 */
@Component
@RequiredArgsConstructor
public class TripLookup {

    private final TripRepository tripRepository;
    private final ProductClient productClient;
    private final StockClient stockClient;

    /** Resolve trip → 404 bila tak ada. */
    public Trip resolveTrip(UUID tripId) {
        return tripRepository.findById(tripId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Trip " + tripId + " tidak ditemukan"));
    }

    /**
     * Resolve trip DENGAN kunci baris — dipakai jalur yang mengubah statusnya (muat van,
     * tutup trip).
     */
    public Trip resolveTripForUpdate(UUID tripId) {
        return tripRepository.findForUpdate(tripId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Trip " + tripId + " tidak ditemukan"));
    }

    /**
     * Pastikan trip sedang BERJALAN — biaya, cargo, top-up, dan titip semuanya hanya
     * masuk akal di trip yang sedang di jalan.
     *
     * <p>422 {@code TRIP_NOT_ACTIVE}, bukan 400: permintaannya sendiri sah bentuknya,
     * yang tidak memungkinkan adalah keadaan tripnya.</p>
     */
    public void ensureInProgress(Trip trip) {
        if (trip.getStatus() != TripStatus.IN_PROGRESS) {
            throw new BusinessException(ErrorCode.TRIP_NOT_ACTIVE,
                    "Trip berstatus " + trip.getStatus()
                            + "; operasi ini hanya boleh saat trip IN_PROGRESS");
        }
    }

    /**
     * Resolve lokasi stok dan pastikan tipenya termasuk {@code expected}.
     *
     * <p>Tipe diperiksa, bukan diterima apa adanya: {@code POST /trips} yang menerima id
     * gudang sebagai {@code vanLocationId} akan membuat muat van memindahkan barang dari
     * gudang ke gudang itu sendiri — mutasi yang tercatat rapi dan sama sekali tidak
     * memindahkan apa pun.</p>
     */
    public StockLocationClientResponse resolveLocation(UUID locationId, String fieldName,
                                                       Set<StockLocationType> expected) {
        StockLocationClientResponse location = stockClient.getLocation(locationId)
                .orElseThrow(() -> new BusinessException(ErrorCode.VALIDATION_FAILED,
                        "Lokasi stok " + locationId + " tidak ditemukan"));
        if (!expected.contains(location.type())) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    fieldName + " harus lokasi bertipe " + expected + ", bukan "
                            + location.type());
        }
        return location;
    }

    /**
     * Pastikan seluruh produk dikenal — SATU panggilan batch untuk seluruh packing list,
     * bukan satu per baris.
     */
    public void ensureProductsExist(Collection<UUID> productIds) {
        if (productIds.isEmpty()) {
            return;
        }
        Set<UUID> known = productClient.getProducts(productIds).keySet();
        productIds.stream().filter(id -> !known.contains(id)).findFirst().ifPresent(missing -> {
            throw new ResourceNotFoundException("Produk " + missing + " tidak ditemukan");
        });
    }
}
