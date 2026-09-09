package com.anekasnack.common.event;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import tools.jackson.databind.ObjectMapper;

import java.util.UUID;

/**
 * Satu-satunya jalan menerbitkan {@link AuditLogEvent} (FR-AUDIT-01).
 *
 * <p><b>Kenapa komponen bersama, bukan {@code publishEvent} langsung di tiap service.</b>
 * Lima service di tiga modul menerbitkan event yang sama, dan ketiganya harus menghasilkan
 * JSON dengan dialek yang sama — kalau tidak, dialog detail UC-O-24 merender beberapa
 * bentuk yang lahir dari beberapa service. Serialisasi Jackson dan resolusi pelaku
 * karenanya tinggal di satu tempat.
 *
 * <p><b>Pelaku diresolusi DI SINI, bukan dioper dari controller.</b> Alternatifnya adalah
 * menambahkan parameter {@code AuditActor} pada belasan tanda tangan method service, dan
 * setiap tanda tangan yang berubah adalah tempat baru untuk lupa mengopernya — pada baris
 * audit, "lupa" berbentuk kolom pelaku yang kosong tanpa gejala. Yang mengenal servlet
 * tetap bukan service, melainkan komponen infrastruktur yang ia panggil. Jalur tanpa
 * request sama sekali (job terjadwal, jalur batch) jatuh ke {@link AuditActor#system()}.
 *
 * <p><b>Tidak pernah melempar.</b> Jejak audit tidak boleh menjadi sebab kegagalan
 * perubahan yang sah — aturan yang sudah dipegang penyimpannya untuk pemotongan kolom,
 * diperluas ke serialisasi. Kegagalannya dicatat {@code log.warn} beserta entitas dan
 * aksinya, sebab baris yang hilang diam-diam adalah kerusakan yang hanya terlihat saat
 * seseorang mencari jejak yang seharusnya ada.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class AuditLogPublisher {

    private final ApplicationEventPublisher events;
    private final ObjectMapper objectMapper;

    /** Pelaku diambil dari konteks keamanan &amp; request yang sedang berjalan. */
    public void publish(String entityType, UUID entityId, String action,
                        Object before, Object after, String summary) {
        publish(entityType, entityId, action, before, after, summary, currentActor());
    }

    /** Pelaku ditentukan pemanggil — untuk jalur yang tahu pelakunya bukan pemegang request. */
    public void publish(String entityType, UUID entityId, String action,
                        Object before, Object after, String summary, AuditActor actor) {
        try {
            events.publishEvent(new AuditLogEvent(entityType, entityId, action,
                    toJson(before), toJson(after), summary, actor));
        } catch (RuntimeException e) {
            log.warn("Gagal menerbitkan jejak audit {} {} pada {}", action, entityType, entityId, e);
        }
    }

    private String toJson(Object snapshot) {
        return snapshot == null ? null : objectMapper.writeValueAsString(snapshot);
    }

    private AuditActor currentActor() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (RequestContextHolder.getRequestAttributes()
                instanceof ServletRequestAttributes attributes) {
            return AuditActor.from(authentication, attributes.getRequest());
        }
        return AuditActor.from(authentication, null);
    }
}
