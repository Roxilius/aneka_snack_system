package com.anekasnack.sales.service;

import com.anekasnack.common.web.PageResponse;
import com.anekasnack.sales.model.SwapResponse;
import org.springframework.data.domain.Pageable;

import java.util.UUID;

/**
 * Sisi BACA tukar barang (API_CONTRACT §11.5).
 *
 * <p>Terpisah dari {@link SwapService} yang menulis, mengikuti pembelahan yang sudah dipakai
 * slip &amp; balance: mencatat swap menggerakkan stok, sedangkan membacanya tidak menyentuh
 * apa pun. Izinnya pun berbeda — {@code swap:read} versus {@code swap:create}.</p>
 *
 * <p><b>Tanpa penyaring "belum tuntas"</b>, dan itu pernyataan: swap tuntas pada saat ia
 * dibuat. Penyaring yang selalu menjawab himpunan kosong akan membuat pembaca berikutnya
 * mengira ada keadaan menggantung yang sebenarnya tak pernah ada.</p>
 */
public interface SwapQueryService {

    /**
     * @param activityId  penyaring; minimal salah satu dari keempatnya WAJIB — tanpa
     *                    lingkup, panggilan ini memindai seluruh tabel.
     * @param quotationId menjawab pertanyaan terbalik: "barang slip ini pernah ditukar apa
     *                    saja?"
     */
    PageResponse<SwapResponse> listSwaps(UUID activityId, UUID tripId, UUID outletId,
                                         UUID quotationId, Pageable pageable);
}
