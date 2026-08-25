package com.anekasnack.master.controller;

import com.anekasnack.auth.testsupport.ControllerTestSupport;
import com.anekasnack.auth.config.RestAuthenticationEntryPoint;
import com.anekasnack.auth.config.SecurityConfig;
import com.anekasnack.auth.security.session.SessionCookieProperties;
import com.anekasnack.master.entity.OutletStatus;
import com.anekasnack.master.model.OutletRequest;
import com.anekasnack.master.model.OutletResponse;
import com.anekasnack.master.service.OutletService;
import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.common.web.GlobalExceptionHandler;
import org.junit.jupiter.api.Test;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = OutletController.class, properties = {
        "app.jwt.secret=test-secret-untuk-webmvctest-minimal-32-byte-0123456789",
        "app.jwt.access-ttl=1h",
        "app.jwt.refresh-ttl=30d",
        "app.auth.cookie-secure=false"
})
@Import({SecurityConfig.class, RestAuthenticationEntryPoint.class,
        GlobalExceptionHandler.class, SessionCookieProperties.class})
class OutletControllerTest extends ControllerTestSupport {

    /** Provinsi kini FK ke master.provinces (V001) — klien mengirim id, bukan nama. */
    private static final UUID PROVINCE_ID = UUID.fromString("6f1f0a4e-2a1b-4f6d-9d1c-1e2b3c4d5e6f");

    private static final String BODY = """
            {"name":"Toko Maju Jaya","address":"Jl. Sudirman No. 5",
             "city":"Medan","provinceId":"6f1f0a4e-2a1b-4f6d-9d1c-1e2b3c4d5e6f"}
            """;

    @MockitoBean
    private OutletService outletService;

    private OutletResponse sample(OutletStatus status) {
        return new OutletResponse(UUID.randomUUID(), null, "Toko Maju Jaya",
                "Jl. Sudirman No. 5", "Medan", PROVINCE_ID, "Sumatera Utara",
                // Tanpa price code — outlet yang memakai harga dasar (§4.6).
                null, null,
                null, null,
                // Termin pembayaran (D3) — 60 hari, baku yang sama dengan DDL.
                60,
                null, null,
                status, LocalDateTime.now(),
                status == OutletStatus.ACTIVE ? LocalDateTime.now() : null,
                status == OutletStatus.ACTIVE ? "Verifikasi lapangan OK" : null);
    }

    /** Sumber halaman detail outlet — sebelum ini `GET /outlets/{id}` memang tak ada. */
    @Test
    void getByIdDenganIzinMengembalikanSatuOutlet() throws Exception {
        OutletResponse outlet = sample(OutletStatus.ACTIVE);
        when(outletService.get(outlet.id())).thenReturn(outlet);

        mockMvc.perform(get("/api/outlets/{id}", outlet.id())
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "outlet:read")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("Toko Maju Jaya"))
                .andExpect(jsonPath("$.data.provinceName").value("Sumatera Utara"));
    }

    /** Sales boleh MENDAFTARKAN outlet tapi tidak otomatis boleh membaca detailnya. */
    @Test
    void getByIdTanpaIzinDitolak403() throws Exception {
        mockMvc.perform(get("/api/outlets/{id}", UUID.randomUUID())
                        .header("Authorization", "Bearer " + tokenDenganIzin("SALES_STAFF", "outlet:create")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.code").value("PERMISSION_DENIED"));
    }

    /** FR-MD-04: authority ROLE_OWNER di token → service dipanggil isOwner=true. */
    @Test
    void createSebagaiOwnerLangsungActive() throws Exception {
        when(outletService.create(any(OutletRequest.class), eq(USER_ID), eq(true)))
                .thenReturn(sample(OutletStatus.ACTIVE));

        mockMvc.perform(post("/api/outlets")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "outlet:create"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(BODY))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("ACTIVE"));

        verify(outletService).create(any(OutletRequest.class), eq(USER_ID), eq(true));
    }

    @Test
    void createSebagaiSalesLahirPendingApproval() throws Exception {
        when(outletService.create(any(OutletRequest.class), eq(USER_ID), eq(false)))
                .thenReturn(sample(OutletStatus.PENDING_APPROVAL));

        mockMvc.perform(post("/api/outlets")
                        .header("Authorization", "Bearer " + tokenDenganIzin("SALES_STAFF", "outlet:create"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(BODY))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("PENDING_APPROVAL"));

        verify(outletService).create(any(OutletRequest.class), eq(USER_ID), eq(false));
    }

    @Test
    void createTanpaIzinDitolak403() throws Exception {
        mockMvc.perform(post("/api/outlets")
                        .header("Authorization", "Bearer " + tokenDenganIzin("SALES_STAFF", "outlet:read"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(BODY))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.code").value("PERMISSION_DENIED"));
    }

    /** Body approve opsional — tanpa body notes=null; dengan body notes diteruskan. */
    @Test
    void approveDenganIzinBerhasil200() throws Exception {
        UUID id = UUID.randomUUID();
        when(outletService.approve(id, USER_ID, null)).thenReturn(sample(OutletStatus.ACTIVE));

        mockMvc.perform(post("/api/outlets/{id}/approve", id)
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "outlet:approve")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("ACTIVE"))
                .andExpect(jsonPath("$.data.approvedAt").exists());
    }

    @Test
    void approveDenganNotesDiteruskanDanTampilDiResponse() throws Exception {
        UUID id = UUID.randomUUID();
        when(outletService.approve(id, USER_ID, "Verifikasi lapangan OK"))
                .thenReturn(sample(OutletStatus.ACTIVE));

        mockMvc.perform(post("/api/outlets/{id}/approve", id)
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "outlet:approve"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"notes\":\"Verifikasi lapangan OK\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.approvalNotes").value("Verifikasi lapangan OK"));

        verify(outletService).approve(id, USER_ID, "Verifikasi lapangan OK");
    }

    @Test
    void approveOutletNonPendingDipetakan422() throws Exception {
        UUID id = UUID.randomUUID();
        when(outletService.approve(id, USER_ID, null))
                .thenThrow(new BusinessException(ErrorCode.OUTLET_NOT_PENDING));

        mockMvc.perform(post("/api/outlets/{id}/approve", id)
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "outlet:approve")))
                .andExpect(status().is(422))
                .andExpect(jsonPath("$.errors.code").value("OUTLET_NOT_PENDING"));
    }

    /**
     * Filter provinsi diteruskan sebagai UUID, dan responsnya membawa provinceName —
     * layar menampilkan nama, sedangkan URL hanya menyimpan id.
     */
    @Test
    void listMeneruskanFilterProvinceIdDanMengirimProvinceName() throws Exception {
        when(outletService.list(any(), any(), eq(PROVINCE_ID), any())).thenReturn(new PageResponse<>(
                List.of(sample(OutletStatus.ACTIVE)),
                new PageResponse.Metadata(0, 20, 1, 1, true, true, false)));

        mockMvc.perform(get("/api/outlets")
                        .param("provinceId", PROVINCE_ID.toString())
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "outlet:read")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].provinceId").value(PROVINCE_ID.toString()))
                .andExpect(jsonPath("$.data.content[0].provinceName").value("Sumatera Utara"));

        verify(outletService).list(any(), any(), eq(PROVINCE_ID), any());
    }

    /** provinceId wajib: tanpa itu outlet tak punya provinsi sama sekali (FK NOT NULL). */
    @Test
    void createTanpaProvinceIdDitolak400() throws Exception {
        mockMvc.perform(post("/api/outlets")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "outlet:create"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Toko Maju Jaya","address":"Jl. Sudirman No. 5","city":"Medan"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.fields.provinceId").exists());
    }

    /**
     * Batas panjang DDL kini ditegakkan @Size — dulu lolos lalu meledak 500 di DB.
     *
     * <p>Sekaligus mengunci perbaikan tabrakan kunci: outlet punya field bernama
     * {@code code}, dan dulu pesan validasinya mendarat tepat di {@code errors.code}
     * yang juga tempat KODE ERROR. Klien membacanya sebagai kode, gagal mengenalinya,
     * lalu membuang error field-nya. Sejak field disarangkan di {@code errors.fields},
     * keduanya tidak bisa lagi bertabrakan.</p>
     */
    @Test
    void createDenganKodeKelewatPanjangDitolak400() throws Exception {
        mockMvc.perform(post("/api/outlets")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "outlet:create"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"%s","name":"Toko","address":"Jl.","city":"Medan",
                                 "provinceId":"6f1f0a4e-2a1b-4f6d-9d1c-1e2b3c4d5e6f"}
                                """.formatted("X".repeat(21))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.code").value("VALIDATION_FAILED"))
                .andExpect(jsonPath("$.errors.fields.code").exists());
    }

    /** Path literal /pending-approval tidak boleh tertelan pola /{id}. */
    @Test
    void pendingApprovalButuhIzinApprove() throws Exception {
        when(outletService.pendingApproval(any())).thenReturn(new PageResponse<>(
                List.of(sample(OutletStatus.PENDING_APPROVAL)),
                new PageResponse.Metadata(0, 20, 1, 1, true, true, false)));

        mockMvc.perform(get("/api/outlets/pending-approval")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "outlet:approve")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].status").value("PENDING_APPROVAL"));

        mockMvc.perform(get("/api/outlets/pending-approval")
                        .header("Authorization", "Bearer " + tokenDenganIzin("SALES_STAFF", "outlet:read")))
                .andExpect(status().isForbidden());
    }
}
