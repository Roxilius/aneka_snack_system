package com.anekasnack.common.event;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.core.Authentication;

import java.util.UUID;

/**
 * Siapa yang melakukan perubahan, dari mana.
 *
 * <p><b>Kenapa di {@code snack-common} dan bukan di modul reporting.</b> Sejak UC-O-24
 * penulis baris audit berdiri di EMPAT modul (master, auth, sales, reporting), sementara
 * tabelnya cuma satu. Dua record pelaku berisi field yang sama pasti menyimpang suatu
 * hari, dan yang menyimpang adalah kolom yang menjawab "siapa" — satu-satunya pertanyaan
 * yang membuat tabel itu ada. Karena hanya berisi {@code UUID} + {@code String}, ia tetap
 * NOL pengetahuan domain dan tidak melanggar aturan ArchUnit atas paket ini.
 *
 * <p><b>Seluruh fieldnya boleh null.</b> Audit juga ditulis dari jalur tanpa request sama
 * sekali (job terjadwal, migrasi data); proxy request-scope akan meledak di sana, sedangkan
 * record ber-field null-able hanya kehilangan pelakunya — bukan kehilangan barisnya.
 */
public record AuditActor(UUID userId, String ipAddress, String userAgent) {

    /** Aksi sistem tanpa pelaku manusia (job terjadwal, migrasi data). */
    public static AuditActor system() {
        return new AuditActor(null, null, null);
    }

    public static AuditActor from(Authentication authentication, HttpServletRequest request) {
        if (request == null) {
            return new AuditActor(userIdOf(authentication), null, null);
        }
        return new AuditActor(userIdOf(authentication), ipOf(request), request.getHeader("User-Agent"));
    }

    private static UUID userIdOf(Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return null;
        }
        try {
            return UUID.fromString(authentication.getName());
        } catch (IllegalArgumentException e) {
            // Principal yang bukan UUID tidak boleh menggagalkan perubahan yang sah —
            // jejaknya kehilangan pelaku, bukan kehilangan barisnya.
            return null;
        }
    }

    /**
     * Hop PERTAMA dari {@code X-Forwarded-For}: di belakang proxy, {@code getRemoteAddr()}
     * hanya berisi alamat proxy-nya, sehingga seluruh baris audit akan mencatat satu IP
     * yang sama dan kolomnya berhenti bisa menjawab pertanyaan apa pun.
     */
    private static String ipOf(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}
