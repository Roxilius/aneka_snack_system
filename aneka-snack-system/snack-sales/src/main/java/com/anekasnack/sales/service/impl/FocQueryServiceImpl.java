package com.anekasnack.sales.service.impl;

import com.anekasnack.common.paging.PageResponses;
import com.anekasnack.master.client.ProductClientResponse;
import com.anekasnack.sales.entity.FocItem;
import com.anekasnack.sales.entity.FocPhoto;
import com.anekasnack.sales.entity.FocReason;
import com.anekasnack.sales.entity.FocTransaction;
import com.anekasnack.sales.model.FocListSummary;
import com.anekasnack.sales.model.FocTransactionResponse;
import com.anekasnack.sales.repository.FocItemRepository;
import com.anekasnack.sales.repository.FocPhotoRepository;
import com.anekasnack.sales.repository.FocReasonTotal;
import com.anekasnack.sales.repository.FocTransactionRepository;
import com.anekasnack.sales.service.FocQueryService;
import com.anekasnack.sales.service.support.SalesLabeler;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/** Sisi baca laporan FOC / pemberian barang gratis (API_CONTRACT §10.A.2). */
@Service
@RequiredArgsConstructor
public class FocQueryServiceImpl implements FocQueryService {

    private final FocTransactionRepository focTransactionRepository;
    private final FocItemRepository focItemRepository;
    private final FocPhotoRepository focPhotoRepository;
    private final SalesLabeler labeler;

    @Override
    @Transactional(readOnly = true)
    public FocListPage listFoc(UUID activityId, UUID tripId, UUID outletId, FocReason reason,
                               LocalDate dateFrom, LocalDate dateTo, Pageable pageable) {
        /*
         * TANPA SalesScope.requireAny — dan itu disengaja, bukan kelalaian. Daftar
         * invoice/kunjungan/quotation/kuitansi adalah lensa per-outlet/per-trip; ini
         * LAPORAN (UC-O-22). "Berapa banyak barang gratis keluar bulan ini" memang
         * pertanyaan se-perusahaan, dan mewajibkan lingkup membuat laporan itu mustahil
         * tanpa menyebut trip satu per satu.
         */
        LocalDateTime from = dateFrom == null ? null : dateFrom.atStartOfDay();
        /*
         * dateTo INKLUSIF: batas atas EKSKLUSIF di awal hari BERIKUTNYA. Membandingkan
         * `givenAt <= dateTo.atStartOfDay()` akan membuang seluruh FOC yang diberikan
         * pada hari itu setelah pukul 00:00 — yakni semuanya. LocalTime.MAX juga bukan
         * jawabannya: rentang yang berakhir di 23:59:59.999999999 melewatkan mikrodetik
         * terakhir hari itu, dan dua rentang berurutan bisa tumpang tindih di perbatasan.
         */
        LocalDateTime to = dateTo == null ? null : dateTo.plusDays(1).atStartOfDay();

        Page<FocTransaction> page = focTransactionRepository.search(
                activityId, tripId, outletId, reason, from, to, pageable);

        List<UUID> focIds = page.getContent().stream().map(FocTransaction::getId).toList();
        // `in ()` kosong bukan SQL yang sah — halaman tanpa FOC berhenti di sini.
        Map<UUID, List<FocItem>> itemsByFoc = focIds.isEmpty() ? Map.of()
                : focItemRepository.findByFocTransactionIdIn(focIds).stream()
                        .collect(Collectors.groupingBy(item -> item.getFocTransaction().getId()));
        Map<UUID, List<FocPhoto>> photosByFoc = focIds.isEmpty() ? Map.of()
                : focPhotoRepository.findByFocTransactionIdIn(focIds).stream()
                        .collect(Collectors.groupingBy(photo -> photo.getFocTransaction().getId()));

        // Tiga pelabelan lintas modul, ketiganya BATCH untuk seluruh halaman: laporan ini
        // memang melintasi outlet, trip, dan sales sekaligus, jadi versi per-baris di
        // sini adalah tiga N+1 sekaligus.
        Set<UUID> productIds = itemsByFoc.values().stream()
                .flatMap(List::stream)
                .map(FocItem::getProductId)
                .collect(Collectors.toSet());
        Map<UUID, ProductClientResponse> products = labeler.products(productIds);

        // Walk-in tak punya outlet (CHECK `foc_walk_in_or_outlet`) — id null disaring
        // lebih dulu supaya tidak ikut masuk sebagai kunci pencarian yang mustahil.
        Map<UUID, String> outletNames = labeler.outletNames(
                page.getContent().stream().map(FocTransaction::getOutletId)
                        .filter(Objects::nonNull).collect(Collectors.toSet()));
        Map<UUID, String> giverNames = labeler.userNames(
                page.getContent().stream().map(FocTransaction::getGivenByUserId)
                        .filter(Objects::nonNull).collect(Collectors.toSet()));

        /*
         * Rekap dihitung DATABASE atas SELURUH hasil filter, dengan filter yang sama
         * persis — bukan dijumlahkan dari `page.getContent()`. Titik paling mudah salah
         * di endpoint ini: laporan bulan dengan 300 FOC akan melaporkan angka 20 baris
         * pertama saja, dan tak ada yang terlihat salah di layar sebab jumlahnya memang
         * cocok dengan baris yang terlihat.
         */
        List<FocReasonTotal> totals = focTransactionRepository.sumByReason(
                activityId, tripId, outletId, reason, from, to);

        // EnumMap, bukan HashMap: kuncinya enum, dan urutan katalognya yang terbawa ke
        // JSON lebih mudah dibaca daripada urutan hash yang acak.
        // PARSIAL — alasan tanpa satu pun FOC memang tidak hadir sebagai kunci (§10.A.2);
        // merendernya sebagai "Rp 0" memberi kesan pernah ada padahal tidak.
        Map<FocReason, Long> byReason = new EnumMap<>(FocReason.class);
        totals.forEach(t -> byReason.put(t.reason(), t.totalValue()));
        long totalValue = totals.stream().mapToLong(FocReasonTotal::totalValue).sum();
        long totalTransactions = totals.stream().mapToLong(FocReasonTotal::transactionCount).sum();

        /*
         * Dua pencarian nama yang dijaga terhadap kunci null, dan alasannya BERBEDA.
         *
         * `outletId` memang nullable — walk-in tak punya outlet, jadi cabangnya nyata dan
         * sering terpakai.
         *
         * `givenByUserId` TIDAK: `foc_transactions.given_by_user_id` NOT NULL di V011,
         * sehingga cabang null-nya hari ini tak terjangkau. Penjaganya tetap dipasang
         * karena akibatnya asimetris — bila kolom itu kelak dilonggarkan, satu-satunya
         * gejalanya adalah jalur BACA yang mati, dan matinya hanya pada halaman yang
         * SELURUH barisnya tak punya pemberi: peta hasil pelabelan berbentuk `Map.of()`
         * saat himpunan id-nya kosong, dan `Map.of().get(null)` melempar NPE sedangkan
         * `HashMap` kosong mengembalikan null dengan tenang. Cacat yang muncul hanya pada
         * sebagian data adalah cacat yang lolos dari setiap percobaan manual.
         */
        var content = page.map(foc -> toFocResponse(foc,
                foc.getOutletId() == null ? null : outletNames.get(foc.getOutletId()),
                foc.getGivenByUserId() == null ? null : giverNames.get(foc.getGivenByUserId()),
                itemsByFoc.getOrDefault(foc.getId(), List.of()),
                photosByFoc.getOrDefault(foc.getId(), List.of()),
                products));

        return new FocListPage(PageResponses.from(content),
                new FocListSummary(totalValue, Math.toIntExact(totalTransactions), byReason));
    }

    /**
     * Dinamai {@code toFocResponse}, bukan {@code toResponse} polos — alasan yang sama
     * seperti {@code toQuotationResponse}: nama itu dipakai perakit response di service
     * tetangga, dan sewaktu keduanya masih satu kelas, overload {@code toResponse} membuat
     * method reference {@code ::toResponse} untuk foto activity menjadi ambigu.
     *
     * <p>{@code totalValue} yang dibawa ke sini adalah nilai INFORMASI, bukan pendapatan —
     * FOC tak pernah masuk hitungan penjualan mana pun (§8.4b, §14.1). Itu sebabnya ia
     * dibaca apa adanya dari kolomnya dan tidak pernah dijumlahkan ke angka omzet.</p>
     */
    private static FocTransactionResponse toFocResponse(
            FocTransaction foc, String outletName, String givenByUserName,
            List<FocItem> focItems, List<FocPhoto> focPhotos,
            Map<UUID, ProductClientResponse> products) {
        List<FocTransactionResponse.Item> items = focItems.stream()
                .map(item -> new FocTransactionResponse.Item(
                        item.getProductId(),
                        // Produk terhapus tetap tampil sebagai baris — yang hilang cuma namanya.
                        SalesLabeler.productName(products, item.getProductId()),
                        item.getQty(), item.getUnitPrice(), item.getSubtotal()))
                .toList();

        List<FocTransactionResponse.Photo> photos = focPhotos.stream()
                .map(photo -> new FocTransactionResponse.Photo(photo.getId(), photo.getPhotoUrl()))
                .toList();

        return new FocTransactionResponse(
                foc.getId(), foc.getDocNo(),
                foc.getActivity() == null ? null : foc.getActivity().getId(),
                foc.getOutletId(), outletName, foc.getTripId(), foc.isWalkIn(),
                foc.getRecipientName(), foc.getReason(), foc.getTotalValue(), foc.getNotes(),
                foc.getGivenAt(), items, photos,
                foc.getGivenByUserId(), givenByUserName, foc.getCreatedTz());
    }
}
