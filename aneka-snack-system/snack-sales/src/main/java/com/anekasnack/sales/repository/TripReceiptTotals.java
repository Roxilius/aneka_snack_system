package com.anekasnack.sales.repository;

import java.util.UUID;

/**
 * Agregat penerimaan uang satu trip (constructor expression JPQL).
 *
 * <p>Tunai dan transfer dipisah karena hanya TUNAI yang perlu disetor: yang masuk
 * rekening sudah sampai ke owner, dan menjumlahkan keduanya membuat rekonsiliasi setoran
 * menuntut uang yang tidak pernah ada di tangan sales.</p>
 */
public record TripReceiptTotals(UUID tripId, long cashAmount, long transferAmount) {
}
