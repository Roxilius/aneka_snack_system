package com.anekasnack.sales.repository;

import com.anekasnack.auth.client.UserClient;
import com.anekasnack.master.client.OutletClient;
import com.anekasnack.master.client.ProductClient;
import com.anekasnack.platform.testsupport.PostgresIT;
import com.anekasnack.sales.entity.Activity;
import com.anekasnack.sales.entity.ActivityKind;
import com.anekasnack.sales.entity.ActivityStatus;
import com.anekasnack.sales.entity.Invoice;
import com.anekasnack.sales.entity.InvoiceStatus;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.EnumSet;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Membuktikan query sisi baca modul penjualan terhadap PostgreSQL nyata + seed asli
 * V002 §9.10.
 *
 * <p>Fokus utamanya {@link ReceivableRepository#summarize}: query itu native dan memakai
 * {@code FILTER}, {@code BOOL_OR}, serta {@code GREATEST} yang tidak punya padanan di
 * JPQL — tidak ada satu pun unit test yang bisa membuktikannya benar. Dulu aturan ini
 * hidup di VIEW (V004); memindahkannya ke repository berarti IT inilah yang menjadi
 * penjaganya.</p>
 */
@Transactional
class SalesRepositoryIT extends PostgresIT {

    private static final Pageable PAGE = PageRequest.of(0, 20);

    @Autowired
    private InvoiceRepository invoiceRepository;
    @Autowired
    private ActivityRepository activityRepository;
    @Autowired
    private ActivityPhotoRepository photoRepository;
    @Autowired
    private ReceivableRepository receivableRepository;

    @PersistenceContext
    private EntityManager em;

    /*
     * Bean `-Client` hidup di modul LAIN (master & auth), jadi konteks modul ini tidak
     * bisa merakitnya. IT ini hanya menguji query, tapi `@ComponentScan` tetap membuat
     * service yang membutuhkannya — di-mock supaya konteks bisa dimuat. Perilakunya
     * sendiri sudah diuji `SalesQueryServiceTest`.
     */
    @MockitoBean
    private OutletClient outletClient;
    @MockitoBean
    private ProductClient productClient;
    @MockitoBean
    private UserClient userClient;

    /** Seed memakai nama outlet sebagai kunci baca — id-nya digenerate. */
    private UUID outletId(String name) {
        return (UUID) em
                .createNativeQuery("select id from master.outlets where name = :name")
                .setParameter("name", name)
                .getSingleResult();
    }

    /** Trip seed satu-satunya (V010) — dipakai activity walk-in yang dibuat test. */
    private UUID tripId() {
        return (UUID) em.createNativeQuery("select id from trip.trips limit 1").getSingleResult();
    }

    private UUID salesUserId() {
        return (UUID) em
                .createNativeQuery("select id from auth.users where email = :email")
                .setParameter("email", "sales@anekasnack.com")
                .getSingleResult();
    }

    /**
     * Tagihan tertua lewat 30 hari → OVERDUE. Ini aturan bisnis yang paling mudah
     * salah dan paling mahal bila salah: owner menagih outlet yang sebenarnya belum
     * jatuh tempo, atau membiarkan yang sudah lama menunggak.
     */
    @Test
    void summarizeOutletMenunggakMemberiStatusOverdue() {
        ReceivableSummary summary = receivableRepository.summarize(outletId("Toko Sumber Rejeki"));

        // 1 invoice berjalan: PARTIAL sisa 200.000. Dua lainnya sudah dilunasi kuitansi
        // seed (OR-…-900001 & OR-…-900002), jadi keduanya keluar dari hitungan berjalan.
        assertThat(summary.getOutstandingInvoiceCount()).isEqualTo(1);
        assertThat(summary.getOutstandingAmount()).isEqualTo(200_000L);
        assertThat(summary.getOldestDueDate()).isBefore(LocalDate.now().minusDays(30));
        assertThat(summary.getStatus()).isEqualTo("OVERDUE");
    }

    /** Belum jatuh tempo → PENDING, bukan OVERDUE. */
    @Test
    void summarizeOutletBelumJatuhTempoMemberiStatusPending() {
        ReceivableSummary summary = receivableRepository.summarize(outletId("Toko Berkah Jaya"));

        // Dua UNPAID (135.000 & 92.000), keduanya belum jatuh tempo.
        assertThat(summary.getOutstandingInvoiceCount()).isEqualTo(2);
        assertThat(summary.getOutstandingAmount()).isEqualTo(227_000L);
        assertThat(summary.getStatus()).isEqualTo("PENDING");
    }

    /** Seluruh invoice lunas → PAID, dan tagihan tertua kosong. */
    @Test
    void summarizeOutletLunasMemberiStatusPaid() {
        ReceivableSummary summary = receivableRepository.summarize(outletId("Kedai Uni Ros"));

        assertThat(summary.getOutstandingInvoiceCount()).isZero();
        assertThat(summary.getOutstandingAmount()).isZero();
        assertThat(summary.getOldestDueDate()).isNull();
        assertThat(summary.getStatus()).isEqualTo("PAID");
    }

    /**
     * Outlet tanpa satu pun invoice tetap terbaca sebagai baris ber-nol, bukan hilang.
     * Dulu kasus ini diuji lewat outlet yang HANYA punya saldo kredit; saldo kredit
     * dicabut 14 Agu 2026 (V011 §3.9), tetapi yang dijaganya tetap berlaku — query
     * agregat tanpa GROUP BY harus membalas satu baris untuk outlet mana pun.
     */
    @Test
    void summarizeOutletTanpaInvoiceTetapTerbaca() {
        ReceivableSummary summary = receivableRepository.summarize(outletId("Toko Harapan Baru"));

        assertThat(summary).isNotNull();
        assertThat(summary.getOutstandingInvoiceCount()).isZero();
        assertThat(summary.getOutstandingAmount()).isZero();
        assertThat(summary.getStatus()).isEqualTo("PAID");
    }

    /**
     * Outlet tanpa invoice DAN tanpa saldo kredit tetap mengembalikan SATU baris
     * ber-nol — agregat tanpa GROUP BY. Kalau ini pernah berubah jadi nol baris,
     * halaman detail outlet baru akan meledak persis pada outlet yang paling sepi.
     */
    @Test
    void summarizeOutletTanpaTransaksiTetapMengembalikanSatuBaris() {
        ReceivableSummary summary = receivableRepository.summarize(outletId("Kedai Minang Saiyo"));

        assertThat(summary).isNotNull();
        assertThat(summary.getOutstandingAmount()).isZero();
        assertThat(summary.getStatus()).isEqualTo("PAID");
    }

    /** VOID tidak pernah ada di seed, tapi jendela 30 hari-nya nyata dan harus benar. */
    @Test
    void sumSinceHanyaMenghitungInvoiceDalamJendelaWaktu() {
        UUID outletId = outletId("Toko Sumber Rejeki");

        SalesTotal tigaPuluhHari = invoiceRepository.sumSince(outletId, LocalDateTime.now().minusDays(30));
        SalesTotal seratusHari = invoiceRepository.sumSince(outletId, LocalDateTime.now().minusDays(100));

        // Dalam 30 hari: satu invoice, terbit 20 hari lalu (66.000).
        assertThat(tigaPuluhHari.invoiceCount()).isEqualTo(1);
        assertThat(tigaPuluhHari.totalAmount()).isEqualTo(66_000L);
        // Dalam 100 hari: ketiga invoice outlet ini (310.000 + 300.000 + 66.000).
        assertThat(seratusHari.invoiceCount()).isEqualTo(3);
        assertThat(seratusHari.totalAmount()).isEqualTo(676_000L);
    }

    @Test
    void findByOutletIdMengurutkanInvoiceTerbaruDulu() {
        // Seluruh status: `search` menuntut koleksi terisi — `in ()` kosong bukan SQL
        // yang sah, jadi "tanpa saringan" dinyatakan sebagai daftar penuh (§8.4).
        List<Invoice> invoices = invoiceRepository
                .search(outletId("Toko Sumber Rejeki"), null, null,
                        EnumSet.allOf(InvoiceStatus.class), PAGE)
                .getContent();

        assertThat(invoices).hasSize(3);
        assertThat(invoices).isSortedAccordingTo(
                (a, b) -> b.getIssuedAt().compareTo(a.getIssuedAt()));
    }

    /**
     * Kunjungan DIBATALKAN ikut terbaca — itu kejadian lapangan, bukan baris rusak.
     *
     * Outletnya Toko Berkah Jaya sejak seed diperbaiki 14 Agu 2026: ia punya SEPASANG
     * kunjungan di hari yang sama — satu dibatalkan karena sales salah pilih outlet saat
     * check-in, lalu diulang dengan benar. Kedua-duanya harus terbaca; menyaring yang
     * dibatalkan akan menyembunyikan alasan kunjungan itu tampak ganda.
     */
    @Test
    void findActivitiesTermasukYangDibatalkan() {
        List<Activity> activities = activityRepository
                .search(outletId("Toko Berkah Jaya"), null, null, null, PAGE).getContent();

        assertThat(activities).hasSize(3);
        assertThat(activities).filteredOn(a -> a.getStatus().name().equals("CANCELED"))
                .singleElement()
                .satisfies(a -> assertThat(a.getCancelReason())
                        .isEqualTo("Salah pilih outlet saat check-in"));
    }

    @Test
    void fotoDiambilSehalamanSekaligusLewatIn() {
        List<UUID> activityIds = activityRepository
                .search(outletId("Toko Sumber Rejeki"), null, null, null, PAGE).getContent()
                .stream().map(Activity::getId).toList();

        assertThat(photoRepository.findByActivityIdIn(activityIds)).hasSize(2);
    }

    /**
     * Walk-in TERBACA saat outletId tidak disebut — dijalankan ke Postgres asli karena
     * inilah tepatnya yang tak bisa dibuktikan dengan mock: aturan `NULL = ?` selalu
     * unknown adalah perilaku SQL, bukan perilaku Java. Predikat lama
     * (`a.outletId = :outletId`) menjadikan seluruh penjualan walk-in tak terjangkau
     * endpoint mana pun, dan tak ada satu pun test yang gagal karenanya.
     */
    @Test
    void searchTanpaOutletIdMenjangkauWalkInYangOutletIdNyaNULL() {
        Activity walkIn = new Activity();
        walkIn.setTripId(tripId());
        walkIn.setKind(ActivityKind.WALK_IN);
        walkIn.setOutletId(null);
        walkIn.setSalesUserId(salesUserId());
        walkIn.setStatus(ActivityStatus.COMPLETED);
        walkIn.setCheckInAt(LocalDateTime.now());
        walkIn.setCreatedTz("Asia/Makassar");
        activityRepository.saveAndFlush(walkIn);

        assertThat(activityRepository.search(null, tripId(), null, null, PAGE).getContent())
                .extracting(Activity::getId).contains(walkIn.getId());

        // Dan ia tetap TIDAK muncul saat sebuah outlet disebut — filternya masih menyaring.
        assertThat(activityRepository.search(outletId("Kedai Uni Ros"), null, null, null, PAGE)
                .getContent()).extracting(Activity::getId).doesNotContain(walkIn.getId());
    }

    /** Filter status menyaring di SQL, bukan setelah halaman terbentuk. */
    @Test
    void searchMenyaringStatusDiQueryBukanDiMemori() {
        assertThat(activityRepository.search(null, tripId(), null, ActivityStatus.CANCELED, PAGE).getContent())
                .isNotEmpty()
                .allSatisfy(a -> assertThat(a.getStatus()).isEqualTo(ActivityStatus.CANCELED));
    }
}
