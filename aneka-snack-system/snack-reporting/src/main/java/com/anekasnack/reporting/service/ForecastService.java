package com.anekasnack.reporting.service;

import com.anekasnack.reporting.model.ForecastProductResponse;

import java.util.List;
import java.util.UUID;

/** Forecast kebutuhan produksi (API_CONTRACT §14.4). */
public interface ForecastService {

    /**
     * @param period   jendela rata-rata dalam hari (30/60/90)
     * @param productId opsional; null berarti seluruh produk aktif
     */
    List<ForecastProductResponse> forecastProducts(int period, UUID productId);
}
