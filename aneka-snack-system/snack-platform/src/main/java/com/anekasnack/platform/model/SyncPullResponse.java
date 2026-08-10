package com.anekasnack.platform.model;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Response GET /sync/pull — paket data offline untuk mobile
 * (API_CONTRACT §15.1). Endpoint agregator lintas modul; datanya diambil
 * via interface -client tiap domain, sehingga bentuk item di sini
 * SENGAJA berdiri sendiri (duplikasi minimal), tidak meng-import model
 * modul lain (PDD §2.4.2).
 */
public record SyncPullResponse(
        LocalDateTime syncedAt,
        List<ProductItem> products,
        List<OutletItem> outletsAssigned,
        List<PriceItem> outletProductPrices,
        ActiveTripItem activeTrip,
        List<InvoiceItem> outstandingInvoices,
        List<ReceivableItem> receivables,
        List<CreditBalanceItem> customerCreditBalances
) {

    public record ProductItem(
            UUID id, String sku, String name, UUID categoryId,
            long basePrice, String unit, boolean isActive) {
    }

    /**
     * {@code provinceName} ikut didenormalisasi ke cache mobile: sales membaca alamat
     * outlet saat offline, dan menyinkronkan tabel provinsi terpisah demi satu label
     * bukan biaya yang dibayar apa pun.
     */
    public record OutletItem(
            UUID id, String code, String name, String address, String city,
            UUID provinceId, String provinceName,
            BigDecimal latitude, BigDecimal longitude, String status) {
    }

    public record PriceItem(UUID outletId, UUID productId, long price) {
    }

    public record ActiveTripItem(UUID id, UUID routeId, List<UUID> outletsInRoute) {
    }

    public record InvoiceItem(
            UUID id, String docNo, UUID outletId, long totalAmount,
            long paidAmount, String status, LocalDate dueDate) {
    }

    public record ReceivableItem(
            UUID outletId, long outstandingAmount, long creditBalance,
            long netReceivable, String status) {
    }

    public record CreditBalanceItem(UUID outletId, long balance) {
    }
}
