package com.anekasnack.reporting.service.export.builder;

import com.anekasnack.reporting.service.export.ReportExportLimits;

/**
 * Hasil query menyentuh {@link ReportExportLimits#MAX_EXPORT_ROWS} (UC-O-26 §19).
 *
 * <p>Dilempar builder dan ditangkap runner, yang menuliskannya sebagai job {@code FAILED}
 * ber-{@code REPORT_EXPORT_TOO_LARGE}. TIDAK melewati {@code GlobalExceptionHandler}: yang
 * merakit berkas adalah poller latar, dan tak ada satu pun permintaan HTTP yang sedang
 * menunggu untuk dibalas — pesannya harus mendarat di baris job yang dibaca layar owner.</p>
 *
 * <p>Alternatifnya, memotong hasilnya diam-diam, ditolak: berkas yang terpotong tanpa
 * keterangan adalah berkas yang totalnya salah, dan penerimanya tak punya cara tahu.</p>
 */
public class ReportTooLargeException extends RuntimeException {

    private final int rowCount;

    public ReportTooLargeException(int rowCount) {
        super("Hasil ekspor " + rowCount + " baris, melebihi batas "
                + ReportExportLimits.MAX_EXPORT_ROWS + " baris per berkas.");
        this.rowCount = rowCount;
    }

    public int rowCount() {
        return rowCount;
    }
}
