package com.anekasnack.sales.service.impl;

import com.anekasnack.common.paging.PageResponses;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.master.client.ProductClientResponse;
import com.anekasnack.sales.entity.ActivityStockReturn;
import com.anekasnack.sales.entity.BalanceStockPhoto;
import com.anekasnack.sales.model.BalanceStockDocumentResponse;
import com.anekasnack.sales.repository.ActivityStockReturnRepository;
import com.anekasnack.sales.repository.BalanceStockDocumentRow;
import com.anekasnack.sales.repository.BalanceStockPhotoRepository;
import com.anekasnack.sales.service.BalanceStockQueryService;
import com.anekasnack.sales.service.support.SalesLabeler;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

import static com.anekasnack.sales.service.support.SalesScope.param;

/** Sisi baca balance stock (§9.1). Alasan keberadaannya di {@link BalanceStockQueryService}. */
@Service
@RequiredArgsConstructor
public class BalanceStockQueryServiceImpl implements BalanceStockQueryService {

    private final ActivityStockReturnRepository stockReturnRepository;
    private final BalanceStockPhotoRepository balanceStockPhotoRepository;
    private final SalesLabeler labeler;

    /**
     * Dua langkah, dan urutannya yang membuat paginasinya benar.
     *
     * <p>Pertama halaman DOKUMEN ditetapkan (query {@code GROUP BY}), baru barisnya diambil
     * untuk kunjungan yang masuk halaman itu. Kebalikannya — memaginasi baris lalu
     * mengelompokkan di memori — membelah dokumen di batas halaman: yang barisnya jatuh di
     * dua halaman tampil sebagai dua balance yang masing-masing tak lengkap, dan tak satu pun
     * dari keduanya terlihat salah, sebab keduanya berbentuk balance yang sah.</p>
     */
    @Override
    @Transactional(readOnly = true)
    public PageResponse<BalanceStockDocumentResponse> listDocuments(UUID activityId, UUID tripId,
                                                                     UUID outletId,
                                                                     UUID quotationId,
                                                                     Pageable pageable) {
        /*
         * Minimal satu penyaring berlingkup. Tanpa ini panggilan tanpa parameter memindai
         * seluruh `activity_stock_returns` — dan tabel itu tumbuh seumur pemakaian sistem,
         * bukan seumur trip.
         */
        com.anekasnack.sales.service.support.SalesScope.requireAny(
                param("activityId", activityId), param("tripId", tripId));

        Page<BalanceStockDocumentRow> halaman =
                stockReturnRepository.searchDocuments(activityId, tripId, outletId, quotationId,
                        pageable);
        if (halaman.isEmpty()) {
            return PageResponses.from(halaman.map(row -> null));
        }

        /*
         * Barisnya diambil per ACTIVITY, bukan per pasangan (activity, quotation) — alasannya
         * di javadoc repository: pasangan ber-quotationId null tak pernah cocok oleh bentuk
         * `(a, b) IN (…)`. Kelebihannya (balance LAIN di kunjungan yang sama) dibuang di
         * bawah saat baris dicocokkan ke dokumennya.
         */
        Set<UUID> activityIds = new LinkedHashSet<>(halaman.map(BalanceStockDocumentRow::getActivityId).toList());
        List<ActivityStockReturn> baris = stockReturnRepository.findByActivityIdIn(activityIds);

        Map<UUID, ProductClientResponse> produk = labeler.products(
                baris.stream().map(ActivityStockReturn::getProductId).toList());

        // Foto disaring per KUNJUNGAN juga, alasan yang sama dengan barisnya di atas —
        // pasangan ber-quotationId null tak pernah cocok oleh bentuk `(a, b) IN (…)`.
        List<BalanceStockPhoto> foto = balanceStockPhotoRepository.findByActivityIdIn(activityIds);

        return PageResponses.from(halaman.map(dokumen -> rakit(dokumen, baris, foto, produk)));
    }

    private BalanceStockDocumentResponse rakit(BalanceStockDocumentRow dokumen,
                                               List<ActivityStockReturn> semuaBaris,
                                               List<BalanceStockPhoto> semuaFoto,
                                               Map<UUID, ProductClientResponse> produk) {
        List<ActivityStockReturn> milikDokumen = semuaBaris.stream()
                .filter(row -> row.getActivity().getId().equals(dokumen.getActivityId()))
                /*
                 * `Objects.equals`, bukan `equals` biasa: `quotationId` boleh null di kedua
                 * sisi, dan dokumen ber-quotation null memang harus mengumpulkan baris yang
                 * quotation-nya juga null. Perbandingan yang melempar NPE di sini akan
                 * menjatuhkan seluruh daftar gara-gara satu baris data lama.
                 */
                .filter(row -> Objects.equals(row.getQuotationId(), dokumen.getQuotationId()))
                .toList();

        List<BalanceStockDocumentResponse.ReturnItem> items = new ArrayList<>();
        for (ActivityStockReturn row : milikDokumen) {
            ProductClientResponse p = produk.get(row.getProductId());
            items.add(new BalanceStockDocumentResponse.ReturnItem(
                    row.getProductId(),
                    p == null ? null : p.name(),
                    row.getQtyGood(), row.getQtyObbf(), row.getQtySpoiled()));
        }

        /*
         * `notes` dan `createdAt` diambil dari baris PERTAMA dokumen ini, bukan dari
         * sembarang baris: catatan ditulis sekali untuk seluruh balance lalu disalin ke tiap
         * barisnya oleh `toStockReturn`, dan `created_at` yang berarti adalah saat dokumennya
         * tercatat — bukan saat baris terakhirnya selesai tersimpan.
         */
        String notes = milikDokumen.isEmpty() ? null : milikDokumen.get(0).getNotes();

        return new BalanceStockDocumentResponse(
                dokumen.getActivityId(),
                dokumen.getQuotationId(),
                milikDokumen.stream().map(ActivityStockReturn::getId).toList(),
                notes,
                dokumen.getCreatedAt(),
                /*
                 * Zona DIWARISI kunjungannya (keputusan terkunci #8). Tabel ini memang tak
                 * punya kolomnya sendiri, dan membaca zona SERVER di sini akan memajang jam
                 * dokumen meleset dari induknya — server berjalan di UTC.
                 */
                dokumen.getActivityCreatedTz(),
                items,
                semuaFoto.stream()
                        .filter(row -> row.getActivity().getId().equals(dokumen.getActivityId()))
                        .filter(row -> Objects.equals(row.getQuotationId(),
                                dokumen.getQuotationId()))
                        .map(BalanceStockPhoto::getPhotoUrl)
                        .toList());
    }
}
