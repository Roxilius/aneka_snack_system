package com.anekasnack.reporting.service.export;

/**
 * Kepala berkas laporan — identitas UMKM + cakupan laporannya (FR-EXPORT-04, UC-O-26 §19).
 *
 * @param logo   byte gambar logo, atau {@code null}. PDF menyematkannya; .xlsx tidak sama
 *               sekali. <b>Null adalah keadaan yang SAH dan sering</b>: {@code umkm_logo_url}
 *               ter-seed kosong, dan pengunduhannya dari MinIO sengaja TIDAK boleh
 *               menggagalkan job — MinIO yang sedang tidak sehat tidak boleh mengubah laporan
 *               yang datanya sempurna menjadi job gagal.
 * @param periodLabel      kalimat periode siap pajang, mis. {@code "1 Agu 2026 – 31 Agu 2026"}
 *                         atau {@code "Posisi per 5 Sep 2026"} untuk laporan saldo. Dirakit
 *                         builder, sebab hanya ia yang tahu laporannya berlingkup periode atau
 *                         posisi — dan kalimat periode di atas laporan saldo membuat
 *                         pembacanya mengira angkanya berlaku untuk rentang itu.
 * @param generatedAtLabel kapan berkasnya dirakit, dalam zona yang sudah ditentukan pemanggil.
 *                         Ikut di kepala karena laporan saldo hanya bisa dibaca benar bila
 *                         pembacanya tahu kapan potretnya diambil.
 */
public record ReportHeader(
        String umkmName,
        String umkmAddress,
        String umkmPhone,
        byte[] logo,
        String reportTitle,
        String periodLabel,
        String generatedAtLabel) {
}
