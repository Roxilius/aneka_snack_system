package com.anekasnack.stock.model;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Response production batch (API_CONTRACT §5.1).
 *
 * @param createdTz zona (id IANA) tempat dokumen dibuat; {@code createdAt} di atasnya
 *                  UTC. Klien menampilkan {@code createdAt} MEMAKAI zona ini, bukan
 *                  memaksanya ke WIB.
 */
public record ProductionBatchResponse(
        UUID id,
        String docNo,
        UUID productId,
        int qty,
        String batchCode,
        LocalDate productionDate,
        LocalDate expiryDate,
        LocalDateTime createdAt,
        String createdTz
) {
}
