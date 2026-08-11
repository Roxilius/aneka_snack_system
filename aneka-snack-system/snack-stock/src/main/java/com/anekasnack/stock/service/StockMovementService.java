package com.anekasnack.stock.service;

import com.anekasnack.common.web.PageResponse;
import com.anekasnack.stock.client.StockCondition;
import com.anekasnack.stock.entity.StockLocation;
import com.anekasnack.stock.entity.StockMovement;
import com.anekasnack.stock.entity.StockMovementRef;
import com.anekasnack.stock.entity.StockMovementType;
import com.anekasnack.stock.model.CreateStockMovementRequest;
import com.anekasnack.stock.model.StockMovementResponse;
import org.springframework.data.domain.Pageable;

import java.time.LocalDate;
import java.util.UUID;

/**
 * StockMovement = satu-satunya jalur mutasi stock_balances (append-only ledger,
 * DB_SCHEMA §11.2). {@link #move(MovementCommand)} dipakai production batch,
 * opname, dan movement manual — JANGAN update stock_balances dari tempat lain.
 */
public interface StockMovementService {

    /**
     * Terapkan satu pergerakan: kurangi saldo {@code fromLocation} (bila ada,
     * cek cukup → 422 STOCK_INSUFFICIENT) dan/atau tambah {@code toLocation}
     * (upsert), lalu catat baris ledger. Kunci pesimistik per saldo. WAJIB
     * dipanggil di dalam transaksi pemanggil.
     */
    StockMovement move(MovementCommand command);

    /** POST /stock/movements — movement manual/transfer/adjustment (API_CONTRACT §5.2). */
    StockMovementResponse createManual(CreateStockMovementRequest request, UUID actorId);

    /** GET /stock/movements — berfilter, paginated. */
    PageResponse<StockMovementResponse> list(UUID productId, UUID locationId, StockMovementRef refType,
                                             LocalDate dateFrom, LocalDate dateTo, Pageable pageable);

    /**
     * Perintah satu pergerakan. {@code fromLocation}/{@code toLocation} null
     * berarti tidak mengurangi/menambah sisi itu (IN dari produksi: from null;
     * OUT final: to null).
     */
    record MovementCommand(
            UUID productId,
            StockLocation fromLocation,
            StockLocation toLocation,
            int qty,
            StockCondition condition,
            StockMovementType movementType,
            StockMovementRef refType,
            UUID refId,
            /** Nomor dokumen sumber; null untuk movement manual tanpa dokumen. */
            String docNo,
            UUID actorId,
            String notes,
            /**
             * Zona (id IANA) yang DIWARISI dari dokumen sumber — mis. zona batch
             * produksi atau opname yang memicu mutasi ini; untuk movement manual, zona
             * klien yang memicunya. Sengaja ikut di command, bukan dibaca ulang dari
             * server: server berjalan di UTC, sehingga membacanya di sini akan membuat
             * setiap mutasi tampil 7 jam meleset dari dokumen yang melahirkannya.
             */
            String createdTz
    ) {
    }
}
