package com.anekasnack.platform.client;

/**
 * Generator nomor dokumen {@code [PREFIX]-MMyy-NNNNNN} (DB_SCHEMA §8) —
 * kontrak yang di-import modul domain (PDD §5.3); implementasinya di
 * snack-platform dan tidak boleh diakses langsung.
 */
public interface DocumentNumberClient {

    /**
     * Nomor berikutnya untuk {@code prefix}, mis. {@code next("SI")} →
     * {@code "SI-0726-000001"}. Sequence di-reset per tahun (grain tabel
     * {@code (prefix, year)}), bukan per bulan — bulan hanya bagian format.
     *
     * <p>Wajib dipanggil dari dalam transaksi pemanggil agar rollback dokumen
     * ikut me-rollback sequence (DB_SCHEMA §8.5).</p>
     *
     * @param prefix SI, IN, OR, RF, EX, OP, TR, CG, PB, atau FC (§8.2)
     * @throws BusinessException {@code DOC_NO_GENERATION_FAILED} bila gagal
     */
    String next(String prefix);
}
