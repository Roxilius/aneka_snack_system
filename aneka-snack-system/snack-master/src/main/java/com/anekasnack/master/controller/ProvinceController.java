package com.anekasnack.master.controller;

import com.anekasnack.master.model.ProvinceResponse;
import com.anekasnack.master.service.ProvinceService;
import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.common.web.PageResponse;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Pageable;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.web.PageableDefault;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

/**
 * Provinsi (API_CONTRACT §4.8) — data referensi baca-saja untuk dropdown outlet.
 *
 * <p>Dijaga {@code isAuthenticated()}, bukan {@code outlet:read}: daftar provinsi tidak
 * mengungkap apa pun tentang outlet, dan mengikatnya ke izin outlet akan mengunci layar
 * lain yang nanti memerlukannya (rute, alamat pelanggan) di balik izin yang salah.</p>
 *
 * <p>Paginated + {@code ?search} seperti master list lain — dropdown menampilkan 6 dan
 * mencari sisanya di server, sehingga mekanismenya sama persis untuk daftar 38 baris
 * (provinsi) maupun ribuan baris (outlet) tanpa komponen klien tahu bedanya.</p>
 */
@Slf4j
@RestController
@RequestMapping("/api/provinces")
@RequiredArgsConstructor
public class ProvinceController {

    private final ProvinceService provinceService;

    /**
     * {@code sort = "name"} sebagai DEFAULT, bukan diserahkan ke klien: tanpa itu urutan
     * mengikuti urutan insert seed (Aceh, Sumatera Utara, Sumatera Barat, Riau, …), dan
     * dropdown yang hanya menampilkan 6 dari 38 baris jadi terlihat acak — pengguna
     * kehilangan satu-satunya petunjuk di mana pilihannya berada.
     */
    @GetMapping
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<PageResponse<ProvinceResponse>> list(
            @RequestParam(required = false) String search,
            @ParameterObject @PageableDefault(size = 20, sort = "name") Pageable pageable,
            HttpServletRequest http) {
        return ApiResponse.ok(provinceService.list(search, pageable),
                "Operation successful", http.getRequestURI());
    }

    /** Melabeli filter provinsi yang URL-nya hanya menyimpan id. */
    @GetMapping("/{id}")
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<ProvinceResponse> get(@PathVariable UUID id, HttpServletRequest http) {
        return ApiResponse.ok(provinceService.get(id), "Operation successful", http.getRequestURI());
    }
}
