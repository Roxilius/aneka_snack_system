package com.anekasnack.sales.model;

import com.anekasnack.sales.entity.RefundMethod;
import com.anekasnack.sales.entity.RefundStatus;
import com.anekasnack.stock.client.StockCondition;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Response refund (API_CONTRACT §11).
 *
 * @param createdTz zona (id IANA) tempat refund DIAJUKAN; {@code createdAt} di atasnya
 *                  UTC. Klien menampilkan {@code createdAt} MEMAKAI zona ini — zona
 *                  pengaju di lapangan, bukan zona owner yang menyetujui.
 */
public record RefundResponse(
        UUID id,
        String docNo,
        UUID invoiceId,
        UUID outletId,
        UUID tripId,
        RefundMethod refundMethod,
        long totalAmount,
        RefundStatus status,
        String reason,
        LocalDateTime createdAt,
        List<Item> items,
        String createdTz
) {

    public record Item(
            UUID productId, int qty, long unitPrice, StockCondition condition, long subtotal) {
    }
}
