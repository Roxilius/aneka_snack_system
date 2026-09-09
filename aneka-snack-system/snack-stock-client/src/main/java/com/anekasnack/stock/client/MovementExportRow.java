package com.anekasnack.stock.client;

import java.time.Instant;
import java.util.UUID;

/**
 * Satu baris ledger mutasi stok pada Laporan Stok / Aktivitas Operasional (UC-O-26 §19).
 *
 * <p><b>Lokasi asal DAN tujuan keduanya dibawa, dan keduanya boleh null.</b> Bentuk itulah
 * yang membedakan jenis mutasi tanpa membaca {@code movementType}: {@code IN} hanya punya
 * tujuan, {@code OUT} hanya punya asal, {@code TRANSFER} punya keduanya. Meratakannya menjadi
 * satu kolom "lokasi" membuat sepasang {@code TRANSFER} terbaca seperti dua mutasi biasa —
 * persis kekeliruan yang membuat gudang memeriksa waktunya satu per satu.</p>
 *
 * <p>{@code refType} + {@code refId} dibawa apa adanya supaya baris ledger bisa ditelusuri
 * kembali ke dokumen yang menerbitkannya. {@code refId} null pada {@code refType = MANUAL}:
 * jalur mutasi manual memang tidak menerbitkan dokumen, dan itu keadaan yang SAH.</p>
 *
 * @param createdTz zona (id IANA) tempat mutasi dicatat — perpindahan stok terjadi di mana
 *                  saja, jadi zonanya tidak bisa diasumsikan gudang pusat.
 */
public record MovementExportRow(
        UUID id,
        UUID productId,
        String condition,
        int qty,
        String movementType,
        UUID fromLocationId,
        UUID toLocationId,
        String refType,
        UUID refId,
        String notes,
        UUID createdByUserId,
        Instant createdAt,
        String createdTz
) {
}
