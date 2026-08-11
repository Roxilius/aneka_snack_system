package com.anekasnack.sales.repository;

import com.anekasnack.auth.client.UserClient;
import com.anekasnack.master.client.OutletClient;
import com.anekasnack.master.client.ProductClient;
import com.anekasnack.platform.testsupport.PostgresIT;
import com.anekasnack.sales.entity.Invoice;
import com.anekasnack.sales.entity.InvoiceStatus;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.PageRequest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Membuktikan query agregat dashboard terhadap PostgreSQL nyata.
 *
 * <p><b>Kenapa IT ini ada.</b> Seluruh angka dashboard sudah punya unit test, tapi semua
 * client-nya di-mock — tidak satu pun SQL benar-benar dijalankan. Akibatnya cacat nyata
 * lolos dari 53 test yang hijau (11 Agu 2026): batas periode meleset sebesar offset zona
 * server, dan invoice 31 Juli ikut terhitung sebagai penjualan Agustus. Kelas ini
 * mengunci justru kasus itu, plus dua query yang tidak punya padanan di JPQL
 * ({@code AT TIME ZONE} pada tren, {@code GREATEST} per-outlet pada piutang).</p>
 *
 * <p>Rentang waktunya sengaja dibuat sendiri di sini alih-alih memakai seed: seed
 * memakai tanggal RELATIF terhadap {@code CURRENT_DATE}, sedangkan yang diuji di sini
 * justru perilaku di perbatasan tengah malam — yang hanya bisa ditulis dengan tanggal
 * tetap.</p>
 *
 * <p><b>Jendelanya dipasang di tahun 2020</b>, jauh dari mana pun seed bisa mendarat.
 * Awalnya memakai bulan berjalan dan seluruh assert-nya salah karena invoice seed ikut
 * terjumlah — angka yang "hampir benar" seperti itu justru paling menyesatkan. Indonesia
 * tidak mengenal DST, jadi offset +7 di 2020 sama persis dengan hari ini dan perilaku
 * perbatasan yang diuji tetap mewakili.</p>
 */
@Transactional
class SalesDashboardRepositoryIT extends PostgresIT {

    /** 1 Agustus 2020 00:00 WIB, dinyatakan sebagai jam dinding UTC. */
    private static final LocalDateTime AGUSTUS_MULAI = LocalDateTime.of(2020, 7, 31, 17, 0);
    /** 1 September 2020 00:00 WIB. */
    private static final LocalDateTime AGUSTUS_SELESAI = LocalDateTime.of(2020, 8, 31, 17, 0);

    @Autowired
    private InvoiceRepository invoiceRepository;
    @Autowired
    private InvoiceItemRepository invoiceItemRepository;
    @Autowired
    private ReceivableRepository receivableRepository;
    @Autowired
    private ReceiptRepository receiptRepository;

    @PersistenceContext
    private EntityManager em;

    @MockitoBean
    private OutletClient outletClient;
    @MockitoBean
    private ProductClient productClient;
    @MockitoBean
    private UserClient userClient;

    /**
     * INI kasus yang dulu lolos. Invoice terbit 31 Juli pukul 23.30 WIB — masih Juli bagi
     * ownernya — tapi jam UTC-nya 16.30, hanya 30 menit sebelum awal Agustus WIB. Batas
     * yang meleset sedikit saja akan menariknya masuk ke total Agustus.
     */
    @Test
    @DisplayName("invoice 31 Juli malam WIB TIDAK ikut total Agustus")
    void invoiceAkhirJuliTidakMasukAgustus() {
        simpanInvoice("IT-JULI-01", LocalDateTime.of(2020, 7, 31, 16, 30), 500_000L);
        simpanInvoice("IT-AGST-01", LocalDateTime.of(2020, 7, 31, 17, 30), 300_000L);
        em.flush();

        SalesTotal total = invoiceRepository.sumBetween(AGUSTUS_MULAI, AGUSTUS_SELESAI);

        assertThat(total.totalAmount()).isEqualTo(300_000L);
        assertThat(total.invoiceCount()).isEqualTo(1L);
    }

    @Test
    @DisplayName("batas bawah inklusif, batas atas eksklusif — perbatasan tidak dihitung dua kali")
    void perbatasanTidakDihitungGanda() {
        simpanInvoice("IT-BATAS-1", AGUSTUS_MULAI, 100_000L);      // tepat di batas bawah
        simpanInvoice("IT-BATAS-2", AGUSTUS_SELESAI, 700_000L);    // tepat di batas atas
        em.flush();

        assertThat(invoiceRepository.sumBetween(AGUSTUS_MULAI, AGUSTUS_SELESAI).totalAmount())
                .isEqualTo(100_000L);
    }

    @Test
    @DisplayName("VOID tidak pernah dihitung sebagai penjualan")
    void voidTidakDihitung() {
        simpanInvoice("IT-VOID-01", LocalDateTime.of(2020, 8, 10, 3, 0), 900_000L,
                InvoiceStatus.VOID);
        em.flush();

        assertThat(invoiceRepository.sumBetween(AGUSTUS_MULAI, AGUSTUS_SELESAI).totalAmount())
                .isZero();
    }

    /**
     * Pengelompokan hari terjadi di SQL lewat {@code AT TIME ZONE} ganda. Invoice pukul
     * 19.00 UTC adalah 02.00 WIB keesokan harinya — kalau konversinya salah arah atau
     * hilang, ia akan jatuh ke batang hari sebelumnya.
     */
    @Test
    @DisplayName("tren dikelompokkan per hari WIB, bukan per hari UTC")
    void trenDikelompokkanPerHariWib() {
        simpanInvoice("IT-TREN-01", LocalDateTime.of(2020, 8, 9, 19, 0), 111_000L);
        simpanInvoice("IT-TREN-02", LocalDateTime.of(2020, 8, 10, 2, 0), 222_000L);
        em.flush();

        List<SalesDayRow> rows = invoiceRepository.sumByDayBetween(
                AGUSTUS_MULAI, AGUSTUS_SELESAI, "Asia/Jakarta");

        // Keduanya jatuh ke 10 Agustus WIB (19.00 UTC tgl 9 = 02.00 WIB tgl 10).
        assertThat(rows).singleElement().satisfies(r -> {
            assertThat(r.getBucketDate()).isEqualTo(LocalDate.of(2020, 8, 10));
            assertThat(r.getAmount()).isEqualTo(333_000L);
        });
    }

    @Test
    @DisplayName("zona yang berbeda menghasilkan pengelompokan yang berbeda — parameternya benar-benar dipakai")
    void zonaParameterBenarBenarDipakai() {
        simpanInvoice("IT-ZONA-01", LocalDateTime.of(2020, 8, 9, 19, 0), 111_000L);
        em.flush();

        List<SalesDayRow> wib = invoiceRepository.sumByDayBetween(
                AGUSTUS_MULAI, AGUSTUS_SELESAI, "Asia/Jakarta");
        List<SalesDayRow> utc = invoiceRepository.sumByDayBetween(
                AGUSTUS_MULAI, AGUSTUS_SELESAI, "UTC");

        assertThat(wib).singleElement()
                .satisfies(r -> assertThat(r.getBucketDate()).isEqualTo(LocalDate.of(2020, 8, 10)));
        assertThat(utc).singleElement()
                .satisfies(r -> assertThat(r.getBucketDate()).isEqualTo(LocalDate.of(2020, 8, 9)));
    }

    @Test
    @DisplayName("produk terlaris diurut menurut pendapatan dan dipotong di database")
    void topProductDiurutDanDipotongDiDatabase() {
        Invoice inv = simpanInvoice("IT-TOP-01", LocalDateTime.of(2020, 8, 10, 3, 0), 0L);
        UUID murah = produkId("Keripik Sanjai Balado 100g");
        UUID mahal = produkId("Karak Kaliang 100g");
        simpanItem(inv, murah, 100, 1_000L);   // qty besar, pendapatan kecil
        simpanItem(inv, mahal, 5, 90_000L);    // qty kecil, pendapatan besar
        em.flush();

        List<ProductSalesRow> rows = invoiceItemRepository.topProductsBetween(
                AGUSTUS_MULAI, AGUSTUS_SELESAI, PageRequest.of(0, 1));

        // Dipotong 1 baris di DB, dan yang tersisa yang PENDAPATANNYA terbesar —
        // bukan yang kuantitasnya terbanyak.
        assertThat(rows).singleElement().satisfies(r -> {
            assertThat(r.productId()).isEqualTo(mahal);
            assertThat(r.totalRevenue()).isEqualTo(450_000L);
        });
    }

    /**
     * Piutang se-perusahaan dijumlahkan PER OUTLET dulu. Kalau ditotal lebih dulu,
     * kelebihan bayar satu pelanggan akan menutupi tunggakan pelanggan lain — dan owner
     * membaca piutang yang lebih kecil dari yang sebenarnya bisa ditagih.
     */
    @Test
    @DisplayName("saldo kredit satu outlet tidak menutupi tunggakan outlet lain")
    void kreditSatuOutletTidakMenutupiTunggakanOutletLain() {
        long sebelum = receivableRepository.sumNetReceivable();

        UUID berhutang = outletId("Toko Sumber Rejeki");
        // Kedai Uni Ros dipilih karena seluruh invoicenya sudah PAID — piutang
        // bersihnya 0 sebelum maupun sesudah diberi kredit. Memakai outlet yang masih
        // menunggak akan membuat kreditnya melunasi tunggakannya SENDIRI, dan selisih
        // total ikut berubah karena sebab yang sama sekali berbeda dari yang diuji.
        UUID berkredit = outletId("Kedai Uni Ros");
        simpanInvoiceOutlet("IT-AR-01", berhutang, 400_000L, 0L, InvoiceStatus.UNPAID);
        em.createNativeQuery("""
                insert into sales.customer_credit_balances (outlet_id, balance)
                values (:id, 1000000)
                on conflict (outlet_id) do update set balance = 1000000
                """).setParameter("id", berkredit).executeUpdate();
        em.flush();
        em.clear();

        // Kredit 1.000.000 milik Uni Ros TIDAK boleh mengurangi tunggakan Sumber
        // Rejeki: kenaikannya harus penuh 400.000. Kalau query menjumlahkan seluruh
        // outlet dulu baru mengurangkan kredit, angka ini akan jauh lebih kecil.
        assertThat(receivableRepository.sumNetReceivable()).isEqualTo(sebelum + 400_000L);
    }

    @Test
    @DisplayName("belum ada receipt sama sekali → kas 0, bukan null (TECH_DEBT T-2)")
    void kasKosongMengembalikanNol() {
        assertThat(receiptRepository.sumCashAmount()).isZero();
    }

    // ── perkakas ─────────────────────────────────────────────────────────────

    private Invoice simpanInvoice(String docNo, LocalDateTime issuedAtUtc, long amount) {
        return simpanInvoice(docNo, issuedAtUtc, amount, InvoiceStatus.UNPAID);
    }

    private Invoice simpanInvoice(String docNo, LocalDateTime issuedAtUtc, long amount,
                                  InvoiceStatus status) {
        return simpanInvoiceOutlet(docNo, outletId("Toko Sumber Rejeki"), amount, 0L, status,
                issuedAtUtc);
    }

    private Invoice simpanInvoiceOutlet(String docNo, UUID outletId, long amount, long paid,
                                        InvoiceStatus status) {
        return simpanInvoiceOutlet(docNo, outletId, amount, paid, status,
                LocalDateTime.of(2020, 8, 10, 3, 0));
    }

    /**
     * Native insert, bukan {@code invoiceRepository.save}: entity {@code Invoice}
     * mewajibkan {@code quotation} yang tidak ada hubungannya dengan yang diuji di sini,
     * dan merakitnya lewat entity hanya menambah bagian yang bisa salah tanpa menambah
     * bukti.
     *
     * <p>Quotation-nya tetap dibuat SATU PER INVOICE karena
     * {@code invoices.quotation_id} UNIQUE — satu invoice per quotation adalah aturan
     * bisnisnya, bukan sekadar detail skema.</p>
     */
    private Invoice simpanInvoiceOutlet(String docNo, UUID outletId, long amount, long paid,
                                        InvoiceStatus status, LocalDateTime issuedAtUtc) {
        UUID id = UUID.randomUUID();
        em.createNativeQuery("""
                insert into sales.invoices
                    (id, doc_no, quotation_id, outlet_id, trip_id, total_amount, paid_amount,
                     status, issued_at, due_date, created_by_user_id)
                values
                    (:id, :docNo, :quotationId, :outletId,
                     (select id from trip.trips limit 1), :amount, :paid, :status,
                     :issuedAt, :due, (select id from auth.users limit 1))
                """)
                .setParameter("id", id)
                .setParameter("docNo", docNo)
                .setParameter("quotationId", simpanQuotation(docNo, outletId, amount))
                .setParameter("outletId", outletId)
                .setParameter("amount", amount)
                .setParameter("paid", paid)
                .setParameter("status", status.name())
                .setParameter("issuedAt", issuedAtUtc)
                .setParameter("due", LocalDate.of(2020, 9, 30))
                .executeUpdate();
        return em.find(Invoice.class, id);
    }

    private UUID simpanQuotation(String docNo, UUID outletId, long subtotal) {
        UUID id = UUID.randomUUID();
        em.createNativeQuery("""
                insert into sales.quotations
                    (id, doc_no, outlet_id, trip_id, status, subtotal, created_by_user_id)
                values
                    (:id, :docNo, :outletId, (select id from trip.trips limit 1),
                     'SUCCESS', :subtotal, (select id from auth.users limit 1))
                """)
                .setParameter("id", id)
                .setParameter("docNo", "Q" + docNo)
                .setParameter("outletId", outletId)
                .setParameter("subtotal", subtotal)
                .executeUpdate();
        return id;
    }

    private void simpanItem(Invoice invoice, UUID productId, int qty, long unitPrice) {
        em.createNativeQuery("""
                insert into sales.invoice_items (invoice_id, product_id, qty, unit_price)
                values (:invoiceId, :productId, :qty, :unitPrice)
                """)
                .setParameter("invoiceId", invoice.getId())
                .setParameter("productId", productId)
                .setParameter("qty", qty)
                .setParameter("unitPrice", unitPrice)
                .executeUpdate();
    }

    private UUID outletId(String name) {
        return (UUID) em.createNativeQuery("select id from master.outlets where name = :name")
                .setParameter("name", name).getSingleResult();
    }

    private UUID produkId(String name) {
        return (UUID) em.createNativeQuery("select id from master.products where name = :name")
                .setParameter("name", name).getSingleResult();
    }
}
