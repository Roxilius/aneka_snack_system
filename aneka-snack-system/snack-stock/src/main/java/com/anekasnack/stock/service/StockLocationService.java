package com.anekasnack.stock.service;

import com.anekasnack.stock.client.StockLocationType;
import com.anekasnack.stock.model.StockLocationResponse;

import java.util.List;

/** Daftar lokasi stok (API_CONTRACT §5.5). */
public interface StockLocationService {

    /**
     * GET /stock/locations — berfilter tipe &amp; status aktif, tanpa paginasi.
     *
     * <p>Daftar polos, bukan {@code PageResponse}: instalasi ini punya satu gudang dan
     * beberapa van, dan memaksakan paginasi untuk dua baris hanya memaksa setiap
     * pemanggil membongkar amplop untuk mengisi satu dropdown. Pola yang sama dipakai
     * {@code /stock/balances/low-stock}.</p>
     */
    List<StockLocationResponse> list(StockLocationType type, Boolean isActive);
}
