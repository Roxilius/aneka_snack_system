package com.anekasnack.sales.service;

import com.anekasnack.common.web.PageResponse;
import com.anekasnack.sales.model.BalanceStockDocumentResponse;
import org.springframework.data.domain.Pageable;

import java.util.UUID;

/**
 * Sisi BACA balance stock (API_CONTRACT §9.1).
 *
 * <p><b>Kenapa ia ada, padahal §9.1 sempat menyatakan sebaliknya.</b> Javadoc
 * {@code BalanceStockController} dulu berbunyi "tidak ada sisi baca di sini — endpoint baca
 * tersendiri hanya akan menjadi cara KEDUA menanyakan hal yang sama". Alasan itu benar
 * selama satu-satunya pembacanya adalah layar yang baru saja mengirimnya. Ia berhenti benar
 * begitu aplikasi mobile memajang riwayat kunjungan: dokumen balance TIDAK punya tabel cache
 * di perangkat, sehingga satu-satunya jejaknya di sana adalah payload entri antreannya
 * sendiri — hidup hanya di perangkat yang mencatatnya, dan hilang PERMANEN begitu sales
 * ganti HP, memasang ulang aplikasi, atau menekan "Hapus data lokal". Termasuk saat
 * dibutuhkan menjawab sanggahan outlet atas tagihannya.</p>
 *
 * <p>Terpisah dari {@code BalanceStockService} yang menulis, mengikuti pembelahan yang sudah
 * dipakai quotation: mencatat balance menggerakkan stok dan menerbitkan tagihan, sedangkan
 * membacanya tidak menyentuh apa pun. Izinnya pun berbeda — {@code balance_stock:read}
 * versus {@code balance_stock:create}.</p>
 */
public interface BalanceStockQueryService {

    /**
     * Dokumen balance, dikelompokkan per {@code (activityId, quotationId)}.
     *
     * <p><b>Bukan per activity saja.</b> Satu kunjungan boleh memuat lebih dari satu balance:
     * J10 hanya melarang dua slip TERBUKA berdampingan di satu outlet saat penerbitan, dan
     * begitu slip lama ditutup, slip baru boleh terbit lalu ikut di-balance pada kunjungan
     * yang sama. Mengelompokkan per activity saja akan melipat dua dokumen berbeda menjadi
     * satu — dan hasilnya tetap terlihat seperti balance yang sah.</p>
     *
     * @param activityId  penyaring; minimal salah satu dari {@code activityId}/{@code tripId}
     *                    WAJIB — tanpa penyaring, panggilan ini memindai seluruh tabel.
     * @param quotationId menjawab pertanyaan terbalik: "balance mana yang menutup slip ini?"
     */
    PageResponse<BalanceStockDocumentResponse> listDocuments(UUID activityId, UUID tripId,
                                                             UUID outletId, UUID quotationId,
                                                             Pageable pageable);
}
