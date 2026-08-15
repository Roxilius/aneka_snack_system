package com.anekasnack.trip.controller;

import com.anekasnack.auth.config.RestAuthenticationEntryPoint;
import com.anekasnack.auth.config.SecurityConfig;
import com.anekasnack.auth.security.session.SessionCookieProperties;
import com.anekasnack.auth.testsupport.ControllerTestSupport;
import com.anekasnack.common.web.GlobalExceptionHandler;
import com.anekasnack.trip.entity.TripStatus;
import com.anekasnack.trip.model.TripResponse;
import com.anekasnack.trip.service.TripService;
import com.anekasnack.trip.service.VanLoadingService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.time.LocalDate;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = TripController.class, properties = {
        "app.jwt.secret=test-secret-untuk-webmvctest-minimal-32-byte-0123456789",
        "app.jwt.access-ttl=1h",
        "app.jwt.refresh-ttl=30d",
        "app.auth.cookie-secure=false"
})
@Import({SecurityConfig.class, RestAuthenticationEntryPoint.class,
        GlobalExceptionHandler.class, SessionCookieProperties.class})
class TripControllerTest extends ControllerTestSupport {

    @MockitoBean
    private TripService tripService;
    @MockitoBean
    private VanLoadingService vanLoadingService;

    @Test
    void tanpaTokenDitolak401() throws Exception {
        mockMvc.perform(get("/api/trips"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errors.code").value("AUTH_TOKEN_INVALID"));
    }

    @Test
    @DisplayName("gudang tidak boleh MEMBUAT trip — itu wewenang owner")
    void gudangTidakBolehMembuatTrip() throws Exception {
        mockMvc.perform(post("/api/trips")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("WAREHOUSE_STAFF", "stock:movement"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bodyBuatTrip()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.code").value("PERMISSION_DENIED"));
    }

    @Test
    @DisplayName("owner tanpa trip:close tidak boleh menutup trip meski boleh membuatnya")
    void tripCreateTidakMemberiHakMenutup() throws Exception {
        mockMvc.perform(post("/api/trips/" + UUID.randomUUID() + "/close")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "trip:create"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"cashDeposited\":0,\"createdTz\":\"Asia/Jakarta\"}"))
                .andExpect(status().isForbidden());
    }

    /**
     * Body-nya sengaja SAH. Validasi {@code @Valid} berjalan saat argumen di-resolve,
     * yaitu SEBELUM {@code @PreAuthorize} yang menempel di method — body cacat akan
     * menjawab 400 dan gerbang izinnya tidak pernah teruji.
     */
    @Test
    @DisplayName("muat van dijaga van_loading:create, bukan trip:create")
    void muatVanDijagaIzinGudang() throws Exception {
        mockMvc.perform(post("/api/trips/" + UUID.randomUUID() + "/van-loadings")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "trip:create"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bodyMuatVan()))
                .andExpect(status().isForbidden());
    }

    /**
     * Pemisahan V003 §9.11: `stock:movement` juga membuka POST /stock/movements — mutasi
     * manual tanpa dokumen. Selama muat van memakainya, "boleh memuat van" diam-diam
     * berarti "boleh mengarang saldo stok".
     */
    @Test
    @DisplayName("stock:movement TIDAK lagi memberi hak memuat van")
    void stockMovementTidakMemberiHakMuatVan() throws Exception {
        mockMvc.perform(post("/api/trips/" + UUID.randomUUID() + "/van-loadings")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("WAREHOUSE_STAFF", "stock:movement"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bodyMuatVan()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.code").value("PERMISSION_DENIED"));
    }

    /**
     * Alasan pemisahan yang sama seperti {@code van_loading:create} vs
     * {@code stock:movement}: selama riwayat packing list ikut dijaga {@code trip:read},
     * hak membacanya mustahil dicabut tanpa sekaligus mencabut hak membaca daftar trip.
     */
    @Test
    @DisplayName("riwayat muat van dijaga van_loading:read, bukan trip:read")
    void riwayatMuatVanDijagaIzinSendiri() throws Exception {
        mockMvc.perform(get("/api/trips/" + UUID.randomUUID() + "/van-loadings")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "trip:read")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.code").value("PERMISSION_DENIED"));
    }

    /**
     * Kebalikannya juga harus benar: izin BACA tidak boleh diam-diam memberi hak MEMUAT.
     * Keduanya satu keluarga, dan keluarga yang sama bukan alasan berbagi hak.
     */
    @Test
    @DisplayName("van_loading:read TIDAK memberi hak memuat van")
    void vanLoadingReadTidakMemberiHakMemuat() throws Exception {
        mockMvc.perform(post("/api/trips/" + UUID.randomUUID() + "/van-loadings")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("WAREHOUSE_STAFF", "van_loading:read"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bodyMuatVan()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.code").value("PERMISSION_DENIED"));
    }

    @Test
    @DisplayName("gudang ber-van_loading:read boleh membaca riwayat muat")
    void gudangBolehMembacaRiwayatMuatVan() throws Exception {
        UUID tripId = UUID.randomUUID();
        when(vanLoadingService.list(tripId)).thenReturn(java.util.List.of());

        mockMvc.perform(get("/api/trips/" + tripId + "/van-loadings")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("WAREHOUSE_STAFF", "van_loading:read")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));
    }

    @Test
    @DisplayName("createdTz absen → 400 ber-errors.fields, bukan 500")
    void createdTzWajib() throws Exception {
        mockMvc.perform(post("/api/trips")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "trip:create"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"routeId\":\"" + UUID.randomUUID() + "\",\"salesUserId\":\""
                                + UUID.randomUUID() + "\",\"vanLocationId\":\"" + UUID.randomUUID()
                                + "\",\"plannedStartDate\":\"2026-08-20\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.fields.createdTz").exists());
    }

    @Test
    @DisplayName("createdTz berbentuk offset ('GMT+7') ditolak — hanya id wilayah IANA")
    void createdTzHarusIdWilayah() throws Exception {
        mockMvc.perform(post("/api/trips")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "trip:create"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bodyBuatTrip().replace("Asia/Jakarta", "GMT+7")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.fields.createdTz").exists());
    }

    @Test
    @DisplayName("status bukan anggota enum → 400 bernama field, bukan 500")
    void statusSalahBentukDitolak400() throws Exception {
        mockMvc.perform(get("/api/trips?status=BERJALAN")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "trip:read")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.fields.status").exists());
    }

    /**
     * Inti pemisahan V003 §9.11: gudang harus bisa MEMILIH trip yang mau dimuat vannya,
     * tanpa pernah bisa membuat trip. Selama keduanya satu izin, layar muat van tidak
     * punya pintu masuk sama sekali.
     */
    @Test
    @DisplayName("gudang ber-trip:read boleh membaca daftar trip")
    void gudangBolehMembacaDaftarTrip() throws Exception {
        mockMvc.perform(get("/api/trips")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("WAREHOUSE_STAFF", "trip:read")))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("trip:create TIDAK memberi hak baca — sisi baca izinnya sendiri")
    void tripCreateTidakMemberiHakBaca() throws Exception {
        mockMvc.perform(get("/api/trips")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "trip:create")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.code").value("PERMISSION_DENIED"));
    }

    @Test
    @DisplayName("detail trip dijaga trip:read, bukan trip:create")
    void detailDijagaTripRead() throws Exception {
        mockMvc.perform(get("/api/trips/" + UUID.randomUUID())
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "trip:create")))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("owner ber-trip:create bisa membuat trip → 201 PLANNED")
    void ownerBisaMembuatTrip() throws Exception {
        when(tripService.create(any(), any())).thenReturn(new TripResponse(UUID.randomUUID(),
                UUID.randomUUID(), "Rute Aceh", UUID.randomUUID(), "Budi Sales",
                UUID.randomUUID(), TripStatus.PLANNED, LocalDate.of(2026, 8, 20), null,
                null, null, null, "Asia/Jakarta"));

        mockMvc.perform(post("/api/trips")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "trip:create"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bodyBuatTrip()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("PLANNED"))
                .andExpect(jsonPath("$.data.routeName").value("Rute Aceh"));
    }

    // ---------------------------------------------------------------------
    // GET /trips/current — pintu masuk aplikasi sales (§6.1, V003 §9.11).
    // ---------------------------------------------------------------------

    /**
     * Penjaga PALING penting di berkas ini: {@code /trips/current} adalah pola LITERAL
     * dan tidak boleh tertangkap {@code @GetMapping("/{id}")}, yang konversi
     * {@code UUID}-nya pasti gagal. Spring memang mendahulukan literal, tapi urutan
     * pencocokan bukan sesuatu yang layak diasumsikan — kalau ia berubah, gejalanya
     * adalah 400/403 di layar pertama yang dibuka sales tiap pagi.
     *
     * <p>Dibuktikan lewat izinnya: token ini hanya membawa {@code trip:read_own}, yang
     * TIDAK menjaga {@code /{id}}. Kalau permintaannya tersasar ke {@code detail}, hasilnya
     * 403 — bukan 200.</p>
     */
    @Test
    @DisplayName("/trips/current dicocokkan sebagai literal, bukan sebagai /{id}")
    void currentTidakTertangkapPolaId() throws Exception {
        when(tripService.findCurrentForSales(any())).thenReturn(java.util.Optional.empty());

        mockMvc.perform(get("/api/trips/current")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("SALES_STAFF", "trip:read_own")))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("sales ber-trip:read_own melihat tripnya sendiri, TANPA summary")
    void salesMelihatTripSendiri() throws Exception {
        when(tripService.findCurrentForSales(any())).thenReturn(java.util.Optional.of(
                new TripResponse(UUID.randomUUID(), UUID.randomUUID(), "Rute Aceh",
                        UUID.randomUUID(), "Budi Sales", UUID.randomUUID(),
                        TripStatus.IN_PROGRESS, LocalDate.of(2026, 8, 20), null,
                        null, null, null, "Asia/Jakarta")));

        mockMvc.perform(get("/api/trips/current")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("SALES_STAFF", "trip:read_own")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("IN_PROGRESS"))
                .andExpect(jsonPath("$.data.routeName").value("Rute Aceh"))
                // Inilah yang membuat izin ini aman diberikan ke sales: TripResponse
                // tak punya `summary`, jadi kas & piutang tak pernah ikut terkirim.
                .andExpect(jsonPath("$.data.summary").doesNotExist());
    }

    /**
     * Antar-trip adalah keadaan NORMAL, bukan kesalahan. Menjadikannya 404 memaksa klien
     * memperlakukan hari biasa sebagai kegagalan.
     */
    @Test
    @DisplayName("sales tanpa trip berjalan maupun terjadwal → 200 data null, bukan 404")
    void tanpaTripMenjawabNull() throws Exception {
        when(tripService.findCurrentForSales(any())).thenReturn(java.util.Optional.empty());

        mockMvc.perform(get("/api/trips/current")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("SALES_STAFF", "trip:read_own")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data").doesNotExist());
    }

    /**
     * Arah sebaliknya, dan inilah alasan izin ini dibuat terpisah: {@code trip:read_own}
     * TIDAK boleh membuka daftar maupun detail — keduanya yang ditolak V003 untuk sales
     * karena tak menyaring per-pemilik dan membawa kas &amp; piutang seluruh trip.
     */
    @Test
    @DisplayName("trip:read_own TIDAK membuka daftar trip")
    void readOwnTidakMembukaDaftar() throws Exception {
        mockMvc.perform(get("/api/trips")
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("SALES_STAFF", "trip:read_own")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.code").value("PERMISSION_DENIED"));
    }

    @Test
    @DisplayName("trip:read_own TIDAK membuka detail trip mana pun")
    void readOwnTidakMembukaDetail() throws Exception {
        mockMvc.perform(get("/api/trips/" + UUID.randomUUID())
                        .header("Authorization", "Bearer "
                                + tokenDenganIzin("SALES_STAFF", "trip:read_own")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.code").value("PERMISSION_DENIED"));
    }

    /**
     * Dan kebalikannya: {@code trip:read} yang dipegang owner &amp; gudang tidak diam-diam
     * memberi hak memanggil endpoint milik sales. Bukan soal kerahasiaan — {@code current}
     * selalu membalas trip PEMANGGIL, jadi owner yang memanggilnya hanya akan menerima
     * null — melainkan supaya kedua izin tidak lagi menjawab pertanyaan yang sama.
     */
    @Test
    @DisplayName("trip:read TIDAK memberi hak memanggil /trips/current")
    void tripReadTidakMembukaCurrent() throws Exception {
        mockMvc.perform(get("/api/trips/current")
                        .header("Authorization", "Bearer " + tokenDenganIzin("OWNER", "trip:read")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.code").value("PERMISSION_DENIED"));
    }

    private static String bodyMuatVan() {
        return "{\"sourceLocationId\":\"" + UUID.randomUUID() + "\",\"items\":[{"
                + "\"packageType\":\"KARDUS\",\"productId\":\"" + UUID.randomUUID()
                + "\",\"qty\":100,\"condition\":\"GOOD\"}],\"createdTz\":\"Asia/Jakarta\"}";
    }

    private static String bodyBuatTrip() {
        return "{\"routeId\":\"" + UUID.randomUUID() + "\",\"salesUserId\":\"" + UUID.randomUUID()
                + "\",\"vanLocationId\":\"" + UUID.randomUUID()
                + "\",\"plannedStartDate\":\"2026-08-20\",\"createdTz\":\"Asia/Jakarta\"}";
    }
}
