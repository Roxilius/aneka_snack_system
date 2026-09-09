package com.anekasnack.sales.service.impl;

import com.anekasnack.common.paging.PageResponses;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.master.client.ProductClientResponse;
import com.anekasnack.sales.entity.Swap;
import com.anekasnack.sales.entity.SwapItem;
import com.anekasnack.sales.entity.SwapPhoto;
import com.anekasnack.sales.model.SwapResponse;
import com.anekasnack.sales.repository.SwapItemRepository;
import com.anekasnack.sales.repository.SwapPhotoRepository;
import com.anekasnack.sales.repository.SwapRepository;
import com.anekasnack.sales.service.SwapQueryService;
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

/** Sisi baca tukar barang (API_CONTRACT §11.5). */
@Service
@RequiredArgsConstructor
public class SwapQueryServiceImpl implements SwapQueryService {

    private final SwapRepository swapRepository;
    private final SwapItemRepository swapItemRepository;
    private final SwapPhotoRepository swapPhotoRepository;
    private final SalesLabeler labeler;

    @Override
    @Transactional(readOnly = true)
    public PageResponse<SwapResponse> listSwaps(UUID activityId, UUID tripId, UUID outletId,
                                                UUID quotationId, Pageable pageable) {
        SalesScope.requireAny(param("activityId", activityId), param("tripId", tripId),
                param("outletId", outletId), param("quotationId", quotationId));
        Page<Swap> page = swapRepository.search(activityId, tripId, outletId, quotationId,
                pageable);
        List<UUID> swapIds = page.getContent().stream().map(Swap::getId).toList();

        // `in ()` kosong bukan SQL yang sah — halaman tanpa swap berhenti di sini.
        Map<UUID, List<SwapItem>> itemsBySwap = swapIds.isEmpty() ? Map.of()
                : swapItemRepository.findBySwapIdIn(swapIds).stream()
                        .collect(Collectors.groupingBy(item -> item.getSwap().getId()));

        Map<UUID, List<String>> photosBySwap = swapIds.isEmpty() ? Map.of()
                : swapPhotoRepository.findBySwapIdIn(swapIds).stream()
                        .collect(Collectors.groupingBy(photo -> photo.getSwap().getId(),
                                Collectors.mapping(SwapPhoto::getPhotoUrl, Collectors.toList())));

        // Nama produk & outlet untuk SELURUH baris sehalaman diambil sekali — anti N+1 lintas
        // modul, pola yang sama dengan QuotationQueryServiceImpl.
        Set<UUID> productIds = itemsBySwap.values().stream()
                .flatMap(List::stream)
                .map(SwapItem::getProductId)
                .collect(Collectors.toSet());
        Map<UUID, ProductClientResponse> products = labeler.products(productIds);
        Map<UUID, String> outletNames = labeler.outletNames(
                page.getContent().stream().map(Swap::getOutletId).collect(Collectors.toSet()));

        return PageResponses.from(page.map(swap -> toSwapResponse(
                swap,
                itemsBySwap.getOrDefault(swap.getId(), List.of()),
                photosBySwap.getOrDefault(swap.getId(), List.of()),
                products,
                outletNames)));
    }

    /**
     * Dinamai {@code toSwapResponse}, bukan {@code toResponse} polos — alasan yang sama dengan
     * {@code QuotationQueryServiceImpl.toQuotationResponse}: nama seragam untuk beberapa bentuk
     * yang berbeda membuat pembaca harus mengecek tanda tangannya tiap kali.
     *
     * <p>Nomor slipnya dibaca lewat relasi {@code swap.quotation}, bukan lewat panggilan
     * terpisah: ia entity di schema yang SAMA, jadi tak ada batas modul yang dilanggar dan tak
     * ada N+1 lintas modul yang perlu dibatch.</p>
     */
    private static SwapResponse toSwapResponse(Swap swap, List<SwapItem> items,
                                               List<String> photoUrls,
                                               Map<UUID, ProductClientResponse> products,
                                               Map<UUID, String> outletNames) {
        return new SwapResponse(
                swap.getId(),
                swap.getQuotation().getId(),
                swap.getQuotation().getDocNo(),
                swap.getOutletId(),
                outletNames.get(swap.getOutletId()),
                swap.getTripId(),
                swap.getActivity() == null ? null : swap.getActivity().getId(),
                swap.getNotes(),
                swap.getCreatedAt(),
                swap.getCreatedTz(),
                items.stream()
                        .map(item -> new SwapResponse.Item(
                                item.getProductId(),
                                // Produk terhapus tetap tampil sebagai baris — yang hilang
                                // cuma namanya.
                                SalesLabeler.productName(products, item.getProductId()),
                                item.getQty(),
                                item.getReturnedCondition()))
                        .toList(),
                photoUrls);
    }
}
