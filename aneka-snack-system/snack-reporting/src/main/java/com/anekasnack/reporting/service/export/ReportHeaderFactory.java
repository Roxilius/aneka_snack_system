package com.anekasnack.reporting.service.export;

import com.anekasnack.reporting.entity.ReportFormat;
import com.anekasnack.reporting.entity.ReportType;
import com.anekasnack.reporting.model.SystemSettingResponse;
import com.anekasnack.reporting.service.SystemSettingService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.io.InputStream;
import java.net.URI;
import java.net.URL;
import java.net.URLConnection;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Merakit kepala berkas laporan dari {@code system_settings} (FR-EXPORT-04, UC-O-26 §19).
 *
 * <p>Sumbernya {@code SystemSettingService.list} yang SUDAH ber-cache TTL 60 detik
 * ({@code SystemSettingCache}) — tak ada pembacaan tabel tambahan per job, dan owner yang
 * baru saja mengganti nama UMKM melihatnya di berkas berikutnya tanpa restart.</p>
 *
 * <p><b>Nilai setelan yang KOSONG diteruskan kosong, tidak diganti placeholder.</b> UMKM yang
 * belum mengisi alamatnya lebih baik menerbitkan berkas tanpa baris alamat daripada berkas
 * ber-baris {@code "-"} yang terbaca seperti data yang hilang; kedua writer sudah melewati
 * baris yang kosong.</p>
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class ReportHeaderFactory {

    private static final String KEY_NAME = "umkm_name";
    private static final String KEY_ADDRESS = "umkm_address";
    private static final String KEY_PHONE = "umkm_phone";
    private static final String KEY_LOGO = "umkm_logo_url";

    /** Batas ukuran logo yang mau diunduh — sama dengan batas unggah berkas bukti (5 MB). */
    private static final int MAX_LOGO_BYTES = 5 * 1024 * 1024;

    private static final int LOGO_TIMEOUT_MS = 3_000;

    private final SystemSettingService systemSettingService;

    public ReportHeader create(ReportType type, ReportFormat format, String periodLabel,
                               LocalDateTime generatedAt) {
        Map<String, String> settings = read();
        return new ReportHeader(
                settings.getOrDefault(KEY_NAME, ""),
                settings.getOrDefault(KEY_ADDRESS, ""),
                settings.getOrDefault(KEY_PHONE, ""),
                // Logo HANYA untuk PDF: berkas kerja yang dibuka untuk dijumlahkan tidak
                // butuh gambar, dan mengunduhnya untuk .xlsx berarti membayar permintaan
                // jaringan demi sesuatu yang tak pernah dirender.
                format == ReportFormat.PDF ? fetchLogo(settings.get(KEY_LOGO)) : null,
                ReportLabels.titleOf(type),
                periodLabel,
                ReportLabels.dateTime(generatedAt));
    }

    private Map<String, String> read() {
        Map<String, String> values = new HashMap<>();
        try {
            List<SystemSettingResponse> rows = systemSettingService.list("UMKM_INFO");
            for (SystemSettingResponse row : rows) {
                values.put(row.key(), row.value());
            }
        } catch (RuntimeException e) {
            // Berkas yang datanya sempurna tidak boleh gagal karena kepala suratnya. Yang
            // hilang cuma identitas UMKM di baris atas; angkanya tetap benar seluruhnya.
            log.warn("Pengaturan UMKM gagal dibaca untuk kepala laporan, dilewati: {}",
                    e.getMessage());
        }
        return values;
    }

    /**
     * Unduh logo untuk disematkan di PDF.
     *
     * <p><b>Kegagalan apa pun mengembalikan {@code null}, tidak melempar.</b> MinIO yang
     * sedang tidak sehat tidak boleh mengubah laporan yang datanya sempurna menjadi job
     * gagal — yang hilang cuma gambar di pojok kiri atas, sedangkan yang gagal adalah berkas
     * yang harus diulang seluruhnya oleh orang yang tidak tahu penyebabnya.</p>
     *
     * <p>Berbatas waktu dan berbatas ukuran: URL-nya tersimpan di setelan yang boleh disunting
     * owner, dan permintaan tanpa timeout ke alamat yang menggantung akan menahan poller
     * sampai {@code RUNNING_TIMEOUT} — memblokir setiap ekspor lain yang mengantre di
     * belakangnya.</p>
     */
    private byte[] fetchLogo(String url) {
        if (url == null || url.isBlank()) {
            return null;
        }
        try {
            URL target = URI.create(url).toURL();
            URLConnection connection = target.openConnection();
            connection.setConnectTimeout(LOGO_TIMEOUT_MS);
            connection.setReadTimeout(LOGO_TIMEOUT_MS);
            try (InputStream in = connection.getInputStream()) {
                byte[] bytes = in.readNBytes(MAX_LOGO_BYTES);
                return bytes.length == 0 ? null : bytes;
            }
        } catch (Exception e) {
            log.warn("Logo UMKM gagal diunduh untuk PDF laporan, dilewati: {}", e.getMessage());
            return null;
        }
    }
}
