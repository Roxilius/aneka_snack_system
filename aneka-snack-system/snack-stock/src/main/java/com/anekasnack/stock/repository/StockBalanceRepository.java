package com.anekasnack.stock.repository;

import com.anekasnack.stock.client.StockCondition;
import com.anekasnack.stock.entity.StockBalance;
import com.anekasnack.stock.model.StockSummaryResponse;
import com.anekasnack.stock.repository.projection.ProductQty;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Saldo stok agregat. Mutasi WAJIB lewat StockMovementService (single source
 * of truth, DB_SCHEMA §11.2); repo ini menyediakan baca berfilter + jalur
 * upsert ber-lock pesimistik (§11.3).
 */
public interface StockBalanceRepository extends JpaRepository<StockBalance, UUID> {

    /**
     * SELECT ... FOR UPDATE satu baris (product, location, condition) — kunci
     * sebelum upsert agar increment/decrement konkuren aman (DB_SCHEMA §11.3).
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            select b from StockBalance b
            where b.productId = :productId and b.location.id = :locationId and b.condition = :condition
            """)
    Optional<StockBalance> findForUpdate(@Param("productId") UUID productId,
                                         @Param("locationId") UUID locationId,
                                         @Param("condition") StockCondition condition);

    /**
     * Kunci & baca SEMUA saldo satu lokasi dalam satu query — opname memakainya
     * agar tidak N× {@link #findForUpdate} per item. Selaras
     * idx_stock_balances_location.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select b from StockBalance b where b.location.id = :locationId")
    List<StockBalance> findByLocationForUpdate(@Param("locationId") UUID locationId);

    /**
     * List berfilter (API_CONTRACT §5.3) — join fetch location agar
     * locationName/locationType terisi tanpa N+1; countQuery terpisah tanpa
     * fetch. Semua parameter null-safe (UUID/enum, tak kena gotcha lower).
     */
    @Query(value = """
            select b from StockBalance b join fetch b.location l
            where (:locationId is null or l.id = :locationId)
              and (:productId is null or b.productId = :productId)
              and (:condition is null or b.condition = :condition)
            """,
            countQuery = """
            select count(b) from StockBalance b
            where (:locationId is null or b.location.id = :locationId)
              and (:productId is null or b.productId = :productId)
              and (:condition is null or b.condition = :condition)
            """)
    Page<StockBalance> search(@Param("locationId") UUID locationId,
                              @Param("productId") UUID productId,
                              @Param("condition") StockCondition condition,
                              Pageable pageable);

    /**
     * Total qty GOOD di seluruh lokasi WAREHOUSE per produk (API_CONTRACT §5.3
     * low-stock). Ambang low_stock_threshold ada di skema master → perbandingan
     * qty &lt; threshold dilakukan service (tak boleh JPQL-join lintas modul).
     * Selaras idx_stock_balances_low.
     */
    @Query("""
            select new com.anekasnack.stock.repository.projection.ProductQty(b.productId, sum(b.qty))
            from StockBalance b join b.location l
            where b.condition = com.anekasnack.stock.client.StockCondition.GOOD
              and l.type = com.anekasnack.stock.client.StockLocationType.WAREHOUSE
            group by b.productId
            """)
    List<ProductQty> sumGoodQtyPerProductInWarehouse();

    /**
     * Ringkasan satu produk lintas lokasi (API_CONTRACT §5.3 summary).
     *
     * <p>Dijumlahkan DI DATABASE, bukan dengan menarik semua baris lalu menjumlahkan
     * di service: yang dibutuhkan layar hanya tiga angka, dan produk yang tersebar di
     * banyak lokasi tidak perlu membayar transfer baris yang tak dipakai.</p>
     *
     * <p>{@code GOOD}+{@code OBBF} = layak jual (PRD §206); {@code SPOILED} dipisah.</p>
     */
    @Query("""
            select new com.anekasnack.stock.model.StockSummaryResponse(
                       :productId,
                       coalesce(sum(case when b.condition = com.anekasnack.stock.client.StockCondition.SPOILED
                                         then 0 else b.qty end), 0),
                       coalesce(sum(case when b.condition = com.anekasnack.stock.client.StockCondition.SPOILED
                                         then b.qty else 0 end), 0),
                       cast(count(distinct b.location.id) as integer))
            from StockBalance b
            where b.productId = :productId
            """)
    StockSummaryResponse summarize(@Param("productId") UUID productId);

    /**
     * Stok layak jual ({@code GOOD}+{@code OBBF}) per produk, untuk sekumpulan id
     * sekaligus — dipakai {@code StockForecastClient}. Batch, bukan per-produk:
     * versi per-produk menjadi N+1 lintas modul.
     */
    @Query("""
            select new com.anekasnack.stock.repository.projection.ProductQty(b.productId, sum(b.qty))
            from StockBalance b
            where b.productId in :productIds
              and b.condition <> com.anekasnack.stock.client.StockCondition.SPOILED
            group by b.productId
            """)
    List<ProductQty> sumSellableQtyByProduct(@Param("productIds") Collection<UUID> productIds);

    /**
     * Total pcs di satu lokasi, <b>seluruh kondisi</b> — guard "van harus nol" sebelum
     * penutupan trip (API_CONTRACT §6.1, lewat {@code StockClient.totalQtyByLocation}).
     *
     * <p>Sengaja TIDAK mengecualikan {@code SPOILED}. Prasyarat close menuntut van
     * dikosongkan sepenuhnya — barang layak dikembalikan ke gudang, barang rusak
     * di-write-off. Bila guard-nya hanya menghitung yang layak jual, van yang masih
     * menyimpan barang rusak lolos ditutup dan saldonya menggantung di lokasi milik trip
     * yang sudah selesai, tanpa satu pun layar yang menampilkannya lagi.</p>
     *
     * <p>{@code coalesce} agar lokasi yang belum pernah punya baris saldo mengembalikan 0,
     * bukan null — "belum pernah ada stok" dan "stoknya nol" sama-sama berarti van kosong.</p>
     */
    @Query("select coalesce(sum(b.qty), 0) from StockBalance b where b.location.id = :locationId")
    long sumQtyByLocation(@Param("locationId") UUID locationId);
}
