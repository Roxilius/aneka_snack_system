package com.anekasnack.sales.service.impl;

import com.anekasnack.common.paging.PageResponses;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.master.client.ProductClientResponse;
import com.anekasnack.sales.entity.Invoice;
import com.anekasnack.sales.entity.Quotation;
import com.anekasnack.sales.entity.QuotationItem;
import com.anekasnack.sales.entity.QuotationPhoto;
import com.anekasnack.sales.model.QuotationResponse;
import com.anekasnack.sales.repository.InvoiceRepository;
import com.anekasnack.sales.repository.QuotationItemRepository;
import com.anekasnack.sales.repository.QuotationPhotoRepository;
import com.anekasnack.sales.repository.QuotationRepository;
import com.anekasnack.sales.service.QuotationQueryService;
import com.anekasnack.sales.service.support.SalesLabeler;
import com.anekasnack.sales.service.support.SalesScope;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import static com.anekasnack.sales.service.support.SalesScope.param;

/** Sisi baca quotation / Stock In Slip (API_CONTRACT §8.1). */
@Service
@RequiredArgsConstructor
public class QuotationQueryServiceImpl implements QuotationQueryService {

    private final QuotationRepository quotationRepository;
    private final QuotationItemRepository quotationItemRepository;
    private final QuotationPhotoRepository quotationPhotoRepository;
    private final InvoiceRepository invoiceRepository;
    private final SalesLabeler labeler;

    @Override
    @Transactional(readOnly = true)
    public PageResponse<QuotationResponse> listQuotations(UUID activityId, UUID tripId,
                                                          UUID outletId, Boolean isReturned,
                                                          Pageable pageable) {
        SalesScope.requireAny(param("activityId", activityId), param("tripId", tripId),
                param("outletId", outletId));
        Page<Quotation> page = quotationRepository.search(activityId, tripId, outletId,
                isReturned, pageable);
        List<UUID> quotationIds = page.getContent().stream().map(Quotation::getId).toList();

        // `in ()` kosong bukan SQL yang sah — halaman tanpa quotation berhenti di sini.
        Map<UUID, List<QuotationItem>> itemsByQuotation = quotationIds.isEmpty() ? Map.of()
                : quotationItemRepository.findByQuotationIdIn(quotationIds).stream()
                        .collect(Collectors.groupingBy(item -> item.getQuotation().getId()));

        /*
         * Invoice yang lahir dari tiap quotation. Inilah sambungan terakhir rantai
         * `activity → quotation → invoice`: bentuknya sudah lama ada di
         * `QuotationResponse.invoice` tetapi tak pernah diisi, sehingga owner melihat
         * kunjungan dan invoice berdampingan tanpa tahu mana lahir dari mana.
         *
         * `toMap` dengan pemenang-pertama: satu quotation semestinya menerbitkan paling
         * banyak satu invoice, dan bila skema kelak melonggar, memilih diam lebih baik
         * daripada melempar IllegalStateException di jalur BACA.
         */
        Map<UUID, Invoice> invoiceByQuotation = quotationIds.isEmpty() ? Map.of()
                : invoiceRepository.findByQuotationIdIn(quotationIds).stream()
                        .collect(Collectors.toMap(inv -> inv.getQuotation().getId(),
                                inv -> inv, (a, b) -> a));

        // Nama produk untuk SELURUH item sehalaman diambil sekali (anti N+1 lintas modul),
        // pola yang sama dengan InvoiceQueryServiceImpl & FocQueryServiceImpl.
        Set<UUID> productIds = itemsByQuotation.values().stream()
                .flatMap(List::stream)
                .map(QuotationItem::getProductId)
                .collect(Collectors.toSet());
        Map<UUID, ProductClientResponse> products = labeler.products(productIds);

        // Foto bukti sehalaman sekaligus (24 Agu 2026) — anti N+1, alasan yang sama dengan
        // item dan invoice di atasnya.
        Map<UUID, List<String>> photosByQuotation = quotationIds.isEmpty() ? Map.of()
                : quotationPhotoRepository.findByQuotationIdIn(quotationIds).stream()
                        .collect(Collectors.groupingBy(photo -> photo.getQuotation().getId(),
                                Collectors.mapping(QuotationPhoto::getPhotoUrl,
                                        Collectors.toList())));

        return PageResponses.from(page.map(q -> toQuotationResponse(
                q,
                itemsByQuotation.getOrDefault(q.getId(), List.of()),
                invoiceByQuotation.get(q.getId()),
                photosByQuotation.getOrDefault(q.getId(), List.of()),
                products)));
    }

    /**
     * Dinamai {@code toQuotationResponse}, bukan {@code toResponse} polos: nama itu
     * dipakai perakit response di service tetangga ({@code InvoiceQueryServiceImpl},
     * {@code ActivityQueryServiceImpl}), dan nama yang seragam untuk lima bentuk yang
     * berbeda membuat pembaca harus mengecek tanda tangannya tiap kali. Sewaktu kelimanya
     * masih satu kelas, alasannya lebih keras lagi: {@code toResponse(ActivityPhoto)}
     * dipakai sebagai method reference, dan overload baru membuat referensi itu ambigu —
     * kompilasi gagal di tempat yang tak berkaitan dengan quotation.
     *
     * <p><b>Item DILABELI nama produk sejak 14 Agu 2026.</b> Sebelumnya tidak, beralasan
     * "layar bisa membacanya dari baris invoice" — dan alasan itu keliru tepat pada dokumen
     * yang paling membutuhkannya: quotation KONSINYASI berstatus {@code PENDING} belum
     * punya invoice sama sekali (invoice-nya terbit belakangan lewat balance stock, §8.1),
     * jadi tak ada baris invoice untuk dibaca dan layar cuma bisa memajang
     * "5 × Rp 27.500". Padahal konsinyasi berarti barangnya FISIK ada di outlet, dan "apa
     * yang kita titipkan di sana" justru satu-satunya pertanyaan yang dijawab dokumen
     * itu.</p>
     */
    private static QuotationResponse toQuotationResponse(
            Quotation quotation, List<QuotationItem> items, Invoice invoice,
            List<String> photoUrls, Map<UUID, ProductClientResponse> products) {
        return new QuotationResponse(
                quotation.getId(), quotation.getDocNo(),
                quotation.getActivity() == null ? null : quotation.getActivity().getId(),
                quotation.getOutletId(), quotation.getTripId(),
                quotation.getCustomerName(), quotation.getCustomerPhone(),
                quotation.isWalkIn(), quotation.getStatus(), quotation.isReturned(),
                quotation.getSubtotal(), quotation.getNotes(), quotation.getCreatedAt(),
                items.stream()
                        .map(item -> new QuotationResponse.Item(
                                item.getProductId(),
                                // Produk terhapus tetap tampil sebagai baris — yang hilang
                                // cuma namanya.
                                SalesLabeler.productName(products, item.getProductId()),
                                item.getQty(),
                                item.getUnitPrice(), item.getSubtotal()))
                        .toList(),
                invoice == null ? null : new QuotationResponse.InvoiceSummary(
                        invoice.getId(), invoice.getDocNo(),
                        invoice.getTotalAmount(), invoice.getStatus()),
                photoUrls,
                quotation.getCreatedTz());
    }
}
