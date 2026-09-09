package com.anekasnack.sales.model;

import com.anekasnack.sales.entity.ActivityKind;
import com.anekasnack.sales.entity.ActivityStatus;

import java.util.UUID;

/**
 * Response POST /checkout; foc = null bila checkout tanpa FOC (API_CONTRACT §10.A.1).
 *
 * <p>{@code context} DIGANTI {@code activityKind} (26 Agu 2026). Bedanya bukan penamaan:
 * yang dulu dikirim adalah apa yang DIKATAKAN pemanggil, yang sekarang adalah apa yang
 * benar-benar tercatat di kunjungannya — dan hanya yang kedua yang bisa dipercaya klien
 * untuk memutuskan kalimat apa yang dipajangnya.</p>
 */
public record CheckoutResponse(
        UUID activityId,
        ActivityKind activityKind,
        ActivityStatus activityStatus,
        FocTransactionResponse foc
) {
}
