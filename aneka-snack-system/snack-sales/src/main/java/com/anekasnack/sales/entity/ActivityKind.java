package com.anekasnack.sales.entity;

/**
 * Jenis episode kerja lapangan (DB_SCHEMA katalog enum; disimpan VARCHAR + CHECK constraint).
 *
 * <p>Ditambahkan 12 Agu 2026. Sebelumnya {@code activities} hanya mewadahi kunjungan ke
 * outlet, dan penjualan walk-in tidak punya activity sama sekali. Akibatnya dua hal:
 * owner tak punya satu lini masa per trip (walk-in hanya tersirat dari dokumen
 * ber-{@code isWalkIn}), dan walk-in yang salah input tidak punya jalan mundur —
 * membatalkan receipt-nya saja menyisakan invoice walk-in ber-status {@code UNPAID},
 * keadaan yang seharusnya tak pernah ada sebab walk-in wajib lunas dan tak ada outlet
 * yang bisa ditagih.</p>
 */
public enum ActivityKind {

    /** Kunjungan ke outlet: {@code outletId} WAJIB terisi, diawali check-in. */
    OUTLET_VISIT,

    /**
     * Penjualan ke pembeli perorangan di depan van: {@code outletId} WAJIB null.
     * Dibuat implisit oleh {@code POST /walk-in-sales} — tidak ada ritual check-in.
     */
    WALK_IN
}
