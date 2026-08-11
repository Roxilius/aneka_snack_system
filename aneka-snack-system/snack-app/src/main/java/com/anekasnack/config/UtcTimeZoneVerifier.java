package com.anekasnack.config;

import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Configuration;

import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.TimeZone;

/**
 * Menolak aplikasi menyala bila zona waktu JVM bukan UTC.
 *
 * <p><b>Kenapa ini ada.</b> Field waktu di seluruh entity bertipe {@code LocalDateTime}
 * (jam dinding, tanpa zona) dan kolomnya {@code timestamp without time zone} berisi UTC
 * (DB_SCHEMA §1). Hibernate menerjemahkan keduanya lewat <b>zona default JVM</b>, jadi di
 * server non-UTC setiap timestamp bergeser sebesar offset zona — pada BACA maupun TULIS,
 * termasuk sebagai parameter rentang query.</p>
 *
 * <p><b>Ini bukan kekhawatiran teoretis.</b> Diukur 11 Agu 2026 pada database
 * pengembangan dengan JVM di WIB: {@code auth.users.created_at} bernilai
 * {@code 2026-08-10 14:54:45} di database, tetapi {@code GET /users} mengirim
 * {@code 2026-08-10T21:54:45} — tergeser 7 jam. Karena frontend menggeser lagi UTC→WIB
 * untuk ditampilkan ({@code @anekasnack/format}), pengguna membaca selisih 14 jam. Pada
 * dashboard, pergeseran yang sama menarik invoice 31 Juli masuk ke total penjualan
 * Agustus.</p>
 *
 * <p><b>Kenapa gagal-boot, bukan sekadar peringatan.</b> Kesalahan ini tidak pernah
 * memunculkan error: query tetap berjalan, respons tetap 200, hanya angkanya yang salah.
 * Peringatan di log akan terlewat persis di lingkungan tempat ia paling berbahaya.
 * Menolak menyala mengubah kesalahan diam menjadi kegagalan yang tidak bisa diabaikan,
 * dan biayanya hanya satu variabel lingkungan.</p>
 *
 * <p><b>Cara memenuhinya:</b> {@code TZ=UTC} (sudah dipasang di {@code Dockerfile}) atau
 * {@code -Duser.timezone=UTC} saat menjalankan jar secara langsung.</p>
 *
 * <p>Penjaga ini boleh dihapus kalau kelak seluruh field waktu dipindah ke {@link
 * java.time.Instant} — tipe itu tidak punya jam dinding untuk ditafsirkan, sehingga zona
 * JVM berhenti berpengaruh.</p>
 */
@Configuration
public class UtcTimeZoneVerifier {

    private static final Logger log = LoggerFactory.getLogger(UtcTimeZoneVerifier.class);

    @PostConstruct
    void verify() {
        ZoneId zone = TimeZone.getDefault().toZoneId();
        // Dibandingkan lewat OFFSET, bukan nama: "Etc/UTC", "Z", dan "UTC" adalah zona
        // yang sama tapi bernama beda, dan menolak salah satunya hanya karena ejaannya
        // akan membuat penjaga ini terasa rusak alih-alih melindungi.
        if (!zone.getRules().getOffset(java.time.Instant.now()).equals(ZoneOffset.UTC)) {
            throw new IllegalStateException(
                    "Zona waktu JVM harus UTC, sekarang '" + zone + "'. "
                            + "Seluruh timestamp akan bergeser sebesar offset zona tanpa "
                            + "memunculkan error. Jalankan dengan TZ=UTC atau "
                            + "-Duser.timezone=UTC.");
        }
        log.info("Zona waktu JVM = {} (UTC) — timestamp aman dari pergeseran zona server", zone);
    }
}
