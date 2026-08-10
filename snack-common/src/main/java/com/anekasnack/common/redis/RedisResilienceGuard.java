package com.anekasnack.common.redis;

import io.github.resilience4j.circuitbreaker.CallNotPermittedException;
import io.github.resilience4j.circuitbreaker.CircuitBreaker;
import io.github.resilience4j.circuitbreaker.CircuitBreakerConfig;
import io.github.resilience4j.retry.Retry;
import io.github.resilience4j.retry.RetryConfig;
import lombok.extern.slf4j.Slf4j;

import java.time.Duration;
import java.util.function.Supplier;

/**
 * Pelindung akses Redis (Resilience4j) — komposisi pragmatis untuk modular
 * monolith (keputusan 17 Jul 2026):
 *
 * <ul>
 *   <li><b>CircuitBreaker</b> di SEMUA akses — ≥50% gagal dari min. 5
 *       panggilan (window 10) → OPEN 30 dtk: panggilan berikutnya ditolak
 *       seketika tanpa menyentuh Redis, sehingga degraded mode nyaris tanpa
 *       penalti latensi (tanpa breaker, tiap request membayar command
 *       timeout Lettuce dulu).</li>
 *   <li><b>Retry</b> (2 percobaan, jeda 100 ms) HANYA untuk write invalidasi
 *       ({@link #executeWithRetry}) — kegagalan transient saat evict berarti
 *       cache basi sampai TTL. Jalur baca sengaja TANPA retry: "percobaan
 *       kedua" yang benar untuk baca adalah fallback ke DB milik pemanggil.
 *       {@link CallNotPermittedException} tidak di-retry (breaker OPEN).</li>
 *   <li><b>Time limit</b> diperankan command timeout Lettuce
 *       ({@code spring.data.redis.timeout}, application.yml) — bukan
 *       TimeLimiter Resilience4j, agar jalur panas bebas thread-hop.</li>
 *   <li><b>Fallback</b> milik pemanggil: tangkap {@link RuntimeException}
 *       lalu baca langsung dari DB.</li>
 * </ul>
 */
@Slf4j
public final class RedisResilienceGuard {

    private final CircuitBreaker circuitBreaker;
    private final Retry retry;

    public RedisResilienceGuard(String name) {
        this.circuitBreaker = CircuitBreaker.of(name, CircuitBreakerConfig.custom()
                .slidingWindowType(CircuitBreakerConfig.SlidingWindowType.COUNT_BASED)
                .slidingWindowSize(10)
                .minimumNumberOfCalls(5)
                .failureRateThreshold(50)
                .waitDurationInOpenState(Duration.ofSeconds(30))
                .permittedNumberOfCallsInHalfOpenState(2)
                .build());
        this.retry = Retry.of(name, RetryConfig.custom()
                .maxAttempts(2)
                .waitDuration(Duration.ofMillis(100))
                .ignoreExceptions(CallNotPermittedException.class)
                .build());
        circuitBreaker.getEventPublisher().onStateTransition(event ->
                log.warn("Circuit breaker {} transisi: {}", name, event.getStateTransition()));
    }

    /** Jalur baca & simpan cache: circuit breaker saja (fallback di pemanggil). */
    public <T> T execute(Supplier<T> redisCall) {
        return circuitBreaker.executeSupplier(redisCall);
    }

    /** Jalur invalidasi (evict/bump): retry membungkus circuit breaker. */
    public void executeWithRetry(Runnable redisCall) {
        Retry.decorateRunnable(retry,
                CircuitBreaker.decorateRunnable(circuitBreaker, redisCall)).run();
    }
}
