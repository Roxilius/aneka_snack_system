package com.anekasnack.sales.model;

import java.time.LocalDate;
import java.util.UUID;

/**
 * Satu baris {@code GET /receivables/aging} — piutang satu outlet beserta sebaran
 * umurnya (API_CONTRACT §13.1a, PRD FR-AR-04).
 *
 * <p><b>Tipe TERSENDIRI, bukan {@link ReceivableResponse} yang ditambahi ember.</b> Dua
 * perbedaannya bukan kosmetik. (1) {@code status} di sini tak pernah bernilai
 * {@code PAID}: daftar aging membuang outlet yang lunas (UC-O-20 E1), sehingga grupnya
 * hanya lahir bila ada sisa — sedangkan §13.1 justru WAJIB bisa membalas {@code PAID}
 * untuk outlet yang sehat. (2) {@code outletId} di sini tak pernah null, sebab walk-in
 * disaring keluar; menyatukan keduanya berarti satu record yang separuh field-nya hanya
 * berlaku di separuh pemakaiannya.</p>
 *
 * <p>{@code outletName} boleh {@code null} — outlet yang sudah dihapus tetap punya
 * piutang yang harus ditagih, jadi yang hilang cuma labelnya, bukan barisnya.</p>
 *
 * <p>{@code daysOverdue} {@code null} berarti BELUM jatuh tempo, bukan "tidak diketahui".
 * Ia dihitung server ({@code CURRENT_DATE − MIN(due_date)}) dan bukan di layar: jam
 * browser bisa berbeda dari jam server, sedangkan yang memutuskan sebuah baris
 * {@code OVERDUE} adalah server — dua sumber waktu membuat badge dan angka bisa saling
 * bertentangan pada baris yang sama.</p>
 */
public record ReceivableAgingResponse(
        UUID outletId,
        String outletName,
        int outstandingInvoiceCount,
        long outstandingAmount,
        LocalDate oldestDueDate,
        Integer daysOverdue,
        ReceivableAgingStatus status,
        Buckets aging
) {

    /**
     * Sisa piutang yang jatuh di tiap rentang umur.
     *
     * <p><b>Invarian: Σ keempatnya SELALU sama dengan {@code outstandingAmount}.</b>
     * Keempat rentangnya menutupi seluruh sumbu umur tanpa celah dan tanpa tumpang
     * tindih ({@code ≤30}, {@code 31–60}, {@code 61–90}, {@code >90}), dan semuanya
     * dijumlahkan dari kolom yang sama. Bila invarian itu pecah, yang salah adalah
     * SQL-nya — bukan sesuatu yang boleh "diperbaiki" dengan menormalkan angkanya di
     * layar.</p>
     *
     * <p>Disarangkan sebagai objek {@code aging}, bukan empat field datar di baris:
     * layar merendernya sebagai satu kelompok kolom, dan bentuk yang sama dipakai lagi
     * oleh {@link ReceivableAgingSummary} se-perusahaan.</p>
     */
    public record Buckets(
            long days0To30,
            long days31To60,
            long days61To90,
            long over90
    ) {
    }
}
