package com.anekasnack.stock.service.impl;

import com.anekasnack.stock.client.StockLocationType;
import com.anekasnack.stock.entity.StockLocation;
import com.anekasnack.stock.model.StockLocationResponse;
import com.anekasnack.stock.repository.StockLocationRepository;
import com.anekasnack.stock.service.StockLocationService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * Daftar lokasi stok (API_CONTRACT §5.5).
 *
 * <p><b>Sengaja tanpa cache Redis</b> meski daftar bacaan lain di modul ini memakainya.
 * Isinya bertambah sendiri setiap kali sales menitipkan barang di tempat baru
 * ({@code StockClient.findOrCreateTitipLocation}), sehingga cache-nya harus di-bump dari
 * jalur tulis modul TRIP — kopling yang jauh lebih mahal daripada satu query atas tabel
 * berisi belasan baris.</p>
 */
@Service
@RequiredArgsConstructor
public class StockLocationServiceImpl implements StockLocationService {

    private final StockLocationRepository locationRepository;

    @Override
    @Transactional(readOnly = true)
    public List<StockLocationResponse> list(StockLocationType type, Boolean isActive) {
        return locationRepository.search(type, isActive).stream()
                .map(StockLocationServiceImpl::toResponse)
                .toList();
    }

    private static StockLocationResponse toResponse(StockLocation l) {
        return new StockLocationResponse(l.getId(), l.getType(), l.getName(),
                l.getOwnerUserId(), l.isActive());
    }
}
