package com.anekasnack.stock.service;

import com.anekasnack.common.exception.ResourceNotFoundException;
import com.anekasnack.master.client.ProductClient;
import com.anekasnack.stock.entity.StockLocation;
import com.anekasnack.stock.repository.StockLocationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Lookup bersama lintas service stock (resolve lokasi, validasi produk lintas
 * modul) — dipisah agar tidak diduplikasi di batch/opname/movement service.
 */
@Component
@RequiredArgsConstructor
public class StockLookup {

    private final StockLocationRepository locationRepository;
    private final ProductClient productClient;

    /** Resolve lokasi in-module → 404 bila tak ada. */
    public StockLocation resolveLocation(UUID locationId) {
        return locationRepository.findById(locationId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Lokasi stok " + locationId + " tidak ditemukan"));
    }

    /** Validasi produk via ProductClient → 404 bila tak ada / soft-deleted. */
    public void ensureProductExists(UUID productId) {
        if (productClient.getProduct(productId).isEmpty()) {
            throw new ResourceNotFoundException("Produk " + productId + " tidak ditemukan");
        }
    }
}
