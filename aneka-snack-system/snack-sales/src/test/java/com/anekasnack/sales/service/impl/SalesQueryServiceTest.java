package com.anekasnack.sales.service.impl;

import com.anekasnack.auth.client.UserClient;
import com.anekasnack.auth.client.UserClientResponse;
import com.anekasnack.master.client.OutletClient;
import com.anekasnack.master.client.OutletClientResponse;
import com.anekasnack.master.client.ProductClient;
import com.anekasnack.sales.entity.Activity;
import com.anekasnack.sales.entity.ActivityKind;
import com.anekasnack.sales.entity.ActivityStatus;
import com.anekasnack.sales.entity.InvoiceStatus;
import com.anekasnack.sales.model.ActivityResponse;
import com.anekasnack.sales.model.ReceivableResponse;
import com.anekasnack.sales.model.SalesSummaryResponse;
import com.anekasnack.sales.repository.ActivityPhotoRepository;
import com.anekasnack.sales.repository.ActivityRepository;
import com.anekasnack.sales.repository.InvoiceItemRepository;
import com.anekasnack.sales.repository.InvoiceRepository;
import com.anekasnack.sales.repository.ReceivableRepository;
import com.anekasnack.sales.repository.ReceivableSummary;
import com.anekasnack.sales.repository.SalesTotal;
import com.anekasnack.sales.service.support.SalesLabeler;
import com.anekasnack.common.web.PageResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Dulu {@code OutletSalesServiceTest}; ikut dipecah bersama service-nya (14 Agu 2026).
 *
 * <p>Ketiga service dirakit TANGAN dari mock yang sama, bukan lewat {@code @InjectMocks},
 * dan {@link SalesLabeler}-nya objek SUNGGUHAN yang membungkus client mock. Alasannya:
 * yang diuji di sini justru perilaku pelabelan lintas modul — "batch, bukan per baris",
 * "entitas terhapus hanya kehilangan label" — dan me-mock pelabelnya berarti menguji
 * bahwa service memanggil sebuah mock, bukan bahwa aturannya berlaku.</p>
 */
@ExtendWith(MockitoExtension.class)
class SalesQueryServiceTest {

    private static final Pageable PAGE = PageRequest.of(0, 20);

    @Mock
    private InvoiceRepository invoiceRepository;
    @Mock
    private InvoiceItemRepository invoiceItemRepository;
    @Mock
    private ActivityRepository activityRepository;
    @Mock
    private ActivityPhotoRepository photoRepository;
    @Mock
    private ReceivableRepository receivableRepository;
    @Mock
    private OutletClient outletClient;
    @Mock
    private ProductClient productClient;
    @Mock
    private UserClient userClient;

    private InvoiceQueryServiceImpl invoiceService;
    private ActivityQueryServiceImpl activityService;
    private ReceivableQueryServiceImpl receivableService;

    private UUID outletId;

    @BeforeEach
    void setUp() {
        outletId = UUID.randomUUID();
        SalesLabeler labeler = new SalesLabeler(outletClient, userClient, productClient);
        invoiceService = new InvoiceQueryServiceImpl(invoiceRepository, invoiceItemRepository, labeler);
        activityService = new ActivityQueryServiceImpl(activityRepository, photoRepository, labeler);
        receivableService = new ReceivableQueryServiceImpl(receivableRepository, labeler);
    }

    private void stubOutlet() {
        when(outletClient.getOutlet(outletId)).thenReturn(Optional.of(
                new OutletClientResponse(outletId, null, "Toko Sumber Rejeki", null, null, null, null, null, null, "ACTIVE", null, null, 60)));
    }

    /**
     * KPI 30 hari datang dari SATU query agregat, bukan dari menjumlahkan halaman
     * invoice — daftar di layar hanya memuat satu halaman (conventions.md §1).
     */
    @Test
    void salesSummaryMemakaiQueryAgregatDanMengembalikanPeriodenya() {
        when(invoiceRepository.sumSince(eq(outletId), any())).thenReturn(new SalesTotal(201000L, 2L));

        SalesSummaryResponse response = invoiceService.salesSummary(outletId, 30);

        assertThat(response.totalAmount()).isEqualTo(201000L);
        assertThat(response.invoiceCount()).isEqualTo(2L);
        assertThat(response.days()).as("periode ikut dikirim agar layar tak menebaknya").isEqualTo(30);
        verify(invoiceRepository, never()).search(any(), any(), any(), any(), any());
    }

    /** Batas waktunya benar-benar `days` hari ke belakang, bukan angka yang dikarang. */
    @Test
    void salesSummaryMenghitungBatasWaktuDariDays() {
        when(invoiceRepository.sumSince(eq(outletId), any())).thenReturn(new SalesTotal(0L, 0L));
        LocalDateTime sebelum = LocalDateTime.now().minusDays(7);

        invoiceService.salesSummary(outletId, 7);

        ArgumentCaptor<LocalDateTime> since = ArgumentCaptor.forClass(LocalDateTime.class);
        verify(invoiceRepository).sumSince(eq(outletId), since.capture());
        assertThat(since.getValue()).isBetween(sebelum.minusMinutes(1), LocalDateTime.now().minusDays(7).plusMinutes(1));
    }

    /**
     * Angka piutang diteruskan APA ADANYA dari query — service tidak menghitung ulang
     * apa pun. Aturannya (ambang OVERDUE, net tak boleh negatif) hidup di satu SQL.
     */
    @Test
    void receivableMeneruskanAngkaDariQueryTanpaMenghitungUlang() {
        stubOutlet();
        when(receivableRepository.summarize(outletId))
                .thenReturn(summary(3, 401000L, LocalDate.now().minusDays(36), "OVERDUE"));

        ReceivableResponse response = receivableService.receivable(outletId);

        assertThat(response.outletName()).isEqualTo("Toko Sumber Rejeki");
        assertThat(response.outstandingInvoiceCount()).isEqualTo(3);
        assertThat(response.outstandingAmount()).isEqualTo(401000L);
        assertThat(response.status()).isEqualTo("OVERDUE");
    }

    /**
     * Outlet yang belum pernah bertransaksi tetap mendapat respons ber-nol, bukan 404:
     * query agregat selalu mengembalikan satu baris, dan 404 di layar detail terbaca
     * sebagai kegagalan padahal ini keadaan yang sah.
     */
    @Test
    void receivableOutletTanpaTransaksiMengembalikanNolBukan404() {
        stubOutlet();
        when(receivableRepository.summarize(outletId))
                .thenReturn(summary(0, 0L, null, "PAID"));

        ReceivableResponse response = receivableService.receivable(outletId);

        assertThat(response.outstandingInvoiceCount()).isZero();
        assertThat(response.oldestDueDate()).isNull();
        assertThat(response.status()).isEqualTo("PAID");
    }

    /** Nama outlet dilabeli lewat OutletClient; outlet terhapus hanya kehilangan label. */
    @Test
    void outletTerhapusTidakMenggagalkanPembacaan() {
        when(outletClient.getOutlet(outletId)).thenReturn(Optional.empty());
        when(receivableRepository.summarize(outletId))
                .thenReturn(summary(1, 92000L, LocalDate.now().plusDays(4), "PENDING"));

        ReceivableResponse response = receivableService.receivable(outletId);

        // Piutang outlet yang sudah ditutup justru perlu terlihat — yang hilang cuma labelnya.
        assertThat(response.outletName()).isNull();
        assertThat(response.outstandingAmount()).isEqualTo(92000L);
    }

    private ReceivableSummary summary(int count, long outstanding,
                                      LocalDate oldestDue, String status) {
        return new ReceivableSummary() {
            @Override public int getOutstandingInvoiceCount() { return count; }
            @Override public long getOutstandingAmount() { return outstanding; }
            @Override public LocalDate getOldestDueDate() { return oldestDue; }
            @Override public String getStatus() { return status; }
        };
    }

    @Test
    void listActivitiesMelabeliNamaSalesLewatUserClientSecaraBatch() {
        UUID salesId = UUID.randomUUID();
        Activity activity = activity(salesId);
        when(activityRepository.search(outletId, null, null, null, PAGE))
                .thenReturn(new PageImpl<>(List.of(activity), PAGE, 1));
        when(photoRepository.findByActivityIdIn(List.of(activity.getId()))).thenReturn(List.of());
        when(outletClient.getOutlets(Set.of(outletId))).thenReturn(Map.of(
                outletId, new OutletClientResponse(outletId, null, "Toko Sumber Rejeki", null, null, null, null, null, null, "ACTIVE", null, null, 60)));
        when(userClient.getUsers(any())).thenReturn(List.of(
                new UserClientResponse(salesId, "Uda Budi", "sales@anekasnack.com")));

        PageResponse<ActivityResponse> page =
                activityService.listActivities(outletId, null, null, null, PAGE);

        assertThat(page.content()).singleElement().satisfies(a -> {
            assertThat(a.salesUserName()).isEqualTo("Uda Budi");
            assertThat(a.outletName()).isEqualTo("Toko Sumber Rejeki");
        });
        // BATCH, bukan per baris: melabeli satu-satu menghasilkan N+1 lintas modul.
        verify(userClient).getUsers(any());
        verify(userClient, never()).getUser(any());
        verify(outletClient, never()).getOutlet(any());
    }

    /**
     * Walk-in adalah activity TANPA outlet (DDL memaksa `outlet_id IS NULL` untuk
     * `kind = WALK_IN`). Sebelum 12 Agu 2026 predikatnya `a.outletId = :outletId`,
     * yang tidak pernah benar untuk baris itu — `NULL = ?` selalu unknown di SQL —
     * sehingga SELURUH penjualan walk-in mustahil terbaca lewat endpoint mana pun.
     *
     * <p>Dua hal yang dijaga di sini sekaligus: barisnya benar-benar terbawa saat
     * `outletId` tidak disebut, dan `outletName` tidak boleh ikut memanggil
     * `OutletClient` untuk id yang null.</p>
     */
    @Test
    void listActivitiesTanpaOutletIdMembawaWalkInYangTakPunyaOutlet() {
        UUID tripId = UUID.randomUUID();
        UUID salesId = UUID.randomUUID();
        Activity walkIn = activity(salesId);
        walkIn.setKind(ActivityKind.WALK_IN);
        walkIn.setOutletId(null);
        when(activityRepository.search(null, tripId, null, null, PAGE))
                .thenReturn(new PageImpl<>(List.of(walkIn), PAGE, 1));
        when(photoRepository.findByActivityIdIn(List.of(walkIn.getId()))).thenReturn(List.of());
        when(userClient.getUsers(any())).thenReturn(List.of(
                new UserClientResponse(salesId, "Uda Budi", "sales@anekasnack.com")));

        PageResponse<ActivityResponse> page =
                activityService.listActivities(null, tripId, null, null, PAGE);

        assertThat(page.content()).singleElement().satisfies(a -> {
            assertThat(a.kind()).isEqualTo(ActivityKind.WALK_IN);
            assertThat(a.outletId()).isNull();
            assertThat(a.outletName()).isNull();
        });
        verify(outletClient, never()).getOutlets(any());
    }

    /**
     * Satu halaman kini bisa memuat beberapa outlet sekaligus. Melabelinya dengan
     * SATU nama akan menempelkan nama outlet yang keliru pada kunjungan milik outlet
     * lain: salah yang tidak memunculkan error, hanya data yang menyesatkan.
     */
    @Test
    void listActivitiesMelabeliOutletPerBarisSaatHalamanMelintasiOutlet() {
        UUID tripId = UUID.randomUUID();
        UUID salesId = UUID.randomUUID();
        UUID outletLain = UUID.randomUUID();
        Activity a1 = activity(salesId);
        Activity a2 = activity(salesId);
        a2.setOutletId(outletLain);
        when(activityRepository.search(null, tripId, null, null, PAGE))
                .thenReturn(new PageImpl<>(List.of(a1, a2), PAGE, 2));
        when(photoRepository.findByActivityIdIn(any())).thenReturn(List.of());
        when(outletClient.getOutlets(Set.of(outletId, outletLain))).thenReturn(Map.of(
                outletId, new OutletClientResponse(outletId, null, "Toko Sumber Rejeki", null, null, null, null, null, null, "ACTIVE", null, null, 60),
                outletLain, new OutletClientResponse(outletLain, null, "Kedai Uni Ros", null, null, null, null, null, null, "ACTIVE", null, null, 60)));
        when(userClient.getUsers(any())).thenReturn(List.of(
                new UserClientResponse(salesId, "Uda Budi", "sales@anekasnack.com")));

        PageResponse<ActivityResponse> page =
                activityService.listActivities(null, tripId, null, null, PAGE);

        assertThat(page.content()).extracting(ActivityResponse::outletName)
                .containsExactly("Toko Sumber Rejeki", "Kedai Uni Ros");
        // SATU panggilan untuk seluruh halaman, bukan satu per baris.
        verify(outletClient).getOutlets(any());
    }

    /** Filter diteruskan apa adanya ke repository — bukan disaring lagi di memori. */
    @Test
    void listActivitiesMeneruskanFilterTripDanStatusKeRepository() {
        UUID tripId = UUID.randomUUID();
        when(activityRepository.search(null, tripId, null, ActivityStatus.COMPLETED, PAGE))
                .thenReturn(new PageImpl<>(List.of(), PAGE, 0));

        assertThat(activityService.listActivities(null, tripId, null, ActivityStatus.COMPLETED, PAGE)
                .content()).isEmpty();

        verify(activityRepository).search(null, tripId, null, ActivityStatus.COMPLETED, PAGE);
    }

    /**
     * Halaman kosong tidak boleh memanggil query `in ()` — SQL-nya tidak sah, dan
     * gejalanya baru muncul di outlet yang memang belum pernah dikunjungi.
     */
    @Test
    void listActivitiesHalamanKosongTidakMemanggilQueryIn() {
        when(activityRepository.search(outletId, null, null, null, PAGE))
                .thenReturn(new PageImpl<>(List.of(), PAGE, 0));

        assertThat(activityService.listActivities(outletId, null, null, null, PAGE).content())
                .isEmpty();

        verify(photoRepository, never()).findByActivityIdIn(any());
        verify(userClient, never()).getUsers(any());
        verify(outletClient, never()).getOutlets(any());
    }

    @Test
    void listInvoicesHalamanKosongTidakMemanggilQueryIn() {
        // Tanpa `?status=`, service mengisi SELURUH konstanta — predikatnya selalu
        // `i.status in :statuses`, sebab `in ()` kosong bukan SQL yang sah (§8.4).
        when(invoiceRepository.search(outletId, null, null,
                EnumSet.allOf(InvoiceStatus.class), PAGE))
                .thenReturn(new PageImpl<>(List.of(), PAGE, 0));

        assertThat(invoiceService.listInvoices(outletId, null, null, null, PAGE).content())
                .isEmpty();

        verify(invoiceItemRepository, never()).findByInvoiceIdIn(any());
        verify(productClient, never()).getProducts(any());
    }

    private Activity activity(UUID salesUserId) {
        Activity activity = new Activity();
        activity.setId(UUID.randomUUID());
        activity.setOutletId(outletId);
        activity.setTripId(UUID.randomUUID());
        activity.setSalesUserId(salesUserId);
        activity.setStatus(ActivityStatus.COMPLETED);
        activity.setCheckInAt(LocalDateTime.now().minusDays(5));
        return activity;
    }
}
