package com.anekasnack.reporting.model;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * Posisi TERAKHIR yang benar-benar terekam pada sebuah trip (UC-O-18b §14.7).
 *
 * <p><b>Ia bukan "kunjungan terakhir".</b> Yang dipilih adalah kunjungan terakhir yang PUNYA
 * KOORDINAT, dan pembedaan itu menentukan: perangkat yang izin lokasinya ditolak tetap boleh
 * check-in (§7.1), sehingga kunjungan paling baru kerap tak bertitik. Memakainya apa adanya
 * membuat peta kosong pada sales yang justru sedang paling aktif; memakai titik terakhir yang
 * ada membuat peta tetap bercerita, ASALKAN layar mengatakan titik itu mungkin bukan yang
 * terbaru. Untuk itulah {@code checkInAt} di sini dipasangkan dengan
 * {@code summary.lastActivityAt} — keduanya boleh berbeda, dan selisihnya adalah
 * keterangannya.</p>
 *
 * <p>{@code null} pada trip yang belum punya satu pun kunjungan berkoordinat — trip
 * {@code PLANNED} yang belum berangkat, atau sales yang seluruh check-in-nya tanpa izin
 * lokasi. Sengaja bukan objek berisi nol: koordinat {@code 0,0} adalah titik yang SAH di
 * tengah Samudra Atlantik, dan peta yang menaruh sales di sana terlihat seperti data yang
 * benar.</p>
 *
 * @param outletName {@code null} pada walk-in — kunjungan yang memang tak menunjuk outlet
 *                   mana pun (UC-S-15). Layar yang memajangnya wajib menyebutnya walk-in,
 *                   bukan membiarkannya sebagai baris tanpa nama.
 * @param createdTz  zona (id IANA) tempat check-in itu dicatat. Jam yang dipajang monitor
 *                   harus jam tempat kejadiannya, bukan jam browser owner.
 */
public record LastCheckInResponse(
        UUID activityId,
        UUID outletId,
        String outletName,
        BigDecimal latitude,
        BigDecimal longitude,
        Instant checkInAt,
        String createdTz
) {
}
