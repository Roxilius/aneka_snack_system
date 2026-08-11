package com.anekasnack.sales.controller;

import com.anekasnack.auth.testsupport.ControllerTestSupport;
import com.anekasnack.auth.config.RestAuthenticationEntryPoint;
import com.anekasnack.auth.config.SecurityConfig;
import com.anekasnack.auth.security.session.SessionCookieProperties;
import com.anekasnack.sales.entity.ActivityStatus;
import com.anekasnack.sales.entity.InvoiceStatus;
import com.anekasnack.sales.model.ActivityResponse;
import com.anekasnack.sales.model.InvoiceResponse;
import com.anekasnack.sales.model.ReceivableResponse;
import com.anekasnack.sales.model.SalesSummaryResponse;
import com.anekasnack.sales.service.OutletSalesService;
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

@WebMvcTest(controllers = OutletSalesController.class, properties = {
        "app.jwt.secret=test-secret-untuk-webmvctest-minimal-32-byte-0123456789",
        "app.jwt.access-ttl=1h",
        "app.jwt.refresh-ttl=30d",
        "app.auth.cookie-secure=false"
})
@Import({SecurityConfig.class, RestAuthenticationEntryPoint.class,
        GlobalExceptionHandler.class, SessionCookieProperties.class})
class OutletSalesControllerTest extends ControllerTestSupport {

    private static final UUID OUTLET_ID = UUID.randomUUID();

    @MockitoBean
    private OutletSalesService outletSalesService;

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
                OUTLET_ID, "Toko Sumber Rejeki", 135000L, 0L, 135000L, InvoiceStatus.UNPAID,
                LocalDateTime.now(), LocalDate.now().plusDays(9), List.of(), "Asia/Makassar");
        when(outletSalesService.listInvoices(eq(OUTLET_ID), any())).thenReturn(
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
     * `outletId` WAJIB: tidak ada daftar invoice tanpa lingkup outlet.
     *
     * <p>400 yang MENYEBUT nama parameternya, bukan 500. Sampai snack-common 1.2.0,
     * {@code MissingServletRequestParameterException} tidak punya handler sehingga
     * jatuh ke fallback {@code Exception} dan klien hanya melihat "kesalahan server"
     * untuk sesuatu yang sepenuhnya bisa ia perbaiki sendiri. Test ini dulu sengaja
     * menegaskan perilaku keliru itu supaya perbaikannya tidak lolos tanpa jejak.</p>
     */
    @Test
    void listInvoicesTanpaOutletIdDitolak400DenganNamaParamnya() throws Exception {
        mockMvc.perform(get("/api/invoices").header("Authorization", owner("invoice:read")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.code").value("VALIDATION_FAILED"))
                .andExpect(jsonPath("$.errors.fields.outletId").exists());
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
        when(outletSalesService.salesSummary(OUTLET_ID, 7))
                .thenReturn(new SalesSummaryResponse(201000L, 2L, 7));

        mockMvc.perform(get("/api/invoices/summary")
                        .param("outletId", OUTLET_ID.toString())
                        .param("days", "7")
                        .header("Authorization", owner("invoice:read")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalAmount").value(201000))
                .andExpect(jsonPath("$.data.days").value(7));

        verify(outletSalesService).salesSummary(OUTLET_ID, 7);
    }

    /** `/invoices/summary` harus menang atas pola daftar, bukan diurai sebagai filter. */
    @Test
    void summaryMemakaiDefault30HariBilaTidakDisebut() throws Exception {
        when(outletSalesService.salesSummary(OUTLET_ID, 30))
                .thenReturn(new SalesSummaryResponse(0L, 0L, 30));

        mockMvc.perform(get("/api/invoices/summary").param("outletId", OUTLET_ID.toString())
                        .header("Authorization", owner("invoice:read")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.days").value(30));
    }

    @Test
    void receivableMengembalikanStatusDariBackend() throws Exception {
        when(outletSalesService.receivable(OUTLET_ID)).thenReturn(new ReceivableResponse(
                OUTLET_ID, "Toko Sumber Rejeki", 3, 401000L, 0L, 401000L,
                LocalDate.now().minusDays(36), "OVERDUE"));

        mockMvc.perform(get("/api/receivables").param("outletId", OUTLET_ID.toString())
                        .header("Authorization", owner("invoice:read")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("OVERDUE"))
                .andExpect(jsonPath("$.data.netReceivable").value(401000));
    }

    @Test
    void listActivitiesMembawaNamaSalesDanFoto() throws Exception {
        ActivityResponse activity = new ActivityResponse(UUID.randomUUID(), UUID.randomUUID(),
                OUTLET_ID, "Toko Sumber Rejeki", UUID.randomUUID(), "Uda Budi",
                ActivityStatus.COMPLETED, LocalDateTime.now().minusDays(5), null, null,
                LocalDateTime.now().minusDays(5).plusMinutes(40), null, null,
                "Penjualan + tagih piutang", List.of(), "Asia/Makassar");
        when(outletSalesService.listActivities(eq(OUTLET_ID), any())).thenReturn(
                new PageResponse<>(List.of(activity),
                        new PageResponse.Metadata(0, 20, 1, 1, true, true, false)));

        mockMvc.perform(get("/api/activities").param("outletId", OUTLET_ID.toString())
                        .header("Authorization", owner("activity:read")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].salesUserName").value("Uda Budi"))
                .andExpect(jsonPath("$.data.content[0].status").value("COMPLETED"));
    }
}
