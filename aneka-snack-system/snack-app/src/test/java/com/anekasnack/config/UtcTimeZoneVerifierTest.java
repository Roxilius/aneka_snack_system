package com.anekasnack.config;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.TimeZone;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Penjaga zona waktu ini adalah satu-satunya hal yang berdiri antara "server salah setel"
 * dan "seluruh timestamp bergeser tanpa satu pun error" — jadi ia sendiri harus terbukti
 * benar-benar menolak, bukan sekadar ada.
 *
 * <p>Zona default JVM dikembalikan di {@link AfterEach}: mengubahnya adalah state global
 * satu proses, dan test lain di JVM yang sama akan ikut membaca zona yang salah bila
 * dibiarkan.</p>
 */
class UtcTimeZoneVerifierTest {

    private final TimeZone asli = TimeZone.getDefault();
    private final UtcTimeZoneVerifier verifier = new UtcTimeZoneVerifier();

    @AfterEach
    void kembalikanZona() {
        TimeZone.setDefault(asli);
    }

    @Test
    @DisplayName("zona WIB ditolak — persis setelan yang menggeser timestamp 7 jam")
    void zonaWibDitolak() {
        TimeZone.setDefault(TimeZone.getTimeZone("Asia/Jakarta"));

        assertThatThrownBy(verifier::verify)
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Asia/Jakarta")
                .hasMessageContaining("TZ=UTC");
    }

    @Test
    @DisplayName("zona lain yang kebetulan bukan UTC juga ditolak")
    void zonaLainDitolak() {
        TimeZone.setDefault(TimeZone.getTimeZone("America/New_York"));

        assertThatThrownBy(verifier::verify).isInstanceOf(IllegalStateException.class);
    }

    @Test
    @DisplayName("UTC lolos")
    void utcLolos() {
        TimeZone.setDefault(TimeZone.getTimeZone("UTC"));

        assertThatCode(verifier::verify).doesNotThrowAnyException();
    }

    /**
     * Dibandingkan lewat OFFSET, bukan nama: menolak {@code Etc/UTC} hanya karena
     * ejaannya berbeda akan membuat penjaga ini terasa rusak alih-alih melindungi —
     * dan orang yang terburu-buru akan menghapusnya.
     */
    @Test
    @DisplayName("nama lain untuk UTC ikut diterima")
    void namaLainUntukUtcDiterima() {
        for (String nama : new String[]{"Etc/UTC", "GMT", "Etc/GMT", "Z"}) {
            TimeZone.setDefault(TimeZone.getTimeZone(nama));
            assertThatCode(verifier::verify)
                    .withFailMessage("zona '%s' seharusnya diterima sebagai UTC", nama)
                    .doesNotThrowAnyException();
        }
    }
}
