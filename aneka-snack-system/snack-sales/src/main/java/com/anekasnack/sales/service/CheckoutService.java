package com.anekasnack.sales.service;

import com.anekasnack.sales.model.CheckoutRequest;
import com.anekasnack.sales.model.CheckoutResponse;

import java.util.UUID;

/**
 * Langkah TERAKHIR kunjungan (API_CONTRACT §10.A.1): menutup kunjungan, sekaligus mencatat
 * barang gratis bila ada.
 *
 * <p><b>Satu-satunya pintu penutup kunjungan.</b> {@code POST /activities/{id}/complete}
 * (§7.3) dicabut 21 Agu 2026 justru untuk itu — dua endpoint yang menghasilkan status yang
 * sama berarti dua tempat yang harus mengurus akibat yang sama, dan yang satu pasti
 * tertinggal.</p>
 */
public interface CheckoutService {

    /** @param salesUserId pelaku, dari TOKEN — tidak pernah dari body. */
    CheckoutResponse checkout(CheckoutRequest request, UUID salesUserId);
}
