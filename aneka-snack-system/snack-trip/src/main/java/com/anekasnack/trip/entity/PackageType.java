package com.anekasnack.trip.entity;

/**
 * Jenis kemasan di packing list dokumen bulk (van loading, cargo, titip) —
 * amandemen 19 Jul. Disimpan VARCHAR + CHECK; satuan stok tetap pcs.
 * PLASTIK = "tim" (kemasan plastik metodologi mereka); LOOSE = tanpa kemasan.
 */
public enum PackageType {
    KARDUS,
    PLASTIK,
    LOOSE
}
