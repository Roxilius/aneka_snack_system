package com.anekasnack.trip.controller;

import com.anekasnack.common.idempotency.Idempotent;
import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.trip.entity.CargoShipmentStatus;
import com.anekasnack.trip.model.CargoPickupRequest;
import com.anekasnack.trip.model.CargoPickupResponse;
import com.anekasnack.trip.model.CargoShipmentResponse;
import com.anekasnack.trip.model.CreateCargoShipmentRequest;
import com.anekasnack.trip.service.CargoService;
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

import java.util.UUID;

/**
 * Cargo (API_CONTRACT §6.2).
 *
 * <p>Tiga izin berbeda untuk tiga pelaku berbeda: gudang MENGIRIM ({@code cargo:create}),
 * sales MENGAMBIL ({@code cargo:pickup}), keduanya MEMBACA ({@code cargo:read}).
 * Pembagiannya sama dengan {@code topup:create} vs {@code topup:fulfill} — yang mengajukan
 * dan yang mengerjakan dipisah.</p>
 */
@Slf4j
@RestController
@RequestMapping("/api/cargo/shipments")
@RequiredArgsConstructor
public class CargoController {

    private final CargoService cargoService;

    @PostMapping
    @PreAuthorize("hasAuthority('cargo:create')")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<CargoShipmentResponse> create(
            @Valid @RequestBody CreateCargoShipmentRequest request,
            Authentication authentication, HttpServletRequest http) {
        return ApiResponse.created(
                cargoService.createShipment(request, UUID.fromString(authentication.getName())),
                "Kiriman cargo berhasil dibuat", http.getRequestURI());
    }

    /**
     * Idempotent: dijalankan sales di loket lewat jaringan seluler yang mudah putus, dan
     * pengiriman ulang tanpa penjaga akan memindahkan stok transit → van dua kali.
     */
    @PostMapping("/{id}/pickup")
    @PreAuthorize("hasAuthority('cargo:pickup')")
    @Idempotent
    public ApiResponse<CargoPickupResponse> pickup(@PathVariable UUID id,
                                                   @Valid @RequestBody CargoPickupRequest request,
                                                   Authentication authentication,
                                                   HttpServletRequest http) {
        return ApiResponse.ok(
                cargoService.pickup(id, request, UUID.fromString(authentication.getName())),
                "Cargo berhasil diambil", http.getRequestURI());
    }

    /**
     * Daftar kiriman — dilihat gudang &amp; owner secara penuh, sales hanya miliknya.
     *
     * <p>Dua izin, satu endpoint. {@code cargo:read} (owner &amp; gudang) melihat seluruh
     * kiriman; {@code cargo:read_own} (sales) dipaksa tersaring ke trip miliknya. Yang
     * menentukan lingkup adalah TOKEN, tidak pernah {@code tripId} — parameter itu bisa
     * diisi id trip orang lain, dan sebelum 21 Agu 2026 menghilangkannya justru
     * mengembalikan seluruh kiriman semua sales dalam satu permintaan. Sejak daftar ini
     * ikut membawa {@code pickupNotes} dan selisih terima, yang bocor lewat celah itu
     * bukan lagi sekadar surat jalan.</p>
     *
     * <p>Bukan endpoint terpisah seperti {@code /trips/current}: mobile sudah memanggil
     * rute ini dengan {@code ?tripId=} trip berjalan, dan hasilnya identik sebelum maupun
     * sesudah penyaringan — jadi bentuk ini menutup celahnya tanpa mengubah satu pun
     * layar.</p>
     */
    @GetMapping
    @PreAuthorize("hasAnyAuthority('cargo:read', 'cargo:read_own')")
    public ApiResponse<PageResponse<CargoShipmentResponse>> list(
            @RequestParam(required = false) UUID tripId,
            @RequestParam(required = false) CargoShipmentStatus status,
            @ParameterObject @PageableDefault(size = 20) Pageable pageable,
            Authentication authentication,
            HttpServletRequest http) {
        return ApiResponse.ok(
                cargoService.list(tripId, status, ownershipScope(authentication), pageable),
                "Operation successful", http.getRequestURI());
    }

    /**
     * Batas kepemilikan pemanggil: {@code null} = boleh melihat semua.
     *
     * <p>Ia diturunkan dari OTORITAS, bukan dari nama peran — peran bisa ditambah lewat
     * layar Pengguna, dan cek ber-nama-peran akan diam-diam menutup akses staf baru yang
     * izinnya sudah benar. Tinggal di controller karena inilah satu-satunya lapisan yang
     * mengenal Spring Security; yang diterima service sudah berupa fakta biasa.</p>
     */
    private static UUID ownershipScope(Authentication authentication) {
        boolean melihatSemua = authentication.getAuthorities().stream()
                .anyMatch(a -> "cargo:read".equals(a.getAuthority()));
        return melihatSemua ? null : UUID.fromString(authentication.getName());
    }

    /**
     * Satu kiriman — sumber halaman rincian di web gudang.
     *
     * <p>Izin {@code cargo:read}, sama dengan daftarnya: isinya bagian dari daftar yang
     * sama, jadi gate yang lebih ketat di sini hanya akan menolak pengguna yang barusan
     * membaca angka itu juga di kartunya.</p>
     */
    @GetMapping("/{id}")
    @PreAuthorize("hasAnyAuthority('cargo:read', 'cargo:read_own')")
    public ApiResponse<CargoShipmentResponse> get(@PathVariable UUID id,
                                                  Authentication authentication,
                                                  HttpServletRequest http) {
        return ApiResponse.ok(cargoService.get(id, ownershipScope(authentication)),
                "Operation successful", http.getRequestURI());
    }
}
