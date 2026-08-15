package com.anekasnack.sales.service.impl;

import com.anekasnack.common.paging.PageResponses;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.master.client.ProductClientResponse;
import com.anekasnack.sales.entity.Invoice;
import com.anekasnack.sales.entity.InvoiceItem;
import com.anekasnack.sales.entity.InvoiceStatus;
import com.anekasnack.sales.model.InvoiceResponse;
import com.anekasnack.sales.model.SalesSummaryResponse;
import com.anekasnack.sales.repository.InvoiceItemRepository;
import com.anekasnack.sales.repository.InvoiceRepository;
import com.anekasnack.sales.repository.SalesTotal;
import com.anekasnack.sales.service.InvoiceQueryService;
import com.anekasnack.sales.service.support.SalesLabeler;
import com.anekasnack.sales.service.support.SalesScope;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import static com.anekasnack.sales.service.support.SalesScope.param;

/**
 * Sisi baca invoice (API_CONTRACT §8).
 *
 * <p>Seluruh pelabelan lintas modul lewat {@link SalesLabeler} — nama outlet dan nama
 * produk datang dari {@code -Client}, bukan join: FK lintas modul disimpan sebagai UUID
 * polos (PDD §2.4.2) supaya schema {@code sales} tidak terkunci ke {@code master}.</p>
 */
@Service
@RequiredArgsConstructor
public class InvoiceQueryServiceImpl implements InvoiceQueryService {

    private final InvoiceRepository invoiceRepository;
    private final InvoiceItemRepository invoiceItemRepository;
    private final SalesLabeler labeler;

    @Override
    @Transactional(readOnly = true)
    public PageResponse<InvoiceResponse> listInvoices(UUID outletId, UUID tripId, UUID activityId,
                                                      List<InvoiceStatus> status,
                                                      Pageable pageable) {
        SalesScope.requireAny(param("outletId", outletId), param("tripId", tripId),
                param("activityId", activityId));
        /*
         * Filter status KOSONG diisi seluruh konstanta, bukan dilepas jadi predikat
         * opsional. Dengan begitu SQL-nya selalu berbentuk `i.status in :statuses`, dan
         * dua jebakan terhindari sekaligus: `in ()` kosong bukan SQL yang sah, sedangkan
         * penjaga `:statuses is null` — yang bekerja baik untuk ketiga UUID di atas —
         * tidak bisa diandalkan pada parameter KOLEKSI, sebab Hibernate mengembangkan
         * koleksinya menjadi daftar literal sebelum predikat itu dievaluasi.
         *
         * Daftar penuh juga TIDAK mengubah arti daftarnya: tanpa saringan, jawaban yang
         * benar memang seluruh status — termasuk VOID, yang di sini sengaja ikut karena
         * ini riwayat transaksi, bukan angka penjualan (yang itu dikecualikan di
         * `sumSince`/`sumBetween`).
         */
        Collection<InvoiceStatus> statuses = status == null || status.isEmpty()
                ? EnumSet.allOf(InvoiceStatus.class) : status;
        Page<Invoice> page = invoiceRepository.search(outletId, tripId, activityId, statuses,
                pageable);

        List<UUID> invoiceIds = page.getContent().stream().map(Invoice::getId).toList();
        // `in ()` kosong bukan SQL yang sah — halaman tanpa invoice berhenti di sini.
        Map<UUID, List<InvoiceItem>> itemsByInvoice = invoiceIds.isEmpty() ? Map.of()
                : invoiceItemRepository.findByInvoiceIdIn(invoiceIds).stream()
                        .collect(Collectors.groupingBy(item -> item.getInvoice().getId()));

        // Nama produk untuk SELURUH item sehalaman diambil sekali (anti N+1 lintas modul).
        Set<UUID> productIds = itemsByInvoice.values().stream()
                .flatMap(List::stream)
                .map(InvoiceItem::getProductId)
                .collect(Collectors.toSet());
        Map<UUID, ProductClientResponse> products = labeler.products(productIds);

        // Per baris, sebab satu halaman kini bisa melintasi outlet (dan memuat walk-in
        // yang tak punya outlet) — persis alasan yang sama seperti di listActivities.
        Map<UUID, String> outletNames = labeler.outletNames(
                page.getContent().stream().map(Invoice::getOutletId)
                        .filter(Objects::nonNull).collect(Collectors.toSet()));

        // `outletId` null (walk-in) TIDAK dicari ke peta: `Map.of()` yang dikembalikan
        // pelabel saat halamannya seluruhnya walk-in melempar NPE pada kunci null.
        return PageResponses.from(page.map(invoice -> toResponse(invoice,
                invoice.getOutletId() == null ? null : outletNames.get(invoice.getOutletId()),
                itemsByInvoice.getOrDefault(invoice.getId(), List.of()), products)));
    }

    @Override
    @Transactional(readOnly = true)
    public SalesSummaryResponse salesSummary(UUID outletId, int days) {
        SalesTotal total = invoiceRepository.sumSince(
                outletId, LocalDateTime.now().minusDays(days));
        return new SalesSummaryResponse(total.totalAmount(), total.invoiceCount(), days);
    }

    private static InvoiceResponse toResponse(Invoice invoice, String outletName,
                                              List<InvoiceItem> invoiceItems,
                                              Map<UUID, ProductClientResponse> products) {
        List<InvoiceResponse.Item> items = invoiceItems.stream()
                .map(item -> new InvoiceResponse.Item(
                        item.getProductId(),
                        // Produk terhapus tetap tampil sebagai baris — yang hilang cuma namanya.
                        SalesLabeler.productName(products, item.getProductId()),
                        item.getQty(), item.getUnitPrice(), item.getSubtotal()))
                .toList();

        return new InvoiceResponse(invoice.getId(), invoice.getDocNo(), invoice.getTripId(),
                invoice.getOutletId(),
                outletName, invoice.getTotalAmount(), invoice.getPaidAmount(),
                // Sisa tagihan dihitung backend: layar tidak boleh mengurangkan sendiri
                // dua angka uang (conventions.md §1).
                invoice.getTotalAmount() - invoice.getPaidAmount(),
                invoice.getStatus(), invoice.getIssuedAt(), invoice.getDueDate(), items,
                invoice.getCreatedTz());
    }
}
