package com.anekasnack.trip.controller;

import com.anekasnack.common.idempotency.Idempotent;
import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.trip.entity.TripStatus;
import com.anekasnack.trip.model.CloseTripRequest;
import com.anekasnack.trip.model.CreateTripRequest;
import com.anekasnack.trip.model.CreateVanLoadingRequest;
import com.anekasnack.trip.model.TripClosureResponse;
import com.anekasnack.trip.model.TripDetailResponse;
import com.anekasnack.trip.model.TripResponse;
import com.anekasnack.trip.model.VanLoadingResponse;
import com.anekasnack.trip.service.TripService;
import com.anekasnack.trip.service.VanLoadingService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

/**
 * Trip &amp; muat van (API_CONTRACT §6.1).
 *
 * <p>Izinnya sengaja BERBEDA per aksi, bukan satu izin untuk seluruh controller: membuat
 * dan menutup trip milik owner ({@code trip:create}/{@code trip:close}), membaca milik
 * keduanya ({@code trip:read}), memuat van milik gudang ({@code van_loading:create}),
 * dan membaca trip SENDIRI milik sales ({@code trip:read_own}). Menyatukannya berarti
 * gudang bisa menutup trip, owner harus diberi izin memindahkan stok, atau sales ikut
 * melihat kas seluruh trip. Kelimanya dipisah di V003 §9.11 — lihat alasan masing-masing
 * di {@link #list}, {@link #current}, dan {@link #loadVan}.</p>
 */
@Slf4j
@RestController
@RequestMapping("/api/trips")
@RequiredArgsConstructor
public class TripController {

    private final TripService tripService;
    private final VanLoadingService vanLoadingService;

    @PostMapping
    @PreAuthorize("hasAuthority('trip:create')")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<TripResponse> create(@Valid @RequestBody CreateTripRequest request,
                                            Authentication authentication,
                                            HttpServletRequest http) {
        return ApiResponse.created(
                tripService.create(request, UUID.fromString(authentication.getName())),
                "Trip berhasil dibuat", http.getRequestURI());
    }

    /**
     * Dijaga {@code trip:read}, izin baca TERSENDIRI.
     *
     * <p>Sebelumnya {@code trip:create}, dengan alasan "yang boleh membuat trip adalah
     * yang boleh melihat daftarnya, dan menambah {@code trip:read} berarti satu izin
     * lagi yang harus di-seed tanpa menjawab pertanyaan baru". Alasan itu gugur begitu
     * layar gudang digarap, sebab pertanyaan barunya memang muncul: <b>muat van adalah
     * pekerjaan gudang</b> ({@code POST /trips/{id}/van-loadings}, {@code stock:movement})
     * dan gudang harus bisa MEMILIH trip mana yang dimuat — sementara membuat trip tetap
     * wewenang Owner. Selama keduanya satu izin, staf gudang tidak punya satu pun cara
     * sah membaca daftar trip, sehingga layar muat van tak punya pintu masuk sama sekali.</p>
     *
     * <p>{@code trip:read} diberikan ke OWNER + WAREHOUSE_STAFF saja (V003 §9.11), TIDAK
     * ke sales: endpoint ini tak menyaring per-pemilik.</p>
     */
    @GetMapping
    @PreAuthorize("hasAuthority('trip:read')")
    public ApiResponse<PageResponse<TripResponse>> list(
            @RequestParam(required = false) UUID salesUserId,
            @RequestParam(required = false) TripStatus status,
            @ParameterObject @PageableDefault(size = 20) Pageable pageable,
            HttpServletRequest http) {
        return ApiResponse.ok(tripService.list(salesUserId, status, pageable),
                "Operation successful", http.getRequestURI());
    }

    /**
     * Trip yang sedang dijalani PEMANGGIL — pintu masuk aplikasi sales (§6.1).
     *
     * <p>Dijaga {@code trip:read_own}, izin TERSENDIRI, dan sengaja bukan {@code trip:read}.
     * V003 §9.11 menolak memberikan {@code trip:read} kepada sales dengan dua alasan yang
     * masih berlaku persis: {@link #list} tidak menyaring per-pemilik, dan {@link #detail}
     * membawa {@code summary} berisi kas &amp; piutang SELURUH trip. Endpoint ini menutup
     * keduanya bukan dengan menambal, melainkan dengan bentuk: {@code salesUserId} diambil
     * dari token dan tidak pernah dari parameter, sehingga sales secara konstruksi mustahil
     * menanyakan trip orang lain — dan yang dibalas {@link TripResponse}, yang memang tidak
     * punya {@code summary}.</p>
     *
     * <p>Action izinnya {@code read_own}, bukan {@code read}: aturan seed V003 menyapu
     * {@code p.action IN (…, 'read')} untuk gudang &amp; sales, jadi izin ber-action
     * {@code read} yang ditambahkan di sana akan ikut terbagi diam-diam.</p>
     *
     * <p>Membalas {@code data: null} ketika sales tidak sedang menjalani maupun menunggu
     * trip, BUKAN 404: itu keadaan normal setiap pergantian trip, dan menjadikannya
     * kesalahan memaksa klien memperlakukan hari biasa sebagai kegagalan.</p>
     */
    @GetMapping("/current")
    @PreAuthorize("hasAuthority('trip:read_own')")
    public ApiResponse<TripResponse> current(Authentication authentication,
                                             HttpServletRequest http) {
        return ApiResponse.ok(
                tripService.findCurrentForSales(UUID.fromString(authentication.getName()))
                        .orElse(null),
                "Operation successful", http.getRequestURI());
    }

    /**
     * {@code trip:read} dengan alasan yang sama seperti {@link #list} — gudang membuka
     * halaman muat van lewat id trip, dan tanpa detailnya layar itu tak bisa menyebut
     * rute maupun sales yang sedang dilayaninya.
     *
     * <p>Dideklarasikan SESUDAH {@link #current}: {@code /trips/current} harus dicocokkan
     * sebagai pola literal, bukan tertangkap {@code {id}} yang konversi {@code UUID}-nya
     * pasti gagal. Spring memang mendahulukan pola literal, tapi urutan berkas ini menjaga
     * niatnya tetap terbaca — dan {@code TripControllerTest} membuktikannya.</p>
     */
    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('trip:read')")
    public ApiResponse<TripDetailResponse> detail(@PathVariable UUID id, HttpServletRequest http) {
        return ApiResponse.ok(tripService.detail(id), "Operation successful",
                http.getRequestURI());
    }

    /**
     * Dijaga {@code van_loading:create}, keluarga izin SENDIRI.
     *
     * <p>Sebelumnya {@code stock:movement} — izin yang juga membuka
     * {@code POST /stock/movements}, yaitu mutasi manual tanpa dokumen ({@code docNo} dan
     * {@code refId} sengaja null di {@code StockMovementServiceImpl.createManual}). Selama
     * keduanya satu izin, "boleh memuat van" diam-diam berarti "boleh mengarang saldo stok
     * tanpa jejak yang bisa dilacak balik". Muat van menerbitkan dokumennya sendiri
     * ({@code trip.trip_van_loadings}), jadi ia layak keluarga sendiri — sejajar dengan
     * {@code cargo:create} dan {@code titip:create} (V003 §9.11).</p>
     */
    @PostMapping("/{id}/van-loadings")
    @PreAuthorize("hasAuthority('van_loading:create')")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<VanLoadingResponse> loadVan(@PathVariable UUID id,
                                                   @Valid @RequestBody CreateVanLoadingRequest request,
                                                   Authentication authentication,
                                                   HttpServletRequest http) {
        return ApiResponse.created(
                vanLoadingService.create(id, request, UUID.fromString(authentication.getName())),
                "Muat van berhasil dicatat", http.getRequestURI());
    }

    /**
     * Riwayat muat van — {@code van_loading:read}, keluarga yang sama dengan tulisnya.
     *
     * <p>Bukan menumpang {@code trip:read}: itu mengulang persis cacat yang V003 §9.11
     * perbaiki — satu izin menjaga dua sumber daya, sehingga hak membaca packing list
     * mustahil dicabut tanpa sekaligus mencabut hak membaca daftar trip. Bukan pula
     * {@code stock:view}: saldo stok menjawab pertanyaan yang BERBEDA, sebab movement
     * diagregasi per (produk, kondisi) sehingga "178 pcs sanjai" tak lagi menyebut
     * Kardus A dan Kardus B — padahal label kemasan itulah yang dicocokkan orang
     * terhadap barang fisik.</p>
     *
     * <p>Diberikan ke OWNER + WAREHOUSE_STAFF: owner perlu tahu kenapa sebuah trip belum
     * bisa ditutup, gudang perlu tahu van sudah berisi apa sebelum memuat susulan.</p>
     */
    @GetMapping("/{id}/van-loadings")
    @PreAuthorize("hasAuthority('van_loading:read')")
    public ApiResponse<List<VanLoadingResponse>> vanLoadings(@PathVariable UUID id,
                                                             HttpServletRequest http) {
        return ApiResponse.ok(vanLoadingService.list(id), "Operation successful",
                http.getRequestURI());
    }

    /**
     * Idempotent: menutup trip menerbitkan nomor dokumen dan mengunci statusnya permanen,
     * jadi pengiriman ulang akibat jaringan putus tidak boleh melahirkan penutupan kedua.
     */
    @PostMapping("/{id}/close")
    @PreAuthorize("hasAuthority('trip:close')")
    @Idempotent
    public ApiResponse<TripClosureResponse> close(@PathVariable UUID id,
                                                  @Valid @RequestBody CloseTripRequest request,
                                                  Authentication authentication,
                                                  HttpServletRequest http) {
        return ApiResponse.ok(
                tripService.close(id, request, UUID.fromString(authentication.getName())),
                "Trip berhasil ditutup", http.getRequestURI());
    }
}
