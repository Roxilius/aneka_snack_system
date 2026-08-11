package com.anekasnack.sales.service.impl;

import com.anekasnack.auth.client.UserClient;
import com.anekasnack.auth.client.UserClientResponse;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.master.client.OutletClient;
import com.anekasnack.master.client.OutletClientResponse;
import com.anekasnack.master.client.ProductClient;
import com.anekasnack.master.client.ProductClientResponse;
import com.anekasnack.sales.entity.Activity;
import com.anekasnack.sales.entity.ActivityKind;
import com.anekasnack.sales.entity.ActivityPhoto;
import com.anekasnack.sales.entity.ActivityStatus;
import com.anekasnack.sales.entity.Invoice;
import com.anekasnack.sales.entity.InvoiceItem;
import com.anekasnack.sales.model.ActivityPhotoResponse;
import com.anekasnack.sales.model.ActivityResponse;
import com.anekasnack.sales.model.InvoiceResponse;
import com.anekasnack.sales.model.ReceivableResponse;
import com.anekasnack.sales.model.SalesSummaryResponse;
import com.anekasnack.sales.repository.ActivityPhotoRepository;
import com.anekasnack.sales.repository.ActivityRepository;
import com.anekasnack.sales.repository.InvoiceItemRepository;
import com.anekasnack.sales.repository.InvoiceRepository;
import com.anekasnack.sales.repository.ReceivableRepository;
import com.anekasnack.sales.repository.ReceivableSummary;
import com.anekasnack.sales.repository.SalesTotal;
import com.anekasnack.sales.service.OutletSalesService;
import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.common.paging.PageResponses;
import com.anekasnack.common.web.PageResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Sisi baca modul penjualan untuk back-office (API_CONTRACT §7, §8, §13).
 *
 * <p>Semua pelabelan lintas modul (nama outlet, nama produk, nama sales) lewat
 * {@code -Client}, BUKAN join: FK lintas modul disimpan sebagai UUID polos
 * (PDD §2.4.2) supaya schema `sales` tidak terkunci ke `master`/`auth`. Setiap
 * pelabelan memakai varian BATCH — melabeli per baris menghasilkan N+1 permintaan
 * lintas modul yang baru terasa setelah data lapangan menumpuk.</p>
 */
@Service
@RequiredArgsConstructor
public class OutletSalesServiceImpl implements OutletSalesService {

    private final InvoiceRepository invoiceRepository;
    private final InvoiceItemRepository invoiceItemRepository;
    private final ActivityRepository activityRepository;
    private final ActivityPhotoRepository photoRepository;
    private final ReceivableRepository receivableRepository;
    private final OutletClient outletClient;
    private final ProductClient productClient;
    private final UserClient userClient;

    @Override
    @Transactional(readOnly = true)
    public PageResponse<InvoiceResponse> listInvoices(UUID outletId, UUID tripId,
                                                      Pageable pageable) {
        requireScope(outletId, tripId);
        Page<Invoice> page = invoiceRepository.search(outletId, tripId, pageable);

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
        Map<UUID, ProductClientResponse> products = productIds.isEmpty()
                ? Map.of() : productClient.getProducts(productIds);

        // Per baris, sebab satu halaman kini bisa melintasi outlet (dan memuat walk-in
        // yang tak punya outlet) — persis alasan yang sama seperti di listActivities.
        Map<UUID, String> outletNames = outletNames(
                page.getContent().stream().map(Invoice::getOutletId)
                        .filter(Objects::nonNull).collect(Collectors.toSet()));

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

    @Override
    @Transactional(readOnly = true)
    public ReceivableResponse receivable(UUID outletId) {
        /*
         * Query-nya SELALU mengembalikan satu baris (agregat tanpa GROUP BY), termasuk
         * untuk outlet yang belum pernah bertransaksi — nolnya datang dari SQL, bukan
         * dirakit di sini. Tidak ada cabang "tidak ditemukan": 404 di layar detail outlet
         * terbaca sebagai kegagalan, padahal outlet tanpa transaksi adalah keadaan sah.
         */
        ReceivableSummary summary = receivableRepository.summarize(outletId);
        return new ReceivableResponse(outletId, outletName(outletId),
                summary.getOutstandingInvoiceCount(), summary.getOutstandingAmount(),
                summary.getCreditBalance(), summary.getNetReceivable(),
                summary.getOldestDueDate(), summary.getStatus());
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<ActivityResponse> listActivities(UUID outletId, UUID tripId,
                                                         ActivityKind kind, ActivityStatus status,
                                                         Pageable pageable) {
        requireScope(outletId, tripId);
        Page<Activity> page = activityRepository.search(outletId, tripId, kind, status, pageable);

        List<UUID> activityIds = page.getContent().stream().map(Activity::getId).toList();
        // `in ()` kosong bukan SQL yang sah — halaman tanpa kunjungan berhenti di sini.
        Map<UUID, List<ActivityPhoto>> photos = activityIds.isEmpty() ? Map.of()
                : photoRepository.findByActivityIdIn(activityIds).stream()
                        .collect(Collectors.groupingBy(photo -> photo.getActivity().getId()));

        Map<UUID, String> salesNames = userNames(
                page.getContent().stream().map(Activity::getSalesUserId).collect(Collectors.toSet()));

        // Dilabeli PER BARIS, bukan sekali untuk seluruh halaman: sejak outletId
        // opsional, satu halaman bisa memuat beberapa outlet sekaligus (dan walk-in
        // yang tak punya outlet). Memakai satu nama untuk semua baris akan menempelkan
        // nama outlet yang keliru pada kunjungan milik outlet lain — salah yang tidak
        // terlihat sebagai error, cuma sebagai data yang membingungkan owner.
        Map<UUID, String> outletNames = outletNames(
                page.getContent().stream().map(Activity::getOutletId)
                        .filter(Objects::nonNull).collect(Collectors.toSet()));

        return PageResponses.from(page.map(activity -> toResponse(activity,
                activity.getOutletId() == null ? null : outletNames.get(activity.getOutletId()),
                salesNames.get(activity.getSalesUserId()),
                photos.getOrDefault(activity.getId(), List.of()))));
    }

    /**
     * Salah satu lingkup WAJIB (API_CONTRACT §7.5, §8.3).
     *
     * <p>Bukan sekadar formalitas: tanpa aturan ini daftar polos mengembalikan SELURUH
     * baris se-perusahaan — daftar tak berbatas yang belum ada layarnya (TECH_DEBT
     * T-4), dan biayanya baru terasa setelah data lapangan menumpuk. Yang dilonggarkan
     * hanyalah keharusan lingkupnya berupa OUTLET; walk-in tak punya outlet, jadi
     * {@code tripId} harus boleh menggantikannya.</p>
     */
    private static void requireScope(UUID outletId, UUID tripId) {
        if (outletId == null && tripId == null) {
            // Pesannya menyebut KEDUA nama parameter: `BusinessException` snack-common
            // hanya membawa code + message (tanpa peta field), jadi kalimat inilah
            // satu-satunya petunjuk yang sampai ke pemanggil.
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Sebutkan outletId atau tripId");
        }
    }

    // ── Pelabelan lintas modul ───────────────────────────────────────────────

    /**
     * Nama outlet, atau {@code null} bila outletnya sudah dihapus.
     *
     * <p>Sengaja TIDAK melempar 404: invoice dan kunjungan milik outlet yang sudah
     * ditutup tetap ada dan justru perlu terlihat. Yang hilang
     * hanya labelnya.</p>
     */
    private String outletName(UUID outletId) {
        return outletClient.getOutlet(outletId)
                .map(OutletClientResponse::name)
                .orElse(null);
    }

    /**
     * Nama beberapa outlet sekaligus. Outlet yang sudah dihapus TIDAK muncul di peta —
     * pemanggilnya menerjemahkan ketidakhadiran itu jadi label {@code null}, sama
     * seperti {@link #outletName(UUID)} untuk satu outlet.
     */
    private Map<UUID, String> outletNames(Collection<UUID> outletIds) {
        if (outletIds.isEmpty()) return Map.of();
        return outletClient.getOutlets(outletIds).entrySet().stream()
                .collect(Collectors.toMap(Map.Entry::getKey, e -> e.getValue().name()));
    }

    private Map<UUID, String> userNames(Collection<UUID> userIds) {
        if (userIds.isEmpty()) return Map.of();
        return userClient.getUsers(userIds).stream()
                .collect(Collectors.toMap(UserClientResponse::id, UserClientResponse::fullName,
                        (a, b) -> a));
    }

    // ── Perakitan response ───────────────────────────────────────────────────

    private InvoiceResponse toResponse(Invoice invoice, String outletName,
                                       List<InvoiceItem> invoiceItems,
                                       Map<UUID, ProductClientResponse> products) {
        List<InvoiceResponse.Item> items = invoiceItems.stream()
                .map(item -> new InvoiceResponse.Item(
                        item.getProductId(),
                        // Produk terhapus tetap tampil sebagai baris — yang hilang cuma namanya.
                        products.containsKey(item.getProductId())
                                ? products.get(item.getProductId()).name() : null,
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

    private ActivityResponse toResponse(Activity activity, String outletName,
                                        String salesUserName, List<ActivityPhoto> photos) {
        return new ActivityResponse(activity.getId(), activity.getTripId(),
                activity.getKind(), activity.getServiceType(),
                activity.getOutletId(), outletName, activity.getSalesUserId(), salesUserName,
                activity.getStatus(), activity.getCheckInAt(),
                activity.getCheckInLat(), activity.getCheckInLng(),
                activity.getCompletedAt(), activity.getCanceledAt(),
                activity.getCancelReason(), activity.getNotes(),
                photos.stream().map(OutletSalesServiceImpl::toResponse).toList(),
                activity.getCreatedTz());
    }

    private static ActivityPhotoResponse toResponse(ActivityPhoto photo) {
        return new ActivityPhotoResponse(photo.getId(), photo.getPhotoUrl(),
                photo.getCaption(), photo.getCapturedAt());
    }

}
