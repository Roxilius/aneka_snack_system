package com.anekasnack.stock.service;

import com.anekasnack.common.web.PageResponse;
import com.anekasnack.stock.model.CreateStockOpnameRequest;
import com.anekasnack.stock.model.StockOpnameResponse;
import org.springframework.data.domain.Pageable;

import java.util.UUID;

/** Stock opname (API_CONTRACT §5.4). */
public interface StockOpnameService {

    /** POST /stock/opnames → hitung systemQty, simpan item, koreksi selisih, COMPLETED. */
    StockOpnameResponse create(CreateStockOpnameRequest request, UUID actorId);

    /** GET /stock/opnames — paginated. */
    PageResponse<StockOpnameResponse> list(Pageable pageable);
}
