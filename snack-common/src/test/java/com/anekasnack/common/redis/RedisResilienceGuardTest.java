package com.anekasnack.common.redis;

import org.junit.jupiter.api.Test;

import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.assertThatCode;

class RedisResilienceGuardTest {

    @Test
    void executeMengembalikanHasilSupplier() {
        var guard = new RedisResilienceGuard("t-ok");

        assertThat(guard.execute(() -> "nilai")).isEqualTo("nilai");
    }

    /** Breaker OPEN setelah kegagalan beruntun — panggilan berikutnya ditolak
     *  seketika tanpa mengeksekusi supplier (degraded mode tanpa penalti). */
    @Test
    void breakerTerbukaSetelahGagalBeruntunLaluTolakTanpaEksekusi() {
        var guard = new RedisResilienceGuard("t-open");
        var calls = new AtomicInteger();

        // minimumNumberOfCalls=5, failureRateThreshold=50% → 5 gagal buka breaker
        for (int i = 0; i < 5; i++) {
            assertThatThrownBy(() -> guard.execute(() -> {
                calls.incrementAndGet();
                throw new IllegalStateException("redis down");
            })).isInstanceOf(RuntimeException.class);
        }
        // breaker OPEN: supplier tidak dipanggil lagi
        assertThatThrownBy(() -> guard.execute(() -> {
            calls.incrementAndGet();
            return "x";
        })).isInstanceOf(RuntimeException.class);

        assertThat(calls.get()).isEqualTo(5); // panggilan ke-6 ditolak breaker
    }

    @Test
    void executeWithRetryMengulangSekaliLaluBerhasil() {
        var guard = new RedisResilienceGuard("t-retry");
        var attempts = new AtomicInteger();

        assertThatCode(() -> guard.executeWithRetry(() -> {
            if (attempts.incrementAndGet() < 2) {
                throw new IllegalStateException("gagal transient");
            }
        })).doesNotThrowAnyException();

        assertThat(attempts.get()).isEqualTo(2); // maxAttempts=2: gagal 1x lalu sukses
    }
}
