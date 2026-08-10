package com.anekasnack.master.service;

import com.anekasnack.master.client.PriceClient;

/**
 * Resolusi harga efektif (API_CONTRACT §4.6, FR-PRICE-01) — impl kontrak lintas modul
 * {@link PriceClient}.
 *
 * <p>Tidak lagi punya endpoint sendiri: penyuntingan harga kini hidup di
 * {@link PriceCodeService} ({@code /api/price-codes}). Yang tersisa di sini adalah
 * satu pertanyaan yang ditanyakan modul penjualan — "berapa harga produk X di outlet
 * Y" — dan tanda tangannya sengaja TIDAK berubah meski modelnya berubah total.</p>
 */
public interface PriceService extends PriceClient {
}
