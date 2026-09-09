package com.anekasnack.reporting.controller;

import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.reporting.model.CreateReportExportRequest;
import com.anekasnack.reporting.model.ReportExportFile;
import com.anekasnack.reporting.model.ReportExportResponse;
import com.anekasnack.reporting.service.ReportExportService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

/**
 * Ekspor laporan (UC-O-26, API_CONTRACT §19).
 *
 * <p><b>{@code POST} membalas JOB, bukan berkas.</b> Perakitannya berjalan di latar dan layar
 * riwayat yang menunggunya — permintaan HTTP yang menahan sampai berkasnya jadi akan kehabisan
 * waktu tepat pada periode terpanjang, yakni permintaan yang paling berharga.</p>
 *
 * <p><b>Identitas selalu dari TOKEN, tidak pernah dari query param.</b> Seluruh endpoint di
 * sini berlingkup pemilik job, dan lingkup yang bisa disebutkan pemanggil bukan lingkup sama
 * sekali.</p>
 *
 * <p>Dijaga {@code report:export} — izin yang SAMA dengan gate menu Laporan di web, sehingga
 * pengguna yang lolos menu tidak menemui 403 di dalam layar.</p>
 */
@RestController
@RequestMapping("/api/report-exports")
@RequiredArgsConstructor
public class ReportExportController {

    private final ReportExportService reportExportService;

    /**
     * Buat job ekspor.
     *
     * <p>SENGAJA tanpa {@code @Idempotent}: dua permintaan yang sama menghasilkan dua berkas
     * identik dan tak menyentuh satu pun data — bukan kerusakan, hanya satu baris riwayat
     * berlebih yang bisa diabaikan owner. Alasan yang sama dengan {@code POST /files/presign}.</p>
     */
    @PostMapping
    @PreAuthorize("hasAuthority('report:export')")
    public ApiResponse<ReportExportResponse> create(
            @Valid @RequestBody CreateReportExportRequest request,
            Authentication authentication,
            HttpServletRequest http) {
        return ApiResponse.ok(
                reportExportService.create(request, UUID.fromString(authentication.getName())),
                "Operation successful", http.getRequestURI());
    }

    /**
     * Riwayat ekspor MILIK pemanggil, terbaru dulu.
     *
     * <p>Halaman kecil (10) karena layarnya menyegar diri tiap sepuluh detik selama masih ada
     * job berjalan: yang dicari owner adalah beberapa ekspor terakhirnya, bukan seluruh
     * riwayat.</p>
     */
    @GetMapping
    @PreAuthorize("hasAuthority('report:export')")
    public ApiResponse<PageResponse<ReportExportResponse>> list(
            // Tanpa @ParameterObject: springdoc bukan dependency modul ini, dan menambahnya
            // demi satu anotasi Swagger berarti seluruh modul memikulnya. Yang hilang cuma
            // render page/size/sort sebagai query param di dokumentasi.
            @PageableDefault(size = 10, sort = "createdAt", direction = Sort.Direction.DESC)
            Pageable pageable,
            Authentication authentication,
            HttpServletRequest http) {
        return ApiResponse.ok(
                reportExportService.list(UUID.fromString(authentication.getName()), pageable),
                "Operation successful", http.getRequestURI());
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('report:export')")
    public ApiResponse<ReportExportResponse> get(
            @PathVariable UUID id,
            Authentication authentication,
            HttpServletRequest http) {
        return ApiResponse.ok(
                reportExportService.get(id, UUID.fromString(authentication.getName())),
                "Operation successful", http.getRequestURI());
    }

    /**
     * Unduh berkasnya.
     *
     * <p><b>SATU-SATUNYA endpoint di repo ini yang balasannya BUKAN {@code ApiResponse}</b>, dan
     * itu memang harus: yang diunduh browser adalah BYTE berkas, bukan JSON yang membungkusnya.
     * Membungkusnya tetap dalam amplop berarti klien harus men-decode base64 sebesar
     * berkasnya — di memori, untuk sesuatu yang seharusnya dialirkan.</p>
     *
     * <p><b>KEGAGALANNYA tetap JSON</b>, dari {@code GlobalExceptionHandler} — 404 job tak
     * ditemukan, 409 belum siap, 410 berkas sudah disapu. Itu yang harus diantisipasi proxy di
     * sisi web: tautan {@code <a download>} yang menerima envelope JSON akan menyimpannya
     * sebagai berkas .xlsx yang rusak, tanpa satu pun pesan.</p>
     *
     * <p><b>Nama berkas diteruskan apa adanya dari job</b>, tidak dirakit ulang di sini: dua
     * tempat yang menyusun nama berkas pasti menyimpang suatu hari, dan yang menyimpang adalah
     * nama berkas yang diserahkan ke akuntan. {@code filename*=UTF-8''…} disetel berdampingan
     * dengan {@code filename=} karena nama laporannya berbahasa Indonesia.</p>
     */
    @GetMapping("/{id}/download")
    @PreAuthorize("hasAuthority('report:export')")
    public ResponseEntity<ByteArrayResource> download(
            @PathVariable UUID id,
            Authentication authentication) {
        ReportExportFile file =
                reportExportService.download(id, UUID.fromString(authentication.getName()));
        String encoded = URLEncoder.encode(file.fileName(), StandardCharsets.UTF_8)
                .replace("+", "%20");
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(file.contentType()))
                .contentLength(file.content().length)
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"" + file.fileName() + "\"; "
                                + "filename*=UTF-8''" + encoded)
                // Berkas laporan keuangan tidak boleh mengendap di cache perantara mana pun.
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(new ByteArrayResource(file.content()));
    }
}
