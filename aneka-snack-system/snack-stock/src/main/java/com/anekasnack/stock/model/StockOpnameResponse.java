package com.anekasnack.stock.model;

import com.anekasnack.stock.client.StockCondition;
import com.anekasnack.stock.entity.OpnameStatus;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * Response stock opname; discrepancy dihitung DB (kolom generated),
 * selisih ≠ 0 menghasilkan movement ADJUSTMENT (API_CONTRACT §5.4).
 *
 * @param createdTz zona (id IANA) tempat opname dilakukan. Klien menampilkan waktu
 *                  dokumen ini MEMAKAI zona tersebut, bukan memaksanya ke WIB.
 */
public record StockOpnameResponse(
        UUID id,
        String docNo,
        UUID locationId,
        LocalDate opnameDate,
        OpnameStatus status,
        List<Item> items,
        String createdTz
) {

    public record Item(
            UUID productId,
            StockCondition condition,
            int systemQty,
            int actualQty,
            int discrepancy
    ) {
    }
}
