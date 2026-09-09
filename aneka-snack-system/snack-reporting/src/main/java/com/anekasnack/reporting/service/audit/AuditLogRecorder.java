package com.anekasnack.reporting.service.audit;

import com.anekasnack.common.event.AuditActor;
import com.anekasnack.reporting.entity.AuditAction;
import com.anekasnack.reporting.entity.AuditLog;
import com.anekasnack.reporting.entity.SystemSetting;
import com.anekasnack.reporting.repository.AuditLogRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

/**
 * Penulis {@code reporting.audit_logs} (FR-AUDIT-01) — satu-satunya tempat yang
 * merakit bentuk baris audit.
 *
 * <p><b>Kenapa komponen tersendiri, bukan beberapa baris di dalam service yang
 * mengubah data.</b> UC-O-24 (audit log viewer) akan merender tabel ini, dan penulis
 * berikutnya (outlet, harga, user, refund — daftar entity sensitif sudah tertulis di
 * komentar V014) berdiri di service lain. Bentuk {@code summary}, aturan pemotongan,
 * dan bentuk {@code before/after} harus SATU untuk seluruh penulis; kalau tidak,
 * viewer harus merender beberapa dialek JSON yang lahir dari beberapa service.
 *
 * <p>Sengaja TANPA {@code @Transactional} sendiri: ia berjalan di transaksi pemanggil
 * sehingga jejak dan perubahannya hidup-mati bersama — audit yang commit sendiri bisa
 * mencatat perubahan yang kemudian di-rollback.
 *
 * <p><b>Ada DUA jalur masuk dengan jaminan yang BERBEDA, dan itu disengaja.</b>
 * {@code system_settings} (UC-O-25) memanggil recorder ini LANGSUNG, di dalam transaksi
 * yang sama, sehingga jejak dan perubahan tak bisa terpisah. Empat entitas lain (outlet,
 * harga, pengguna, kuitansi) berdiri di modul yang dilarang mengimpor kelas ini, jadi
 * mereka menerbitkan {@link com.anekasnack.common.event.AuditLogEvent} yang disimpan
 * {@link AuditLogEventListener} SESUDAH commit — di sana baris audit bisa hilang bila
 * penyimpanannya gagal, dan sebagai gantinya jejak audit tak pernah bisa membatalkan
 * perubahan yang sah.
 *
 * <p>Batas kolom V014 ({@code summary} 255, {@code user_agent} 255, {@code ip_address}
 * 45) dipotong DI SINI. Tanpa itu satu User-Agent panjang menggagalkan perubahan yang
 * sah dengan 500 dari Postgres — jejak audit tidak boleh pernah menjadi sebab kegagalan.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class AuditLogRecorder {

    private static final int MAX_SUMMARY = 255;
    private static final int MAX_USER_AGENT = 255;
    private static final int MAX_IP = 45;
    /** Panjang nilai yang masih dipajang utuh di dalam {@code summary}. */
    private static final int MAX_VALUE_IN_SUMMARY = 60;

    private final AuditLogRepository auditLogRepository;
    private final ObjectMapper objectMapper;

    /** Perubahan satu pengaturan sistem (UC-O-25). */
    public void recordSettingUpdate(SystemSetting setting, String before, String after, AuditActor ctx) {
        record("system_settings", setting.getId(), AuditAction.UPDATE,
                snapshot(setting.getKey(), before),
                snapshot(setting.getKey(), after),
                "%s '%s' → '%s'".formatted(setting.getKey(), shorten(before), shorten(after)),
                ctx);
    }

    /**
     * Jalur umum untuk penulis berikutnya.
     *
     * @param entityType nama TABEL yang berubah ({@code "system_settings"}), bukan nama kelas
     * @param beforeSnapshot keadaan sebelum; {@code null} untuk CREATE
     * @param afterSnapshot  keadaan sesudah; {@code null} untuk DELETE
     */
    public void record(String entityType, UUID entityId, AuditAction action,
                       Object beforeSnapshot, Object afterSnapshot,
                       String summary, AuditActor ctx) {
        recordSerialized(entityType, entityId, action,
                toJson(beforeSnapshot), toJson(afterSnapshot), summary, ctx);
    }

    /**
     * Jalur untuk potret yang SUDAH berupa JSON — dipakai pendengar
     * {@link com.anekasnack.common.event.AuditLogEvent}, yang menerima hasil serialisasi
     * penerbit di modul lain.
     *
     * <p><b>Jangan mengoper String JSON ke {@link #record} yang menerima {@code Object}.</b>
     * Method itu men-serialisasi apa pun yang diterimanya, dan men-serialisasi String yang
     * sudah berisi JSON menghasilkan JSON <i>scalar</i> ber-escape — bentuk yang SAH
     * menurut JSONB, sehingga Postgres menerimanya tanpa satu pun galat. Kolomnya terisi,
     * tak ada yang gagal, dan kerusakannya baru terlihat saat dialog detail dibuka dan
     * memajang satu blok teks ber-backslash alih-alih sepasang objek.
     */
    public void recordSerialized(String entityType, UUID entityId, AuditAction action,
                                 String beforeJson, String afterJson,
                                 String summary, AuditActor ctx) {
        AuditLog entry = new AuditLog();
        entry.setEntityType(entityType);
        entry.setEntityId(entityId);
        entry.setAction(action);
        entry.setBeforeJson(beforeJson);
        entry.setAfterJson(afterJson);
        entry.setSummary(truncate(summary, MAX_SUMMARY));
        entry.setUserId(ctx.userId());
        entry.setIpAddress(truncate(ctx.ipAddress(), MAX_IP));
        entry.setUserAgent(truncate(ctx.userAgent(), MAX_USER_AGENT));
        auditLogRepository.save(entry);
    }

    /**
     * Kunci ikut disertakan di KEDUA sisi, bukan hanya nilainya. Baris audit yang
     * hanya bisa dibaca dengan menjoin {@code system_settings} berhenti bisa dibaca
     * begitu baris pengaturannya dihapus — dan jejak yang bergantung pada data yang
     * dijejakinya bukan jejak audit.
     */
    private Map<String, String> snapshot(String key, String value) {
        Map<String, String> snapshot = new LinkedHashMap<>();
        snapshot.put("key", key);
        snapshot.put("value", value);
        return snapshot;
    }

    private String toJson(Object snapshot) {
        if (snapshot == null) {
            return null;
        }
        return objectMapper.writeValueAsString(snapshot);
    }

    private String shorten(String value) {
        if (value == null) {
            return "";
        }
        return value.length() <= MAX_VALUE_IN_SUMMARY
                ? value
                : value.substring(0, MAX_VALUE_IN_SUMMARY) + "…";
    }

    private String truncate(String value, int max) {
        if (value == null) {
            return null;
        }
        return value.length() <= max ? value : value.substring(0, max);
    }
}
