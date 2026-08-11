package com.anekasnack.sales.service.impl;

import com.anekasnack.sales.client.RecentInvoiceSlice;
import com.anekasnack.sales.client.SalesDaySlice;
import com.anekasnack.sales.client.SalesPeriodTotal;
import com.anekasnack.sales.client.TopProductSlice;
import com.anekasnack.sales.entity.Invoice;
import com.anekasnack.sales.repository.InvoiceItemRepository;
import com.anekasnack.sales.repository.InvoiceRepository;
import com.anekasnack.sales.repository.ProductSalesRow;
import com.anekasnack.sales.repository.ReceiptRepository;
import com.anekasnack.sales.repository.ReceivableRepository;
import com.anekasnack.sales.repository.SalesDayRow;
import com.anekasnack.sales.repository.SalesTotal;
import com.anekasnack.sales.service.SalesDashboardQueryService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;

/** Sisi baca agregat penjualan untuk modul tetangga (kontrak {@code SalesDashboardClient}). */
@Service
@RequiredArgsConstructor
public class SalesDashboardQueryServiceImpl implements SalesDashboardQueryService {

    private final InvoiceRepository invoiceRepository;
    private final InvoiceItemRepository invoiceItemRepository;
    private final ReceivableRepository receivableRepository;
    private final ReceiptRepository receiptRepository;

    @Override
    @Transactional(readOnly = true)
    public SalesPeriodTotal totalSalesBetween(Instant from, Instant to) {
        SalesTotal total = invoiceRepository.sumBetween(utc(from), utc(to));
        // Query agregat tanpa GROUP BY selalu membalas satu baris, tapi biarkan null
        // tetap tertangani: pemanggilnya adalah dashboard, dan NPE di sana mematikan
        // seluruh layar demi satu KPI.
        return total == null
                ? SalesPeriodTotal.zero()
                : new SalesPeriodTotal(total.totalAmount(), total.invoiceCount());
    }

    @Override
    @Transactional(readOnly = true)
    public List<SalesDaySlice> salesTrendByDay(Instant from, Instant to, String zoneId) {
        List<SalesDayRow> rows = invoiceRepository.sumByDayBetween(utc(from), utc(to), zoneId);
        return rows.stream()
                .map(r -> new SalesDaySlice(r.getBucketDate(), r.getAmount()))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public long totalOutstandingReceivables() {
        return receivableRepository.sumNetReceivable();
    }

    @Override
    @Transactional(readOnly = true)
    public long totalCashReceived() {
        return receiptRepository.sumCashAmount();
    }

    @Override
    @Transactional(readOnly = true)
    public List<TopProductSlice> topProductsBetween(Instant from, Instant to, int limit) {
        if (limit <= 0) {
            return List.of();
        }
        List<ProductSalesRow> rows =
                invoiceItemRepository.topProductsBetween(utc(from), utc(to), page(limit));
        return rows.stream()
                .map(r -> new TopProductSlice(r.productId(), r.totalQty(), r.totalRevenue()))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<RecentInvoiceSlice> recentInvoices(int limit) {
        if (limit <= 0) {
            return List.of();
        }
        List<Invoice> invoices = invoiceRepository.findRecent(page(limit));
        return invoices.stream()
                .map(i -> new RecentInvoiceSlice(i.getId(), i.getDocNo(), i.getOutletId(),
                        i.getTotalAmount(), i.getIssuedAt(), i.getCreatedTz()))
                .toList();
    }

    /**
     * Kolom waktu di {@code sales} bertipe {@code timestamp without time zone} berisi UTC
     * (DB_SCHEMA §1), jadi batasnya diubah ke jam dinding UTC.
     *
     * <p>Ini hanya benar selama JVM berjalan di UTC: Hibernate mem-bind parameter
     * {@code LocalDateTime} lewat zona JVM, jadi di server WIB jam dinding ini akan
     * mundur 7 jam sebelum sampai ke database. {@code UtcTimeZoneVerifier} menolak boot
     * bila zonanya bukan UTC — tanpa penjaga itu, kesalahannya tidak pernah muncul
     * sebagai error, hanya sebagai angka yang salah.</p>
     */
    private static LocalDateTime utc(Instant instant) {
        return LocalDateTime.ofInstant(instant, ZoneOffset.UTC);
    }

    /** Batas jumlah baris diterapkan DB lewat LIMIT, bukan dengan memotong list di sini. */
    private static Pageable page(int limit) {
        return PageRequest.of(0, limit);
    }
}
