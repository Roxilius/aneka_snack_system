package com.anekasnack.platform.controller;

import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.platform.client.FileStorageClient;
import com.anekasnack.platform.config.StorageProperties;
import com.anekasnack.platform.model.PresignRequest;
import com.anekasnack.platform.model.PresignResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Penyimpanan berkas bukti lapangan (API_CONTRACT §17) — melunasi TECH_DEBT T-13/T-17.
 *
 * <p><b>Berkasnya tidak pernah lewat sini.</b> Endpoint ini hanya menerbitkan izin unggah
 * berumur pendek; klien meng-{@code PUT} isinya langsung ke penyimpanan. Karena itu tidak
 * ada {@code multipart} di seluruh backend — bentuk yang sempat direncanakan §7.2/§10.A.1/
 * §11.5/§12.1 diganti presign 21 Agu 2026. Akibatnya foto sebesar apa pun tidak pernah
 * melewati memori aplikasi, dan sales bisa mengunggah bukti tanpa menahan dokumennya.</p>
 *
 * <p><b>Izin {@code file:upload}, keluarga tersendiri</b> (V003, 21 Agu 2026). Bukan
 * menumpang izin dokumen pemakainya: satu endpoint melayani lima jenis dokumen milik tiga
 * peran, jadi menumpang berarti memilih salah satu dan menutup pintu bagi peran lain. Ia
 * juga sengaja ber-action {@code upload}, bukan {@code read} — aturan seed V003 menyapu
 * {@code action IN (…,'read')} ke gudang dan sales, sehingga izin ber-action {@code read}
 * terbagi diam-diam.</p>
 *
 * <p><b>TIDAK ber-{@code @Idempotent}.</b> Permintaan yang sama HARUS menghasilkan key baru:
 * dua foto berbeda yang kebetulan dikirim dengan kunci idempotensi yang sama akan berbagi
 * satu key dan saling menimpa. Lagi pula responsnya berumur pendek — meng-cache-nya berarti
 * mengembalikan URL yang sudah mati kepada pemanggil berikutnya.</p>
 */
@Slf4j
@RestController
@RequestMapping("/api/files")
@RequiredArgsConstructor
public class FileController {

    private final FileStorageClient fileStorageClient;
    private final StorageProperties storageProperties;

    @PostMapping("/presign")
    @PreAuthorize("hasAuthority('file:upload')")
    public ApiResponse<PresignResponse> presign(@Valid @RequestBody PresignRequest request,
                                                HttpServletRequest http) {
        PresignResponse data = new PresignResponse(
                fileStorageClient.presign(request.kind(), request.tripId(), request.contentTypes()),
                storageProperties.maxSizeBytes());
        log.info("Presign request: kind={}, tripId={}, files={}", request.kind(), request.tripId(), request.contentTypes().size());
        return ApiResponse.ok(data, "Operation successful", http.getRequestURI());
    }
}
