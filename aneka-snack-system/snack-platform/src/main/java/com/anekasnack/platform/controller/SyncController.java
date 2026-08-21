package com.anekasnack.platform.controller;

import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.platform.model.SyncPullResponse;
import com.anekasnack.platform.service.SyncService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

/**
 * Sinkronisasi offline aplikasi sales (API_CONTRACT §15, UC-S-02) — melunasi TECH_DEBT
 * T-3.
 *
 * <p>Hanya PULL. Push sengaja tidak punya endpoint agregat: mutasi dikirim lewat endpoint
 * aslinya satu per satu, berurutan menurut ketergantungan (§15.2–§15.3), masing-masing
 * ber-{@code X-Idempotency-Key}. Menggabungkannya menjadi satu {@code /sync/push} berarti
 * satu transaksi besar yang gagal seluruhnya karena satu dokumen ditolak.</p>
 */
@Slf4j
@RestController
@RequestMapping("/api/sync")
@RequiredArgsConstructor
public class SyncController {

    private final SyncService syncService;

    /**
     * Paket data offline untuk sales pemilik token (§15.1).
     *
     * <p><b>Cukup TERAUTENTIKASI, tanpa {@code @PreAuthorize}.</b> Ini satu-satunya
     * endpoint baca yang begitu, dan bukan kelalaian: isinya adalah bekal kerja pemilik
     * token SENDIRI, dirakit dari trip miliknya sendiri — tidak ada yang bisa dibaca di
     * sini yang tidak sudah menjadi haknya. Menuntut izin tersendiri berarti seorang sales
     * yang lupa diberi izin itu tidak bisa bekerja sama sekali, padahal seluruh isi
     * paketnya sudah boleh ia lihat satu per satu lewat endpoint lain (UC-S-02 menyebut
     * "(terautentikasi)").</p>
     *
     * <p><b>Identitas sales diambil dari TOKEN, tidak pernah dari parameter</b> — pola
     * yang sama persis dengan {@code GET /trips/current} dan {@code GET /dashboard/sales}.
     * Ini bukan penjagaan tambahan melainkan BENTUK: tanpa parameter yang bisa diisi,
     * seorang sales secara konstruksi mustahil menarik pelanggan, piutang, dan tagihan
     * milik sales lain. Menambahkan {@code ?salesUserId=} akan membuka kebocoran itu tanpa
     * butuh satu pun bug.</p>
     *
     * <h2>{@code since} DITERIMA, tetapi TIDAK MENYARING apa pun</h2>
     * <p>Server selalu mengirim potret PENUH. Ini keputusan sadar, bukan delta yang belum
     * jadi, dan sengaja ditulis di sini supaya kontributor berikutnya tidak memperlakukan
     * perilaku ini sebagai bug.</p>
     *
     * <p>Delta yang benar menuntut DUA hal yang belum dipenuhi sistem ini: (1)
     * {@code updated_at} yang benar-benar terawat di SETIAP tabel sumber — perubahan pada
     * tabel yang luput tidak akan pernah sampai ke perangkat; dan (2) TOMBSTONE untuk baris
     * yang dihapus — tanpa itu produk yang sudah dinonaktifkan dan outlet yang sudah
     * ditutup menetap selamanya di ponsel, sebab "hilang dari hasil" tidak bisa dibedakan
     * dari "tidak berubah". Keduanya gagal DIAM-DIAM: tidak ada galat, tidak ada tanda di
     * layar, hanya perangkat yang perlahan bercerita tentang dunia yang sudah tidak ada.
     * Potret penuh yang berukuran puluhan kilobyte jauh lebih murah daripada risiko itu.</p>
     *
     * <p>Parameternya tetap DITERIMA — dan klien sudah mengirimnya sejak sekarang — supaya
     * delta bisa ditegakkan kelak tanpa mengubah bentuk permintaan maupun respons.</p>
     *
     * <p>Sengaja bertipe {@code String} dan TIDAK diurai menjadi {@code LocalDateTime}:
     * mengurai nilai yang tidak dipakai hanya bisa menghasilkan satu hal baru, yaitu 400
     * atas parameter yang tak berpengaruh apa-apa — sinkronisasi yang gagal total karena
     * sebuah format tanggal yang tidak pernah dibaca. Saat delta digarap, di sinilah
     * penguraiannya ditambahkan.</p>
     */
    @GetMapping("/pull")
    public ApiResponse<SyncPullResponse> pull(
            @RequestParam(required = false) String since,
            Authentication authentication,
            HttpServletRequest http) {
        UUID salesUserId = UUID.fromString(authentication.getName());
        log.debug("Sync pull untuk sales {} (since={} — diterima, tidak menyaring)",
                salesUserId, since);
        return ApiResponse.ok(syncService.pull(salesUserId),
                "Operation successful", http.getRequestURI());
    }
}
