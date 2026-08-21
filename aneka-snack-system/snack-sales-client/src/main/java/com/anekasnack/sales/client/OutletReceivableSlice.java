package com.anekasnack.sales.client;

import java.time.LocalDate;
import java.util.UUID;

/**
 * Rekap piutang SATU outlet — bahan {@code GET /sync/pull} (§15.1).
 *
 * <p>Bentuknya sengaja sama persis dengan proyeksi {@code ReceivableRepository.summarize}
 * yang sudah melayani {@code GET /receivables} (§13.1): aturan piutang ditulis di SATU
 * tempat, dan kontrak yang bentuknya berbeda akan menggoda seseorang menghitungnya ulang
 * di sisi pemanggil. Yang dibaca sales di ponselnya dan yang dibaca owner di layar wajib
 * angka yang sama.</p>
 *
 * <p><b>Saldo kredit DICABUT 14 Agu 2026</b> (V011 §3.9, refund ber-metode {@code CREDIT}
 * dihapus). Karena itu tidak ada {@code creditBalance} maupun {@code netReceivable} di
 * sini — {@code netReceivable} dulu selalu sama dengan {@code outstandingAmount} begitu
 * kredit tak lagi bisa lahir, dan kolom tanpa penulis yang tetap dikirim ke perangkat
 * bukan kolom kosong: ia MENGURANGKAN angka dari piutang yang dibacakan sales di depan
 * pemilik toko.</p>
 *
 * @param outstandingInvoiceCount cacah invoice beredar; berguna di layar karena "Rp 0
 *                                dari 0 tagihan" dan "gagal memuat" harus bisa dibedakan.
 * @param oldestDueDate           {@code null} bila tak ada tagihan berjatuh tempo.
 * @param status                  {@code PENDING | PARTIAL | OVERDUE}. Ditetapkan SERVER,
 *                                bukan diturunkan perangkat dari {@code oldestDueDate}:
 *                                jam perangkat lapangan bisa meleset atau sengaja diubah,
 *                                dan yang memutuskan sebuah tagihan menunggak adalah
 *                                server (ambang 30 hari, §13.1).
 */
public record OutletReceivableSlice(
        UUID outletId,
        int outstandingInvoiceCount,
        long outstandingAmount,
        LocalDate oldestDueDate,
        String status
) {
}
