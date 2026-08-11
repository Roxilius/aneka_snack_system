package com.anekasnack.auth.security;

import com.anekasnack.auth.model.LoginRequest.Platform;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Seluruh matriks 3 role × 2 platform ditulis eksplisit, termasuk yang ditolak.
 * Menguji hanya yang diizinkan akan lolos juga pada implementasi yang
 * mengizinkan semuanya — justru kombinasi yang HARUS gagal itulah isi aturannya.
 */
class RolePlatformPolicyTest {

    @ParameterizedTest(name = "{0} dari {1} → diizinkan={2}")
    @CsvSource({
            "OWNER,           WEB,    true",
            "OWNER,           MOBILE, false",
            "WAREHOUSE_STAFF, WEB,    true",
            "WAREHOUSE_STAFF, MOBILE, false",
            "SALES_STAFF,     MOBILE, true",
            "SALES_STAFF,     WEB,    false",
    })
    void matriksRolePlatform(String roleName, Platform platform, boolean diizinkan) {
        assertThat(RolePlatformPolicy.isAllowed(roleName, platform)).isEqualTo(diizinkan);
    }

    /**
     * Default deny. Role baru yang ditambahkan lewat seed tanpa menyentuh
     * kebijakan ini akan gagal login dan segera terlihat, alih-alih diam-diam
     * mendapat akses ke kedua platform.
     */
    @Test
    void roleTidakDikenalDitolakDiKeduaPlatform() {
        assertThat(RolePlatformPolicy.isAllowed("ROLE_BARU", Platform.WEB)).isFalse();
        assertThat(RolePlatformPolicy.isAllowed("ROLE_BARU", Platform.MOBILE)).isFalse();
    }

    @Test
    void argumenNullDitolak() {
        assertThat(RolePlatformPolicy.isAllowed(null, Platform.WEB)).isFalse();
        assertThat(RolePlatformPolicy.isAllowed("OWNER", null)).isFalse();
    }
}
