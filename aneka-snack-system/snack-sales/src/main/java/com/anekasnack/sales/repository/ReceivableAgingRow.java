package com.anekasnack.sales.repository;

import java.time.LocalDate;
import java.util.UUID;

/**
 * Proyeksi satu baris {@link ReceivableRepository#searchAging} — piutang satu outlet
 * beserta sebaran umurnya (API_CONTRACT §13.1a).
 *
 * <p>Interface projection, bukan record: query-nya native — {@code FILTER (WHERE …)} dan
 * {@code BOOL_OR} tak punya padanan JPQL — dan native query tidak bisa memakai
 * constructor expression. Alasan yang sama sudah dicatat di {@link ReceivableSummary}.</p>
 *
 * <p><b>Alias kolomnya ditulis camelCase BERKUTIP di SQL</b>
 * ({@code AS "days0To30"}), berbeda dari {@link ReceivableSummary} yang memakai
 * {@code snake_case}. Sebabnya bukan selera: Spring memetakan getter ke kolom dengan
 * mencoba nama propertinya dulu, lalu jatuh ke terjemahan {@code snake_case} yang
 * menyisipkan garis bawah HANYA di depan huruf kapital — {@code days0To30} menjadi
 * {@code days0_to30}, bukan {@code days_0_to_30}. Alias berkutip membuat pencarian
 * pertama langsung kena, sehingga pemetaannya tidak bergantung pada aturan penerjemahan
 * yang kebetulan cocok untuk nama lain di sekitarnya.</p>
 *
 * <p>Nilai uangnya sudah bersih: tiap ember di-{@code COALESCE} ke nol di SQL, jadi tak
 * ada {@code null} yang harus diterjemahkan pemanggil.</p>
 */
public interface ReceivableAgingRow {

    UUID getOutletId();

    int getOutstandingInvoiceCount();

    long getOutstandingAmount();

    /** {@code null} bila seluruh invoice beredarnya tanpa jatuh tempo (cash). */
    LocalDate getOldestDueDate();

    /**
     * Umur tunggakan dalam hari, {@code null} bila BELUM jatuh tempo — bukan nol.
     *
     * <p>Nol dan "belum jatuh tempo" adalah dua keadaan berbeda yang harus bisa
     * dibedakan layar: yang pertama berarti jatuh tempo TEPAT hari ini.</p>
     */
    Integer getDaysOverdue();

    /** {@code PENDING | PARTIAL | OVERDUE} — dipetakan pemanggil ke enum-nya. */
    String getStatus();

    long getDays0To30();

    long getDays31To60();

    long getDays61To90();

    long getOver90();
}
