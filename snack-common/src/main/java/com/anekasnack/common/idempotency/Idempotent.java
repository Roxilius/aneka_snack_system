package com.anekasnack.common.idempotency;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Menandai endpoint mutating yang <b>wajib</b> mengirim header
 * {@code X-Idempotency-Key} — endpoint yang krusial terhadap duplikat
 * (mis. checkout, quotation, receipt). Tanpa header → 400
 * {@code IDEMPOTENCY_KEY_MISSING}.
 *
 * <p>Server tidak bisa membedakan klien mobile vs web pada request biasa,
 * sehingga kewajiban per-klien ditegakkan per endpoint lewat anotasi ini
 * (keputusan 16 Jul 2026).</p>
 *
 * <p>Endpoint tanpa anotasi ini tetap menghormati header bila dikirim:
 * divalidasi, di-replay, dan dicek strict hash-nya oleh
 * {@link IdempotencyFilter}.</p>
 */
@Documented
@Retention(RetentionPolicy.RUNTIME)
@Target({ElementType.METHOD, ElementType.TYPE})
public @interface Idempotent {
}
