package com.anekasnack.sales.controller;

import com.anekasnack.common.idempotency.Idempotent;
import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.sales.entity.ReceiptStatus;
import com.anekasnack.sales.model.CreateOfficeReceiptRequest;
import com.anekasnack.sales.model.CreateReceiptRequest;
import com.anekasnack.sales.model.ReceiptResponse;
import com.anekasnack.sales.model.VoidReceiptRequest;
import com.anekasnack.sales.service.ReceiptQueryService;
import com.anekasnack.sales.service.ReceiptService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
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

import java.time.LocalDate;
import java.util.UUID;

/**
 * Kuitansi / penerimaan pembayaran — sisi BACA, dibuka 14 Agu 2026 (API_CONTRACT §8.5).
 *
 * <p>Sebelum ini {@code sales.receipts} sama sekali tak punya endpoint baca: sebuah invoice
 * terlihat LUNAS, tetapi kuitansi yang melunasinya tak bisa ditelusuri lewat jalur mana
 * pun — dan pada invoice yang dibayar SEBAGIAN, tak ada cara mengetahui uangnya masuk
 * kapan dan lewat apa.</p>
 *
 * <p>Daftarnya dijaga {@code invoice:read}, bukan izin baru: kuitansi adalah sisi lain
 * invoice yang sama. Peran yang boleh melihat tagihan boleh melihat pembayarannya —
 * memisahkan izinnya melahirkan layar detail invoice yang menampilkan status LUNAS tanpa
 * boleh menjelaskan sebabnya.</p>
 *
 * <p><b>Dua jalur TULIS dibuka 15 Agu 2026</b>, dan masing-masing berizin SENDIRI —
 * bukan izin daftar di atas: {@code POST /receipts/office} ({@code receipt:create_office},
 * §8.5a) dan {@code POST /receipts/{id}/void} ({@code receipt:void}, §8.8). Keduanya
 * memindahkan uang; melihat kuitansi dan mengubahnya bukan wewenang yang sama.</p>
 *
 * <p><b>{@code POST /receipts} (§8.5, jalur sales lapangan) dibuka 24 Agu 2026</b>,
 * setelah alur kunjungan → slip → invoice mendarat. Ia berizin {@code receipt:create}
 * milik SALES dan menuntut {@code tripId}; jalur kantor tetap berdiri sendiri dan bukan
 * penggantinya.</p>
 */
@RestController
@RequestMapping("/api/receipts")
@RequiredArgsConstructor
public class ReceiptController {

    private final ReceiptQueryService receiptQueryService;
    private final ReceiptService receiptService;

    /**
     * {@code invoiceId} ATAU {@code tripId} ATAU {@code outletId} — salah satu WAJIB;
     * tanpa ketiganya {@code VALIDATION_FAILED}. {@code status} opsional.
     *
     * <p><b>Kenapa berlingkup wajib sementara {@code /foc-transactions} boleh polos.</b>
     * FOC adalah LAPORAN se-perusahaan (UC-O-22) — "berapa banyak barang gratis keluar
     * bulan ini" memang pertanyaan yang mustahil dijawab bila lingkup diwajibkan. Kuitansi
     * adalah LENSA: pertanyaannya selalu "invoice ini dibayar apa", "trip ini menerima
     * berapa", "outlet ini menyetor apa saja". Daftar kuitansi tanpa lingkup berarti
     * membuka SELURUH PENERIMAAN UANG PERUSAHAAN lewat satu URL polos — jauh lebih dari
     * sekadar daftar tak berbatas (TECH_DEBT T-4). Menyamakan keduanya karena "sama-sama
     * daftar" adalah kesimpulan yang paling mudah diambil di sini, dan justru itu yang
     * salah.</p>
     *
     * <p><b>Kuitansi VOID ikut tampil.</b> Ini uang: jejak penerimaan yang pernah dicatat
     * lalu dibatalkan justru bagian yang harus bertahan. Yang wajib mengabaikan VOID adalah
     * perhitungan uang (setoran trip), bukan daftar ini — {@code status} membiarkan
     * pemanggil memilih sendiri.</p>
     *
     * <p><b>{@code dateFrom}/{@code dateTo} opsional dan TIDAK memenuhi syarat lingkup</b>
     * (14 Agu 2026). Keduanya mempersempit, bukan membatasi siapa yang boleh dilihat:
     * rentang tanggal tanpa {@code invoiceId}/{@code tripId}/{@code outletId} tetap membuka
     * seluruh penerimaan uang perusahaan, hanya untuk periode yang lebih pendek. Karena itu
     * permintaan yang cuma membawa tanggal tetap ditolak {@code VALIDATION_FAILED}.</p>
     *
     * <p>Rentangnya disaring atas {@code receivedAt} — kapan uangnya DITERIMA di lapangan —
     * bukan {@code createdAt} yang hanya mencatat kapan barisnya sampai ke database;
     * keduanya berbeda pada kuitansi yang dicatat offline lalu tersinkron belakangan.
     * {@code dateTo} INKLUSIF.</p>
     */
    @GetMapping
    @PreAuthorize("hasAuthority('invoice:read')")
    public ApiResponse<PageResponse<ReceiptResponse>> listReceipts(
            @RequestParam(required = false) UUID invoiceId,
            @RequestParam(required = false) UUID tripId,
            @RequestParam(required = false) UUID outletId,
            @RequestParam(required = false) ReceiptStatus status,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate dateFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate dateTo,
            @ParameterObject @PageableDefault(size = 20) Pageable pageable,
            HttpServletRequest http) {
        return ApiResponse.ok(
                receiptQueryService.listReceipts(invoiceId, tripId, outletId, status,
                        dateFrom, dateTo, pageable),
                "Operation successful", http.getRequestURI());
    }

    /**
     * Mencatat pembayaran yang diterima SALES DI LAPANGAN, di dalam sebuah trip
     * (§8.5, 24 Agu 2026).
     *
     * <p><b>Dua pintu, satu endpoint.</b> Sales menagih dari dalam kunjungan (langkah 5
     * alur outlet) dan dari menu pembayaran yang menyapu piutang lama tanpa singgah resmi.
     * Yang membedakan keduanya hanya terisi-tidaknya {@code activityId} di body — bukan
     * endpoint kedua, sebab aturan uangnya sama persis dan yang disalin akan menyimpang.</p>
     *
     * <p><b>{@code X-Idempotency-Key} DIWAJIBKAN di sini</b>, berbeda dari jalur kantor.
     * Permintaan ini datang dari outbox mobile yang mencoba ulang saat sinyal kembali, dan
     * tanpa kunci itu satu pembayaran yang terkirim dua kali menjadi dua kuitansi — uang
     * yang tak pernah diterima, menutup tagihan yang masih berdiri. Penegakannya di filter
     * idempotency ({@code snack-common}), bukan di sini.</p>
     *
     * <p>Siapa yang menerima uang diambil dari SESI, alasan yang sama dengan jalur kantor:
     * kuitansi yang bisa diatasnamakan orang lain membuat rekonsiliasi setoran menagih
     * sales yang salah.</p>
     */
    @PostMapping
    @Idempotent
    @PreAuthorize("hasAuthority('receipt:create')")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<ReceiptResponse> createReceipt(
            @Valid @RequestBody CreateReceiptRequest request,
            Authentication authentication,
            HttpServletRequest http) {
        UUID salesUserId = UUID.fromString(authentication.getName());
        return ApiResponse.created(receiptService.createFieldReceipt(request, salesUserId),
                "Pembayaran berhasil dicatat", http.getRequestURI());
    }

    /**
     * Mencatat pembayaran yang masuk REKENING/tangan OWNER di kantor — tanpa trip
     * (§8.5a, 15 Agu 2026).
     *
     * <p><b>Kenapa endpoint TERSENDIRI, bukan {@code tripId} opsional di §8.5.</b>
     * Melonggarkan §8.5 membuat permintaan sales yang KEHILANGAN {@code tripId} — bug
     * klien, entri outbox yang rusak — diam-diam melahirkan kuitansi kantor alih-alih
     * ditolak. Izinnya pun beda peruntukan: {@code receipt:create_office} milik owner,
     * {@code receipt:create} milik sales, dan satu endpoint tak bisa menyandang keduanya
     * tanpa membiarkan yang satu menyamar jadi yang lain.</p>
     *
     * <p><b>Dipetakan sebagai path STATIS {@code /office}</b>, dan itu aman berdampingan
     * dengan {@code /{id}/void} di bawahnya: keduanya beda jumlah segmen, jadi
     * {@code /office} tak pernah bisa tertelan sebagai {@code id}.</p>
     *
     * <p><b>{@code X-Idempotency-Key} sengaja TIDAK diwajibkan.</b> Header itu melayani
     * outbox mobile yang mengantre mutasi lalu mengirim ulang saat sinyal kembali; owner
     * di web menekan tombol satu kali dan langsung melihat hasilnya. Mewajibkannya di
     * sini berarti mewajibkan klien web menyimpan kunci yang tak pernah dipakai ulang.</p>
     *
     * <p>Siapa yang menerima uang diambil dari SESI, bukan dari body — {@code
     * receivedByUserId} yang bisa diketik pemanggil membuat setiap kuitansi bisa
     * diatasnamakan orang lain.</p>
     */
    @PostMapping("/office")
    @PreAuthorize("hasAuthority('receipt:create_office')")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<ReceiptResponse> createOfficeReceipt(
            @Valid @RequestBody CreateOfficeReceiptRequest request,
            Authentication authentication,
            HttpServletRequest http) {
        UUID receivedByUserId = UUID.fromString(authentication.getName());
        return ApiResponse.created(receiptService.createOfficeReceipt(request, receivedByUserId),
                "Pembayaran berhasil dicatat", http.getRequestURI());
    }

    /**
     * Membatalkan penerimaan uang yang SALAH DICATAT (§8.8, UC-O-28) — berlaku untuk
     * SEMUA kuitansi, lapangan maupun kantor.
     *
     * <p>Owner-only ({@code receipt:void}, dikecualikan dari sapuan izin SALES_STAFF di
     * V003) dengan pemisahan yang sama seperti top-up: sales mengajukan, owner
     * memutuskan. Yang menentukan bukan sekadar simetri — void receipt <b>tidak
     * menggerakkan stok</b>, jadi penyalahgunaannya tak tertangkap opname van, dan
     * rekonsiliasi setoran pun buta terhadapnya sebab setoran-seharusnya ikut turun
     * sebesar receipt yang dibatalkan.</p>
     *
     * <p>Alasannya WAJIB ({@code @NotBlank}) dan bukan formalitas: void adalah
     * satu-satunya jalan koreksi uang masuk yang tersisa sejak refund dicabut, sehingga
     * kalimat itulah satu-satunya keterangan yang tertinggal.</p>
     *
     * <p>Balasannya kuitansi yang sudah berstatus {@code VOID} beserta alokasinya yang
     * sudah dibalik — bukan {@code 204}. Layar perlu memajang ulang barisnya lengkap
     * dengan {@code voidReason} dan status invoice yang BARU, dan memaksanya memanggil
     * {@code GET /receipts} lagi hanya untuk itu membuat keadaan di layar sempat
     * berbeda dari keadaan di server.</p>
     */
    @PostMapping("/{id}/void")
    @PreAuthorize("hasAuthority('receipt:void')")
    public ApiResponse<ReceiptResponse> voidReceipt(@PathVariable UUID id,
                                                    @Valid @RequestBody VoidReceiptRequest request,
                                                    Authentication authentication,
                                                    HttpServletRequest http) {
        UUID voidedByUserId = UUID.fromString(authentication.getName());
        return ApiResponse.ok(receiptService.voidReceipt(id, request.reason(), voidedByUserId),
                "Pembayaran berhasil dibatalkan", http.getRequestURI());
    }
}
