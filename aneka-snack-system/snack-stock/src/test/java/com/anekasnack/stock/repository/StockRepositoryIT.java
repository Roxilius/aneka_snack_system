package com.anekasnack.stock.repository;

import com.anekasnack.master.client.ProductClient;
import com.anekasnack.platform.client.DocumentNumberClient;
import com.anekasnack.platform.testsupport.PostgresIT;
import com.anekasnack.stock.client.StockCondition;
import com.anekasnack.stock.entity.OpnameStatus;
import com.anekasnack.stock.entity.StockBalance;
import com.anekasnack.stock.entity.StockLocation;
import com.anekasnack.stock.entity.StockLocationType;
import com.anekasnack.stock.entity.StockOpname;
import com.anekasnack.stock.entity.StockOpnameItem;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * IT PostgreSQL nyata (pola MasterRepositoryIT): membuktikan upsert saldo +
 * SELECT FOR UPDATE, kolom generated discrepancy, dan CHECK qty >= 0 di skema
 * asli dengan data seed V002 (tanpa fixture).
 */
@Transactional
class StockRepositoryIT extends PostgresIT {

    @Autowired
    private StockLocationRepository locationRepository;
    @Autowired
    private StockBalanceRepository balanceRepository;
    @Autowired
    private StockOpnameRepository opnameRepository;
    @Autowired
    private StockOpnameItemRepository itemRepository;
    @Autowired
    private ProductionBatchRepository batchRepository;
    @Autowired
    private StockMovementRepository movementRepository;
    @Autowired
    private EntityManager em;

    private static final org.springframework.data.domain.Pageable PAGE =
            org.springframework.data.domain.PageRequest.of(0, 20);

    // Impl-nya ada di modul lain (master/platform), tak di classpath test stock —
    // di-mock agar konteks boot; repository test ini tak memakainya.
    @MockitoBean
    private ProductClient productClient;
    @MockitoBean
    private DocumentNumberClient documentNumberClient;

    private StockLocation warehouse() {
        return locationRepository.findAll().stream()
                .filter(l -> l.getType() == StockLocationType.WAREHOUSE)
                .findFirst().orElseThrow();
    }

    private UUID seedProductId() {
        return (UUID) em.createNativeQuery("select id from master.products where sku = 'KSB-100G'")
                .getSingleResult();
    }

    private UUID seedUserId() {
        return (UUID) em.createNativeQuery("select id from auth.users where email = 'warehouse@anekasnack.com'")
                .getSingleResult();
    }

    private StockBalance newBalance(UUID productId, StockLocation location, int qty) {
        StockBalance b = new StockBalance();
        b.setProductId(productId);
        b.setLocation(location);
        b.setCondition(StockCondition.GOOD);
        b.setQty(qty);
        return b;
    }

    @Test
    void upsertSaldoLewatFindForUpdateBerhasilDiSkemaNyata() {
        UUID productId = seedProductId();
        StockLocation wh = warehouse();
        balanceRepository.saveAndFlush(newBalance(productId, wh, 100));

        StockBalance locked = balanceRepository
                .findForUpdate(productId, wh.getId(), StockCondition.GOOD).orElseThrow();
        locked.setQty(locked.getQty() + 50);
        balanceRepository.saveAndFlush(locked);

        assertThat(balanceRepository.findForUpdate(productId, wh.getId(), StockCondition.GOOD))
                .get().extracting(StockBalance::getQty).isEqualTo(150);
    }

    @Test
    void kolomGeneratedDiscrepancyDihitungDb() {
        StockOpname opname = new StockOpname();
        opname.setDocNo("OP-TEST-000001");
        opname.setLocation(warehouse());
        opname.setStatus(OpnameStatus.DRAFT);
        opname.setCreatedByUserId(seedUserId());
        // WAJIB: DEFAULT 'Asia/Jakarta' di DDL hanya menolong baris seed/SQL polos.
        // Hibernate selalu menyertakan kolomnya saat INSERT, jadi entity yang lupa
        // mengisi tetap mengirim NULL dan ditolak NOT NULL — itu memang yang diinginkan.
        opname.setCreatedTz("Asia/Jakarta");
        StockOpname saved = opnameRepository.saveAndFlush(opname);

        StockOpnameItem item = new StockOpnameItem();
        item.setOpname(saved);
        item.setProductId(seedProductId());
        item.setCondition(StockCondition.GOOD);
        item.setSystemQty(100);
        item.setActualQty(80);
        StockOpnameItem savedItem = itemRepository.saveAndFlush(item);

        // Kolom generated dibaca ulang dari DB (bukan dihitung entity).
        em.refresh(savedItem);
        assertThat(savedItem.getDiscrepancy()).isEqualTo(-20);
    }

    /** Regresi: parameter tanggal null di {@code ? is null} pernah meledak
     *  "could not determine data type of parameter" tanpa cast eksplisit. */
    @Test
    void movementSearchSemuaFilterNullTidakMeledak() {
        assertThat(movementRepository.search(null, null, null, null, null, PAGE).getTotalElements())
                .isGreaterThanOrEqualTo(0);
    }

    @Test
    void batchSearchSemuaFilterNullTidakMeledak() {
        assertThat(batchRepository.search(null, null, null, PAGE).getTotalElements())
                .isGreaterThanOrEqualTo(0);
    }

    @Test
    void checkQtyNonNegativeMenolakSaldoNegatif() {
        StockBalance negative = newBalance(seedProductId(), warehouse(), -5);

        assertThatThrownBy(() -> balanceRepository.saveAndFlush(negative))
                .isInstanceOf(DataIntegrityViolationException.class);
    }
}
