package com.anekasnack.master.repository;

import com.anekasnack.platform.testsupport.PostgresIT;
import com.anekasnack.master.entity.Category;
import com.anekasnack.master.entity.Outlet;
import com.anekasnack.master.entity.OutletStatus;
import com.anekasnack.master.entity.PriceCode;
import com.anekasnack.master.entity.PriceCodeItem;
import com.anekasnack.master.entity.Product;
import com.anekasnack.master.entity.Route;
import com.anekasnack.master.entity.RouteOutlet;
import com.anekasnack.trip.client.TripClient;
import com.anekasnack.sales.client.SalesReceivableClient;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Membuktikan query repository master terhadap PostgreSQL nyata + seed asli
 * V002. Fokus utama: kombinasi parameter NULL — regresi bug
 * {@code function lower(bytea) does not exist} yang lolos dari unit/slice
 * test dan baru tertangkap end-to-end.
 */
@Transactional
class MasterRepositoryIT extends PostgresIT {

    private static final Pageable PAGE = PageRequest.of(0, 20);

    @Autowired
    private CategoryRepository categoryRepository;
    @Autowired
    private ProductRepository productRepository;
    @Autowired
    private OutletRepository outletRepository;
    @Autowired
    private ProvinceRepository provinceRepository;
    @Autowired
    private PriceCodeRepository priceCodeRepository;
    @Autowired
    private PriceCodeItemRepository priceCodeItemRepository;
    @Autowired
    private RouteRepository routeRepository;
    @Autowired
    private RouteOutletRepository routeOutletRepository;

    /*
     * Bean `-Client` hidup di modul LAIN (trip), jadi konteks modul ini tidak bisa
     * merakitnya. IT ini hanya menguji query, tapi `@ComponentScan` tetap membuat
     * RouteServiceImpl yang membutuhkannya — di-mock supaya konteks bisa dimuat.
     * Perilakunya sendiri sudah diuji `RouteServiceTest`. Pola `SalesRepositoryIT`.
     */
    @MockitoBean
    private TripClient tripClient;
    @MockitoBean
    private SalesReceivableClient salesReceivableClient;

    private UUID provinceId(String name) {
        return provinceRepository.search("%" + name.toLowerCase() + "%", PAGE)
                .getContent().getFirst().getId();
    }

    private Outlet outletSumberRejeki() {
        return outletRepository.search(null, "%rejeki%", null, PAGE)
                .getContent().getFirst();
    }

    /**
     * Seed punya DUA rute (V006), jadi baris yang dimaksud disebut namanya — bukan
     * {@code findAll().getFirst()}, yang urutannya tak dijamin dan diam-diam menguji
     * rute yang salah begitu ada rute kedua.
     */
    private Route ruteAceh() {
        return routeRepository.findByNameIgnoreCase("Rute Aceh").orElseThrow();
    }

    /** Regresi lower(bytea): SEMUA filter null adalah kasus yang dulu meledak. */
    @Test
    void productSearchSemuaFilterNullMengembalikanSeluruhSeed() {
        assertThat(productRepository.search(null, null, null, PAGE).getTotalElements())
                .isEqualTo(3);
    }

    @Test
    void productSearchKombinasiFilterBekerja() {
        UUID keripikId = categoryRepository.findByNameIgnoreCase("keripik").orElseThrow().getId();

        assertThat(productRepository.search(null, "%sanjai%", null, PAGE).getContent())
                .extracting(Product::getSku).containsExactly("KSB-100G");
        assertThat(productRepository.search(keripikId, null, true, PAGE).getTotalElements())
                .isEqualTo(1);
        assertThat(productRepository.search(null, "%ksb%", null, PAGE).getTotalElements())
                .as("pattern juga match SKU")
                .isEqualTo(1);
    }

    /** Regresi lower(bytea) untuk query outlet. */
    @Test
    void outletSearchSemuaFilterNullMengembalikanSeluruhSeed() {
        assertThat(outletRepository.search(null, null, null, PAGE).getTotalElements())
                .isEqualTo(5);
    }

    @Test
    void outletSearchKombinasiFilterBekerja() {
        UUID acehId = provinceId("Aceh");

        assertThat(outletRepository.search(OutletStatus.ACTIVE, "%rejeki%", acehId, PAGE)
                .getContent()).extracting(Outlet::getName).containsExactly("Toko Sumber Rejeki");
        assertThat(outletRepository.search(null, null, acehId, PAGE).getTotalElements())
                .as("seed V002 menaruh dua outlet di Aceh")
                .isEqualTo(2);
        assertThat(outletRepository.search(OutletStatus.PENDING_APPROVAL, null, null, PAGE)
                .getTotalElements()).isZero();
    }

    /**
     * Provinsi kini master data (V001) — pencariannya dipakai dropdown, dan seed V002
     * mengisi seluruh 38 provinsi meski hanya tiga yang dipakai outlet.
     */
    @Test
    void provinceSearchMenyaringNamaDanSeluruhSeedTerpasang() {
        assertThat(provinceRepository.search(null, PAGE).getTotalElements()).isEqualTo(38);
        assertThat(provinceRepository.search("%sumatera%", PAGE).getTotalElements()).isEqualTo(3);
    }

    /** Regresi lower(bytea) untuk query price code (kode ATAU nama). */
    @Test
    void priceCodeSearchFilterNullMengembalikanSeluruhSeed() {
        assertThat(priceCodeRepository.search(null, PAGE).getTotalElements()).isEqualTo(2);
        assertThat(priceCodeRepository.search("%grosir%", PAGE).getContent())
                .extracting(PriceCode::getCode).containsExactly("A");
        assertThat(priceCodeRepository.search("%b%", PAGE).getContent())
                .as("pattern juga match kode, bukan hanya nama")
                .extracting(PriceCode::getCode).contains("B");
    }

    /**
     * Isi price code seed SENGAJA tidak lengkap — dua dari tiga produk per code.
     * Sisanya memakai base_price, dan justru jalur itu yang paling mudah luput diuji.
     */
    @Test
    void priceCodeItemsSeedHanyaSebagianProduk() {
        UUID grosirId = priceCodeRepository.findByCodeIgnoreCase("A").orElseThrow().getId();

        assertThat(priceCodeItemRepository.findByPriceCodeId(grosirId))
                .extracting(item -> item.getProduct().getSku())
                .containsExactlyInAnyOrder("KSB-100G", "KKL-100G");
        assertThat(productRepository.search(null, null, null, PAGE).getTotalElements())
                .as("produk aktif ada 3 — satu di antaranya memang tanpa harga khusus")
                .isEqualTo(3);
    }

    /** Satu produk boleh muncul di beberapa price code dengan harga berbeda. */
    @Test
    void priceCodeItemsPerProdukLintasCode() {
        UUID karakId = productRepository.search(null, "%kkl%", null, PAGE)
                .getContent().getFirst().getId();

        List<PriceCodeItem> items = priceCodeItemRepository.findByProductId(karakId);

        assertThat(items).hasSize(2)
                .extracting(item -> item.getPriceCode().getCode() + "=" + item.getPrice())
                .containsExactlyInAnyOrder("A=9000", "B=11500");
    }

    /**
     * Angka agregat daftar price code dihitung DB dalam satu query, bukan per baris.
     * Seed menaruh dua outlet di A, dua di B, dan satu SENGAJA tanpa code.
     */
    @Test
    void outletCountPerPriceCodeDihitungSatuQuery() {
        List<UUID> ids = priceCodeRepository.search(null, PAGE).getContent()
                .stream().map(PriceCode::getId).toList();

        assertThat(outletRepository.countByPriceCodeIds(ids))
                .extracting(IdCount::total).containsExactlyInAnyOrder(2L, 2L);
        assertThat(outletRepository.search(null, null, null, PAGE).getTotalElements())
                .as("outlet tanpa price code tetap muncul — left join fetch, bukan inner")
                .isEqualTo(5);
    }

    /** Guard hapus price code: yang masih dipakai outlet ditolak service, bukan diputus DB. */
    @Test
    void existsByPriceCodeIdMembedakanCodeYangDipakaiDanYangKosong() {
        UUID grosirId = priceCodeRepository.findByCodeIgnoreCase("A").orElseThrow().getId();
        PriceCode kosong = new PriceCode();
        kosong.setCode("C");
        kosong.setName("Harga Promo");
        UUID kosongId = priceCodeRepository.saveAndFlush(kosong).getId();

        assertThat(outletRepository.existsByPriceCodeId(grosirId)).isTrue();
        assertThat(outletRepository.existsByPriceCodeId(kosongId)).isFalse();
    }

    @Test
    void outletSoftDeleteTidakMenghilangkanPriceCodeNya() {
        Outlet sumber = outletSumberRejeki();
        UUID priceCodeId = sumber.getPriceCode().getId();
        outletRepository.delete(sumber);

        assertThat(outletRepository.search(null, null, null, PAGE).getTotalElements())
                .as("@SQLDelete + @SQLRestriction bekerja di skema nyata")
                .isEqualTo(4);
        assertThat(priceCodeRepository.findById(priceCodeId))
                .as("menghapus outlet tidak ikut menghapus daftar harganya")
                .isPresent();
    }

    /**
     * "Outlet ini masuk rute mana, urutan ke berapa" — disaring di SERVER. Versi klien
     * (tarik semua rute lalu filter) akan melewatkan rute yang kebetulan tidak termuat
     * di halaman pertama, dan kartunya diam-diam berbunyi "tidak masuk rute".
     */
    @Test
    void routeSearchByOutletMenyaringDiServer() {
        Outlet sumber = outletSumberRejeki();

        assertThat(routeRepository.findByOutletId(sumber.getId(), PAGE).getContent())
                .extracting(Route::getName).containsExactly("Rute Aceh");
        assertThat(routeRepository.findByOutletId(UUID.randomUUID(), PAGE).getTotalElements())
                .as("outlet yang tak masuk rute mana pun menghasilkan halaman kosong")
                .isZero();
    }

    @Test
    void routeOutletsTerurutSesuaiSequenceDenganOutletTerFetch() {
        List<RouteOutlet> susunan = routeOutletRepository
                .findByRouteIdInOrderBySequenceOrder(List.of(ruteAceh().getId()));

        assertThat(susunan).extracting(RouteOutlet::getSequenceOrder)
                .containsExactly(1, 2, 3, 4, 5);
        assertThat(susunan.getFirst().getOutlet().getName()).isEqualTo("Toko Sumber Rejeki");
    }

    /** Regresi lower(bytea): search null adalah kasus yang dulu meledak di query lain. */
    @Test
    void routeSearchMenyaringNamaDanNullBerartiSeluruhRute() {
        assertThat(routeRepository.search(null, PAGE).getTotalElements())
                .as("seed punya dua rute (V006)")
                .isEqualTo(2);
        assertThat(routeRepository.search("%aceh%", PAGE).getContent())
                .extracting(Route::getName).containsExactly("Rute Aceh");
        assertThat(routeRepository.search("%tidak ada%", PAGE).getTotalElements()).isZero();
    }

    /** Nama unik antar baris AKTIF — partial unique index uq_routes_name_active (V005). */
    @Test
    void namaRuteDicariCaseInsensitiveHanyaBarisAktif() {
        assertThat(routeRepository.findByNameIgnoreCase("RUTE ACEH")).isPresent();

        routeRepository.delete(ruteAceh());

        assertThat(routeRepository.findByNameIgnoreCase("Rute Aceh"))
                .as("rute ter-soft-delete tak lagi menghalangi pemakaian namanya")
                .isEmpty();
    }

    @Test
    void softDeleteRouteTerbuktiDiSkemaNyata() {
        routeRepository.delete(ruteAceh());

        // Yang dihapus hilang, saudaranya TIDAK — seed memang punya dua rute (V006),
        // dan `isEmpty()` di sini dulu hanya kebetulan benar saat rutenya cuma satu.
        assertThat(routeRepository.findAll()).extracting(Route::getName)
                .containsExactly("Rute Sumbar");
    }

    @Test
    void kategoriDicariCaseInsensitiveHanyaBarisAktif() {
        assertThat(categoryRepository.findByNameIgnoreCase("KERIPIK")).isPresent();

        Category keripik = categoryRepository.findByNameIgnoreCase("keripik").orElseThrow();
        // Hapus produk pemakainya dulu agar fokus ke perilaku soft-delete kategori.
        productRepository.deleteAll(
                productRepository.search(keripik.getId(), null, null, PAGE).getContent());
        categoryRepository.delete(keripik);

        assertThat(categoryRepository.findByNameIgnoreCase("keripik")).isEmpty();
    }
}
