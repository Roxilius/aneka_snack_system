package com.anekasnack.stock.repository;

import com.anekasnack.master.client.ProductClient;
import com.anekasnack.platform.client.DocumentNumberClient;
import com.anekasnack.platform.testsupport.PostgresIT;
import com.anekasnack.stock.client.StockCondition;
import com.anekasnack.stock.entity.StockLocation;
import com.anekasnack.stock.client.StockLocationType;
import com.anekasnack.stock.client.StockMovementRef;
import com.anekasnack.stock.client.StockMovementType;
import com.anekasnack.stock.repository.projection.MovementTypeCount;
import com.anekasnack.stock.repository.projection.ProductQty;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Membuktikan query agregat dashboard gudang terhadap PostgreSQL nyata.
 *
 * <p>Pelengkap {@code SalesDashboardRepositoryIT}: unit test dashboard me-mock seluruh
 * client, jadi tidak satu pun SQL di sini pernah dijalankan sampai kelas ini ada.
 * Yang dikunci: {@code group by movement_type} yang menopang kartu "Pergerakan Hari Ini",
 * dan batasan lokasi WAREHOUSE + kondisi GOOD yang menentukan nilai persediaan.</p>
 *
 * <p>Jendelanya dipasang di tahun 2020 supaya seed (yang tanggalnya relatif terhadap
 * {@code CURRENT_DATE}) tidak pernah ikut terhitung — alasan yang sama dengan
 * {@code SalesDashboardRepositoryIT}.</p>
 */
@Transactional
class StockDashboardRepositoryIT extends PostgresIT {

    private static final LocalDateTime HARI_MULAI = LocalDateTime.of(2020, 8, 9, 17, 0);
    private static final LocalDateTime HARI_SELESAI = LocalDateTime.of(2020, 8, 10, 17, 0);

    @Autowired
    private StockMovementRepository movementRepository;
    @Autowired
    private StockBalanceRepository balanceRepository;
    @Autowired
    private StockLocationRepository locationRepository;
    @Autowired
    private EntityManager em;

    @MockitoBean
    private ProductClient productClient;
    @MockitoBean
    private DocumentNumberClient documentNumberClient;

    @Test
    @DisplayName("pergerakan dipecah per tipe; TRANSFER tidak ikut ketiga angka kartu")
    void pergerakanDipecahPerTipe() {
        UUID produk = produkId();
        UUID gudang = gudangId();
        simpanMovement(produk, gudang, StockMovementType.IN, LocalDateTime.of(2020, 8, 10, 3, 0));
        simpanMovement(produk, gudang, StockMovementType.IN, LocalDateTime.of(2020, 8, 10, 4, 0));
        simpanMovement(produk, gudang, StockMovementType.OUT, LocalDateTime.of(2020, 8, 10, 5, 0));
        simpanMovement(produk, gudang, StockMovementType.TRANSFER, LocalDateTime.of(2020, 8, 10, 6, 0));
        em.flush();

        Map<StockMovementType, Long> hasil = hitung();

        assertThat(hasil).containsEntry(StockMovementType.IN, 2L)
                .containsEntry(StockMovementType.OUT, 1L);
        // ADJUSTMENT tidak punya baris → ABSEN dari hasil, bukan 0. Pemanggil yang
        // menerjemahkannya jadi nol (lihat StockDashboardClientImpl).
        assertThat(hasil).doesNotContainKey(StockMovementType.ADJUSTMENT);
    }

    @Test
    @DisplayName("yang dihitung banyaknya KEJADIAN, bukan jumlah barang")
    void yangDihitungKejadianBukanQty() {
        UUID produk = produkId();
        UUID gudang = gudangId();
        // Satu kiriman 500 bungkus tetap satu kali kerja gudang.
        simpanMovement(produk, gudang, StockMovementType.IN, LocalDateTime.of(2020, 8, 10, 3, 0), 500);
        em.flush();

        assertThat(hitung()).containsEntry(StockMovementType.IN, 1L);
    }

    @Test
    @DisplayName("pergerakan di luar jendela tidak terhitung; batas atas eksklusif")
    void luarJendelaTidakTerhitung() {
        UUID produk = produkId();
        UUID gudang = gudangId();
        simpanMovement(produk, gudang, StockMovementType.IN, HARI_MULAI.minusSeconds(1));
        simpanMovement(produk, gudang, StockMovementType.IN, HARI_SELESAI);
        simpanMovement(produk, gudang, StockMovementType.IN, HARI_MULAI);
        em.flush();

        assertThat(hitung()).containsEntry(StockMovementType.IN, 1L);
    }

    /**
     * Nilai persediaan hanya boleh menghitung barang GOOD di lokasi WAREHOUSE. Stok
     * rusak bukan persediaan yang bisa diuangkan, dan stok yang sudah di van sedang
     * dalam perjalanan menjadi penjualan — keduanya membuat nilai gudang terbaca lebih
     * besar dari yang benar-benar ada di rak.
     */
    @Test
    @DisplayName("qty gudang hanya GOOD dan hanya lokasi WAREHOUSE")
    void qtyGudangHanyaGoodDanWarehouse() {
        UUID produk = produkId();
        UUID gudang = gudangId();
        UUID van = lokasiId(StockLocationType.VAN);
        simpanSaldo(produk, gudang, StockCondition.GOOD, 100);
        simpanSaldo(produk, gudang, StockCondition.SPOILED, 40);
        simpanSaldo(produk, van, StockCondition.GOOD, 25);
        em.flush();
        em.clear();

        Map<UUID, Long> hasil = balanceRepository.sumGoodQtyPerProductInWarehouse().stream()
                .collect(Collectors.toMap(ProductQty::productId, ProductQty::qty));

        assertThat(hasil).containsEntry(produk, 100L);
    }

    // ── perkakas ─────────────────────────────────────────────────────────────

    private Map<StockMovementType, Long> hitung() {
        List<MovementTypeCount> rows = movementRepository.countByTypeBetween(HARI_MULAI, HARI_SELESAI);
        return rows.stream().collect(
                Collectors.toMap(MovementTypeCount::movementType, MovementTypeCount::total));
    }

    private void simpanMovement(UUID produk, UUID lokasi, StockMovementType tipe,
                                LocalDateTime createdAtUtc) {
        simpanMovement(produk, lokasi, tipe, createdAtUtc, 10);
    }

    /**
     * Native insert: {@code created_at} entity dikelola {@code @CreationTimestamp}
     * sehingga tidak bisa ditetapkan lewat {@code save} — padahal justru waktunya yang
     * diuji di sini.
     */
    private void simpanMovement(UUID produk, UUID lokasi, StockMovementType tipe,
                                LocalDateTime createdAtUtc, int qty) {
        em.createNativeQuery("""
                insert into stock.stock_movements
                    (product_id, to_location_id, qty, condition, movement_type, ref_type,
                     created_by_user_id, created_at)
                values
                    (:produk, :lokasi, :qty, 'GOOD', :tipe, :ref,
                     (select id from auth.users limit 1), :createdAt)
                """)
                .setParameter("produk", produk)
                .setParameter("lokasi", lokasi)
                .setParameter("qty", qty)
                .setParameter("tipe", tipe.name())
                .setParameter("ref", StockMovementRef.MANUAL.name())
                .setParameter("createdAt", createdAtUtc)
                .executeUpdate();
    }

    private void simpanSaldo(UUID produk, UUID lokasi, StockCondition kondisi, int qty) {
        em.createNativeQuery("""
                insert into stock.stock_balances (product_id, location_id, condition, qty)
                values (:produk, :lokasi, :kondisi, :qty)
                on conflict (product_id, location_id, condition) do update set qty = :qty
                """)
                .setParameter("produk", produk)
                .setParameter("lokasi", lokasi)
                .setParameter("kondisi", kondisi.name())
                .setParameter("qty", qty)
                .executeUpdate();
    }

    private UUID produkId() {
        return (UUID) em.createNativeQuery("select id from master.products limit 1")
                .getSingleResult();
    }

    private UUID gudangId() {
        return lokasiId(StockLocationType.WAREHOUSE);
    }

    private UUID lokasiId(StockLocationType tipe) {
        return locationRepository.findAll().stream()
                .filter(l -> l.getType() == tipe)
                .map(StockLocation::getId)
                .findFirst()
                .orElseThrow(() -> new IllegalStateException("Seed tidak punya lokasi " + tipe));
    }
}
