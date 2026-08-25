package com.anekasnack.platform.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

/**
 * Konfigurasi penyimpanan berkas ({@code app.storage.*}, API_CONTRACT §17).
 *
 * @param endpoint     alamat penyimpanan yang dipakai MENANDATANGANI URL unggah.
 *                     <b>Harus alamat yang dijangkau PERANGKAT</b>, bukan nama service
 *                     compose: yang membuka URL itu ponsel sales, bukan backend. Salah isi
 *                     di sini gagalnya di lapangan dan tidak meninggalkan jejak apa pun di
 *                     log aplikasi.
 * @param accessKey    kredensial penanda tangan
 * @param secretKey    kredensial penanda tangan
 * @param bucket       satu bucket untuk semua jenis; yang memisahkan adalah awalan key
 *                     ({@code FileKind.prefix()})
 * @param publicUrl    basis URL BACA. Dipisah dari {@code endpoint} supaya kelak bisa
 *                     menunjuk CDN atau reverse proxy tanpa memindahkan tempat unggahnya.
 * @param presignTtl   umur URL unggah. Pendek dengan sengaja — ia hanya perlu bertahan
 *                     selama satu unggahan, dan percobaan ulang meminta izin baru.
 * @param maxSizeBytes batas ukuran berkas. Ditegakkan KLIEN sebelum meminta izin; server
 *                     mengumumkannya di respons presign supaya batasnya punya satu sumber.
 */
@ConfigurationProperties(prefix = "app.storage")
public record StorageProperties(
        String endpoint,
        String accessKey,
        String secretKey,
        String bucket,
        String publicUrl,
        Duration presignTtl,
        long maxSizeBytes
) {
}
