package com.anekasnack.stock.repository.projection;

import com.anekasnack.stock.entity.StockMovementType;

/**
 * Hasil {@code group by movement_type} (constructor expression JPQL).
 *
 * <p>Tipe yang tidak punya satu pun baris pada rentangnya sengaja ABSEN dari hasil —
 * itulah sifat {@code group by}; pemanggil yang menerjemahkan absen menjadi nol, pola
 * yang sama dengan {@link ProductQty}.</p>
 */
public record MovementTypeCount(StockMovementType movementType, long total) {
}
