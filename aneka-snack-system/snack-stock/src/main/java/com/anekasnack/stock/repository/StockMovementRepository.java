package com.anekasnack.stock.repository;

import com.anekasnack.stock.entity.StockMovement;
import com.anekasnack.stock.client.StockExportTotals;
import com.anekasnack.stock.client.StockMovementRef;
import com.anekasnack.stock.client.StockMovementType;
import com.anekasnack.stock.repository.projection.MovementTypeCount;
import com.anekasnack.stock.repository.projection.ProductQty;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

/** Ledger pergerakan stok (API_CONTRACT §5.2). Append-only. */
public interface StockMovementRepository extends JpaRepository<StockMovement, UUID> {

    /**
     * Total barang KELUAR ke outlet per produk sejak {@code since} — dasar rata-rata
     * jual pada forecast (API_CONTRACT §14.4).
     *
     * <p>{@code QUOTATION} = barang keluar ke outlet (jual langsung / konsinyasi).
     * {@code FOC} = barang gratis; tetap menghabiskan stok, jadi ikut dihitung sebagai
     * permintaan. {@code SWAP} sengaja TIDAK ikut: ia menukar barang, bukan menambah
     * permintaan baru.</p>
     */
    @Query("""
            select new com.anekasnack.stock.repository.projection.ProductQty(m.productId, sum(m.qty))
            from StockMovement m
            where m.productId in :productIds
              and m.movementType = com.anekasnack.stock.client.StockMovementType.OUT
              and m.refType in (com.anekasnack.stock.client.StockMovementRef.QUOTATION,
                                com.anekasnack.stock.client.StockMovementRef.FOC)
              and m.createdAt >= :since
            group by m.productId
            """)
    List<ProductQty> sumOutflowQtyByProduct(@Param("productIds") Collection<UUID> productIds,
                                            @Param("since") LocalDateTime since);

    /**
     * List berfilter (API_CONTRACT §5.2). {@code locationId} cocok bila
     * lokasi asal ATAU tujuan sama. Rentang tanggal pada created_at. Selaras
     * idx_stock_movements_ref & idx_stock_movements_product_loc_date.
     *
     * <p>{@code cast(:dateFrom as timestamp)} pada cek null WAJIB: parameter
     * timestamp null di {@code ? is null} membuat PostgreSQL gagal infer tipe
     * ("could not determine data type of parameter") — sekelas gotcha
     * lower(bytea); cast memberi tipe eksplisit. UUID/enum null aman tanpa cast.</p>
     */
    @Query("""
            select m from StockMovement m
            where (:productId is null or m.productId = :productId)
              and (:locationId is null or m.fromLocation.id = :locationId or m.toLocation.id = :locationId)
              and (:refType is null or m.refType = :refType)
              and (cast(:dateFrom as timestamp) is null or m.createdAt >= :dateFrom)
              and (cast(:dateTo as timestamp) is null or m.createdAt <= :dateTo)
            """)
    Page<StockMovement> search(@Param("productId") UUID productId,
                               @Param("locationId") UUID locationId,
                               @Param("refType") StockMovementRef refType,
                               @Param("dateFrom") LocalDateTime dateFrom,
                               @Param("dateTo") LocalDateTime dateTo,
                               Pageable pageable);

    /**
     * Cacah pergerakan per tipe pada rentang {@code [from, to)} — kartu "Pergerakan Hari
     * Ini" pada dashboard gudang (API_CONTRACT §14.2).
     *
     * <p>SATU query {@code group by}, bukan tiga {@code count} terpisah: tiga query bisa
     * jatuh pada tiga keadaan database berbeda dan melaporkan tiga angka yang tidak
     * pernah benar-benar berlaku bersamaan.</p>
     *
     * <p>Yang dihitung banyaknya BARIS, bukan {@code sum(qty)} — pertanyaannya seberapa
     * sibuk gudang, dan satu kiriman 500 bungkus bukan 500 kali kerja.</p>
     *
     * <p>Batas atas eksklusif agar pergerakan tepat tengah malam tidak terhitung di dua
     * hari sekaligus.</p>
     *
     * <p>Batasnya {@code LocalDateTime} berisi UTC, dan itu hanya benar selama JVM
     * berjalan di UTC — dijamin {@code UtcTimeZoneVerifier}. Parameter
     * {@code LocalDateTime} ditafsirkan di zona JVM saat di-bind, jadi di server WIB
     * "hari ini" bergeser 7 jam (terukur 11 Agu 2026, lihat
     * {@code InvoiceRepository.sumBetween}).</p>
     */
    @Query("""
            select new com.anekasnack.stock.repository.projection.MovementTypeCount(
                       m.movementType, count(m))
            from StockMovement m
            where m.createdAt >= :from and m.createdAt < :to
            group by m.movementType
            """)
    List<MovementTypeCount> countByTypeBetween(@Param("from") LocalDateTime from,
                                               @Param("to") LocalDateTime to);

    /**
     * Ledger mutasi pada {@code [from, to)} untuk ekspor Laporan Stok (UC-O-26 §19).
     *
     * <p><b>Terpisah dari {@link #search} walau saringannya mirip</b>, dan bedanya
     * menentukan: yang di sana menyaring {@code refType} (dipakai layar Mutasi), yang di
     * sini menyaring {@code movementType}; batas atasnya di sini EKSKLUSIF supaya dua
     * periode berurutan tidak menghitung ganda mutasi di perbatasan; dan urutannya MENAIK,
     * sebab berkas ledger dibaca dari awal periode dan saldo berjalan hanya masuk akal bila
     * barisnya menyusul urutan kejadian.</p>
     *
     * <p><b>{@code join fetch} kedua lokasi disengaja.</b> Baris ledger memajang asal DAN
     * tujuan; tanpa fetch, membacanya di dalam perulangan perakit berkas menerbitkan dua
     * query per baris — pada 50.000 baris itu 100.000 query untuk satu berkas.
     * {@code left join} karena keduanya memang boleh null: {@code IN} tak punya asal,
     * {@code OUT} tak punya tujuan.</p>
     *
     * <p>{@code cast(:from as timestamp)} pada cek null WAJIB dengan alasan yang sudah
     * dicatat di {@link #search}.</p>
     */
    @Query("""
            select m from StockMovement m
            left join fetch m.fromLocation
            left join fetch m.toLocation
            where m.createdAt >= :from
              and m.createdAt < :to
              and (:productId is null or m.productId = :productId)
              and (:locationId is null or m.fromLocation.id = :locationId or m.toLocation.id = :locationId)
              and (:movementType is null or m.movementType = :movementType)
              and (:userId is null or m.createdByUserId = :userId)
            order by m.createdAt asc
            """)
    List<StockMovement> searchForExport(@Param("from") LocalDateTime from,
                                        @Param("to") LocalDateTime to,
                                        @Param("productId") UUID productId,
                                        @Param("locationId") UUID locationId,
                                        @Param("movementType") StockMovementType movementType,
                                        @Param("userId") UUID userId,
                                        Pageable pageable);

    /**
     * Rekap {@link #searchForExport} atas SELURUH hasil saringan — bukan atas baris yang
     * terambil, yang dibatasi {@code maxRows}.
     *
     * <p><b>Keempat jenis dipisah, tidak dijumlahkan jadi satu angka bersih.</b> Masuk 100
     * dan keluar 100 menghasilkan nol, dan satu angka "0" pada periode yang justru paling
     * sibuk menyembunyikan tepat apa yang dicari pembacanya.</p>
     *
     * <p>Penyaringnya WAJIB tetap identik dengan {@link #searchForExport}; rekap yang
     * penyaringnya menyimpang dari daftarnya adalah cacat yang paling sulit terlihat.</p>
     */
    @Query("""
            select new com.anekasnack.stock.client.StockExportTotals(
                count(m),
                coalesce(sum(case when m.movementType = com.anekasnack.stock.client.StockMovementType.IN then m.qty else 0 end), 0L),
                coalesce(sum(case when m.movementType = com.anekasnack.stock.client.StockMovementType.OUT then m.qty else 0 end), 0L),
                coalesce(sum(case when m.movementType = com.anekasnack.stock.client.StockMovementType.ADJUSTMENT then m.qty else 0 end), 0L),
                coalesce(sum(case when m.movementType = com.anekasnack.stock.client.StockMovementType.TRANSFER then m.qty else 0 end), 0L))
            from StockMovement m
            where m.createdAt >= :from
              and m.createdAt < :to
              and (:productId is null or m.productId = :productId)
              and (:locationId is null or m.fromLocation.id = :locationId or m.toLocation.id = :locationId)
            """)
    StockExportTotals sumForExport(@Param("from") LocalDateTime from,
                                   @Param("to") LocalDateTime to,
                                   @Param("productId") UUID productId,
                                   @Param("locationId") UUID locationId);
}
