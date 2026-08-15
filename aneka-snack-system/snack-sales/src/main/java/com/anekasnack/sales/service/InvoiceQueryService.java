package com.anekasnack.sales.service;

import com.anekasnack.common.web.PageResponse;
import com.anekasnack.sales.entity.InvoiceStatus;
import com.anekasnack.sales.model.InvoiceResponse;
import com.anekasnack.sales.model.SalesSummaryResponse;
import org.springframework.data.domain.Pageable;

import java.util.List;
import java.util.UUID;

/**
 * SISI BACA invoice (API_CONTRACT §8).
 *
 * <p>Berakhiran {@code QueryService}, bukan {@code Service} polos — presedennya
 * {@link SalesDashboardQueryService} di modul yang sama. Sisi TULIS invoice belum ada
 * (TECH_DEBT T-2: invoice lahir dari alur balance stock lapangan, bukan dari layar
 * back-office) dan kelak akan memakai nama {@code InvoiceService}; memakai nama itu
 * sekarang berarti merebutnya untuk sesuatu yang tidak menulis apa pun.</p>
 */
public interface InvoiceQueryService {

    /**
     * Riwayat transaksi, terbaru dulu. {@code outletId} ATAU {@code tripId} ATAU
     * {@code activityId} wajib — salah satu; tanpa ketiganya {@code VALIDATION_FAILED}.
     *
     * <p>Invoice walk-in tidak punya outlet ({@code outlet_id IS NULL}), jadi mewajibkan
     * {@code outletId} membuat penjualan walk-in tercatat tapi tak pernah terbaca —
     * {@code NULL = ?} tidak pernah benar di SQL. {@code tripId} adalah jalan masuknya,
     * sebab {@code invoices.trip_id} NOT NULL termasuk untuk walk-in.</p>
     *
     * <p><b>{@code activityId} ditambahkan 14 Agu 2026</b> untuk layar detail kunjungan:
     * di sana yang dibutuhkan invoice LENGKAP beserta barisnya, sedangkan
     * {@code QuotationResponse.invoice} hanya membawa ringkasan tanpa item. Ia menyaring
     * MENEMBUS quotation ({@code invoice → quotation → activity}), bukan lewat kolom
     * sendiri — {@code invoices} memang tak punya {@code activity_id}, dan menambahkannya
     * menduplikasi rantai yang sudah ada, yakni dua sumber kebenaran yang bisa
     * menyimpang.</p>
     *
     * <p><b>{@code status} OPSIONAL, boleh berisi lebih dari satu nilai</b> (14 Agu 2026)
     * — {@code ?status=UNPAID&amp;status=PARTIAL} adalah cara halaman
     * {@code /owner/receivables/{outletId}} meminta invoice yang masih beredar. Endpoint
     * {@code GET /receivables/{outletId}/invoices} tersendiri sengaja TIDAK dibuat
     * (§13.2): ia jalur baca invoice KEDUA, dan aturan "mana yang dianggap beredar" akan
     * hidup di dua tempat sekaligus.</p>
     *
     * <p><b>Kosong atau {@code null} berarti SELURUH status</b>, dan implementasi
     * menerjemahkannya menjadi daftar penuh alih-alih melepas predikatnya — lihat
     * alasannya di implementasi dan di {@code InvoiceRepository.search}. Filter ini
     * BUKAN pengganti lingkup: {@code outletId}/{@code tripId}/{@code activityId} tetap
     * wajib salah satu.</p>
     */
    PageResponse<InvoiceResponse> listInvoices(UUID outletId, UUID tripId, UUID activityId,
                                               List<InvoiceStatus> status, Pageable pageable);

    /** Total &amp; jumlah invoice satu outlet dalam {@code days} hari terakhir. */
    SalesSummaryResponse salesSummary(UUID outletId, int days);
}
