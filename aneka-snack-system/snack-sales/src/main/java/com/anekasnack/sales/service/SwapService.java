package com.anekasnack.sales.service;

import com.anekasnack.sales.model.CreateSwapRequest;
import com.anekasnack.sales.model.SwapResponse;

import java.util.UUID;

/**
 * Tukar barang (API_CONTRACT §11.5) — jalan keluar untuk barang yang SUDAH TERTAGIH.
 *
 * <p><b>Ia satu-satunya jalur yang mengeluarkan barang dari van tanpa menerbitkan satu pun
 * angka penjualan.</b> Dua sumbernya: retur penjualan langsung, dan kelebihan retur
 * konsinyasi yang ditolak {@code RETURN_EXCEEDS_QUOTATION} oleh balance stock (J16). Sejak
 * refund dicabut 14 Agu 2026, ini satu-satunya cara sistem menjawab outlet yang mengembalikan
 * barang yang uangnya sudah masuk.</p>
 *
 * <p><b>TUNTAS SEKETIKA, dan itu yang membuatnya sederhana.</b> Barangnya sudah dibayar, jadi
 * begitu ditukar ia milik outlet — tak ada dokumen yang menggantung menunggu balance
 * berikutnya, dan tak ada saldo lokasi outlet yang perlu dinolkan kelak. Balance stock karena
 * itu TIDAK mengenal swap sama sekali.</p>
 */
public interface SwapService {

    /**
     * @param salesUserId pelaku, dari TOKEN — tidak pernah dari body.
     */
    SwapResponse create(CreateSwapRequest request, UUID salesUserId);
}
