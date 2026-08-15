package com.anekasnack.sales.controller;

import com.anekasnack.auth.testsupport.ControllerTestSupport;
import com.anekasnack.auth.config.RestAuthenticationEntryPoint;
import com.anekasnack.auth.config.SecurityConfig;
import com.anekasnack.auth.security.session.SessionCookieProperties;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.sales.entity.ActivityKind;
import com.anekasnack.sales.entity.ActivityServiceType;
import com.anekasnack.sales.entity.ActivityStatus;
import com.anekasnack.sales.entity.InvoiceStatus;
import com.anekasnack.sales.model.ActivityResponse;
import com.anekasnack.sales.model.InvoiceResponse;
import com.anekasnack.sales.model.ReceivableResponse;
import com.anekasnack.sales.model.SalesSummaryResponse;
import com.anekasnack.sales.service.ActivityQueryService;
import com.anekasnack.sales.service.InvoiceQueryService;
import com.anekasnack.sales.service.ReceivableQueryService;
import com.anekasnack.common.web.GlobalExceptionHandler;
import com.anekasnack.common.web.PageResponse;
import org.junit.jupiter.api.Test;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Dulu {@code OutletSalesControllerTest}; ikut dipecah bersama controller-nya (14 Agu 2026).
 *
 * <p>Slice-nya memuat TIGA controller sekaligus, bukan satu — dan itu bukan sisa dari kelas
 * lama. Aturan yang diuji di sini justru aturan LINTAS domain: {@code invoice:read} dan
 * {@code activity:read} adalah keluarga izin yang berbeda dan tidak saling mewakili, dan
 * satu-satunya cara membuktikannya adalah memanggil kedua endpoint dengan token yang sama.
 * Dipisah per controller, pasangan pembuktian itu hilang.</p>
 */
@WebMvcTest(controllers = {InvoiceController.class, ActivityController.class,
        ReceivableController.class}, properties = {
        "app.jwt.secret=test-secret-untuk-webmvctest-minimal-32-byte-0123456789",
        "app.jwt.access-ttl=1h",
        "app.jwt.refresh-ttl=30d",
        "app.auth.cookie-secure=false"
})
@Import({SecurityConfig.class, RestAuthenticationEntryPoint.class,
        GlobalExceptionHandler.class, SessionCookieProperties.class})
class SalesQueryControllerTest extends ControllerTestSupport {

    private static final UUID OUTLET_ID = UUID.randomUUID();

    @MockitoBean
    private InvoiceQueryService invoiceQueryService;
    @MockitoBean
    private ActivityQueryService activityQueryService;
    @MockitoBean
    private ReceivableQueryService receivableQueryService;

    private String owner(String... izin) {
        return "Bearer " + tokenDenganIzin("OWNER", izin);
    }

    @Test
    void tanpaTokenDitolak401() throws Exception {
        mockMvc.perform(get("/api/invoices").param("outletId", OUTLET_ID.toString()))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errors.code").value("AUTH_TOKEN_INVALID"));
    }

    /**
     * Inti keputusan izinnya: WAREHOUSE_STAFF memegang `product:read` & `outlet:read`
     * tapi TIDAK boleh melihat angka uang. V002 mengecualikan `invoice`/`activity`
     * dari aturan grant-nya, dan endpoint ini yang membuktikannya berlaku.
     */
    @Test
    void tokenGudangTanpaInvoiceReadDitolak403() throws Exception {
        mockMvc.perform(get("/api/invoices").param("outletId", OUTLET_ID.toString())
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("WAREHOUSE_STAFF", "product:read", "outlet:read")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.code").value("PERMISSION_DENIED"));
    }

    /** Kunjungan dijaga izin BERBEDA dari angka uang — keduanya tidak saling mewakili. */
    @Test
    void activityReadTidakMemberiAksesKeInvoice() throws Exception {
        mockMvc.perform(get("/api/invoices").param("outletId", OUTLET_ID.toString())
                        .header("Authorization", owner("activity:read")))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/activities").param("outletId", OUTLET_ID.toString())
                        .header("Authorization", owner("invoice:read")))
                .andExpect(status().isForbidden());
    }

    @Test
    void listInvoicesDenganIzinBerhasil() throws Exception {
        InvoiceResponse invoice = new InvoiceResponse(UUID.randomUUID(), "IN-0826-000004",
                UUID.randomUUID(), OUTLET_ID, "Toko Sumber Rejeki", 135000L, 0L, 135000L, InvoiceStatus.UNPAID,
                LocalDateTime.now(), LocalDate.now().plusDays(9), List.of(), "Asia/Makassar");
        when(invoiceQueryService.listInvoices(eq(OUTLET_ID), any(), any(), any(), any())).thenReturn(
                new PageResponse<>(List.of(invoice),
                        new PageResponse.Metadata(0, 20, 1, 1, true, true, false)));

        mockMvc.perform(get("/api/invoices").param("outletId", OUTLET_ID.toString())
                        .header("Authorization", owner("invoice:read")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].docNo").value("IN-0826-000004"))
                // Sisa tagihan dihitung backend, bukan dikurangkan di layar.
                .andExpect(jsonPath("$.data.content[0].outstandingAmount").value(135000));
    }

    /**
     * Daftar tetap WAJIB ber-lingkup, tapi lingkupnya tak harus outlet (12 Agu 2026):
     * invoice walk-in ber-{@code outlet_id NULL}, jadi {@code tripId} boleh
     * menggantikan — dan sejak 14 Agu 2026 {@code activityId} ikut memenuhi syarat itu.
     * Yang ditolak sekarang adalah permintaan TANPA ketiganya, dan penolakannya pindah
     * dari Spring ke service — karena itu di sini service-nya distub melempar, supaya
     * bentuk envelope 400-nya tetap terkunci di tingkat HTTP.
     *
     * <p>Bentuknya harus 400 yang MENYEBUT nama parameternya, bukan 500. Sampai
     * snack-common 1.2.0 {@code MissingServletRequestParameterException} tak punya
     * handler sehingga jatuh ke fallback {@code Exception} dan klien hanya melihat
     * "kesalahan server" untuk sesuatu yang bisa ia perbaiki sendiri.</p>
     */
    @Test
    void listInvoicesTanpaSatuPunLingkupDitolak400DenganNamaParamnya() throws Exception {
        when(invoiceQueryService.listInvoices(eq(null), eq(null), eq(null), any(), any()))
                .thenThrow(new BusinessException(ErrorCode.VALIDATION_FAILED,
                        "Sebutkan outletId, tripId, atau activityId"));

        mockMvc.perform(get("/api/invoices").header("Authorization", owner("invoice:read")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.code").value("VALIDATION_FAILED"))
                // Pesannya wajib menyebut SELURUH nama parameter yang diterima endpoint —
                // tanpa itu klien hanya tahu "ada yang kurang" tanpa tahu apa yang harus
                // ia kirim, sebab BusinessException tidak membawa peta field.
                .andExpect(jsonPath("$.message")
                        .value("Sebutkan outletId, tripId, atau activityId"));
    }

    /**
     * Invoice WALK-IN — {@code outlet_id NULL} — terbaca lewat {@code tripId} saja.
     * Sebelum 12 Agu 2026 endpoint ini mewajibkan {@code outletId}, dan karena
     * {@code NULL = ?} tak pernah benar di SQL, penjualan walk-in tercatat lalu hilang
     * dari setiap layar.
     */
    @Test
    void listInvoicesDenganTripIdSajaMembawaInvoiceWalkIn() throws Exception {
        UUID tripId = UUID.randomUUID();
        InvoiceResponse walkIn = new InvoiceResponse(UUID.randomUUID(), "IN-0826-000099",
                tripId, null, null, 25000L, 25000L, 0L, InvoiceStatus.PAID,
                LocalDateTime.now(), null, List.of(), "Asia/Jakarta");
        when(invoiceQueryService.listInvoices(eq(null), eq(tripId), any(), any(), any())).thenReturn(
                new PageResponse<>(List.of(walkIn),
                        new PageResponse.Metadata(0, 20, 1, 1, true, true, false)));

        mockMvc.perform(get("/api/invoices").param("tripId", tripId.toString())
                        .header("Authorization", owner("invoice:read")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].docNo").value("IN-0826-000099"))
                .andExpect(jsonPath("$.data.content[0].outletId").doesNotExist());
    }

    /** `?outletId=bukan-uuid` — salah bentuk, bukan hilang: tetap 400 ber-nama field. */
    @Test
    void listInvoicesDenganOutletIdBukanUuidDitolak400() throws Exception {
        mockMvc.perform(get("/api/invoices").param("outletId", "bukan-uuid")
                        .header("Authorization", owner("invoice:read")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.fields.outletId").exists());
    }

    @Test
    void summaryMeneruskanDaysDanMengembalikannya() throws Exception {
        when(invoiceQueryService.salesSummary(OUTLET_ID, 7))
                .thenReturn(new SalesSummaryResponse(201000L, 2L, 7));

        mockMvc.perform(get("/api/invoices/summary")
                        .param("outletId", OUTLET_ID.toString())
                        .param("days", "7")
                        .header("Authorization", owner("invoice:read")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalAmount").value(201000))
                .andExpect(jsonPath("$.data.days").value(7));

        verify(invoiceQueryService).salesSummary(OUTLET_ID, 7);
    }

    /** `/invoices/summary` harus menang atas pola daftar, bukan diurai sebagai filter. */
    @Test
    void summaryMemakaiDefault30HariBilaTidakDisebut() throws Exception {
        when(invoiceQueryService.salesSummary(OUTLET_ID, 30))
                .thenReturn(new SalesSummaryResponse(0L, 0L, 30));

        mockMvc.perform(get("/api/invoices/summary").param("outletId", OUTLET_ID.toString())
                        .header("Authorization", owner("invoice:read")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.days").value(30));
    }

    @Test
    void receivableMengembalikanStatusDariBackend() throws Exception {
        when(receivableQueryService.receivable(OUTLET_ID)).thenReturn(new ReceivableResponse(
                OUTLET_ID, "Toko Sumber Rejeki", 3, 401000L,
                LocalDate.now().minusDays(36), "OVERDUE"));

        mockMvc.perform(get("/api/receivables").param("outletId", OUTLET_ID.toString())
                        .header("Authorization", owner("invoice:read")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("OVERDUE"))
                .andExpect(jsonPath("$.data.outstandingAmount").value(401000));
    }

    @Test
    void listActivitiesMembawaNamaSalesDanFoto() throws Exception {
        ActivityResponse activity = new ActivityResponse(UUID.randomUUID(), UUID.randomUUID(),
                ActivityKind.OUTLET_VISIT, ActivityServiceType.NORMAL,
                OUTLET_ID, "Toko Sumber Rejeki", UUID.randomUUID(), "Uda Budi",
                ActivityStatus.COMPLETED, LocalDateTime.now().minusDays(5), null, null,
                LocalDateTime.now().minusDays(5).plusMinutes(40), null, null,
                "Penjualan + tagih piutang", List.of(), "Asia/Makassar");
        when(activityQueryService.listActivities(eq(OUTLET_ID), any(), any(), any(), any()))
                .thenReturn(new PageResponse<>(List.of(activity),
                        new PageResponse.Metadata(0, 20, 1, 1, true, true, false)));

        mockMvc.perform(get("/api/activities").param("outletId", OUTLET_ID.toString())
                        .header("Authorization", owner("activity:read")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].salesUserName").value("Uda Budi"))
                .andExpect(jsonPath("$.data.content[0].status").value("COMPLETED"));
    }
}
