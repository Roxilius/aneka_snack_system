package com.anekasnack.sales.service;

import com.anekasnack.common.web.PageResponse;
import com.anekasnack.sales.entity.ReceiptStatus;
import com.anekasnack.sales.model.ReceiptResponse;
import org.springframework.data.domain.Pageable;

import java.time.LocalDate;
import java.util.UUID;

/**
 * SISI BACA kuitansi / penerimaan pembayaran (API_CONTRACT §8.5) — dibuka 14 Agu 2026.
 *
 * <p>Sebelum ini {@code sales.receipts} sama sekali tak punya endpoint baca: status LUNAS
 * sebuah invoice terlihat, tetapi kuitansi yang melunasinya tidak bisa ditelusuri lewat
 * jalur mana pun. Berakhiran {@code QueryService} karena sisi TULIS-nya punya kelas
 * sendiri — {@link ReceiptService} (15 Agu 2026), yang seluruh method-nya
 * {@code @Transactional} penuh; menggabungkan keduanya berarti mencabut
 * {@code readOnly = true} dari jalur baca ini.</p>
 */
public interface ReceiptQueryService {

    /**
     * Kuitansi dalam satu lingkup — {@code invoiceId} ATAU {@code tripId} ATAU
     * {@code outletId}, salah satu wajib; tanpa ketiganya {@code VALIDATION_FAILED}.
     *
     * <p><b>Lingkupnya WAJIB, berbeda dari {@code FocQueryService.listFoc} yang sengaja
     * boleh dipanggil polos.</b> Bedanya bukan kelonggaran yang terlupa: FOC adalah
     * LAPORAN se-perusahaan (UC-O-22) — "berapa banyak barang gratis keluar bulan ini"
     * memang pertanyaan yang mustahil dijawab bila lingkup diwajibkan. Kuitansi adalah
     * LENSA: pertanyaannya selalu "invoice ini dibayar apa", "trip ini menerima berapa",
     * "outlet ini menyetor apa saja". Daftar kuitansi tanpa lingkup berarti membuka
     * SELURUH PENERIMAAN UANG PERUSAHAAN lewat satu URL polos — bukan sekadar daftar tak
     * berbatas (TECH_DEBT T-4), melainkan data yang paling sensitif di sistem ini.</p>
     *
     * <p><b>Kuitansi ber-{@code status = VOID} TIDAK dibuang dari daftar.</b> Ini uang:
     * jejak bahwa sebuah penerimaan pernah dicatat lalu dibatalkan justru bagian yang
     * harus bertahan — menyembunyikannya membuat kuitansi yang salah input lenyap tanpa
     * bekas, dan tak ada yang bisa menjelaskan kenapa nomor dokumennya melompat. Yang
     * WAJIB mengabaikan VOID adalah PERHITUNGAN uang ({@code ReceiptRepository.sumByTrips}
     * sudah menyaringnya), bukan daftar ini. Parameter {@code status} yang opsional
     * membiarkan pemanggil memilih sendiri.</p>
     *
     * <p>{@code invoiceId} menyaring lewat ALOKASI, sebab {@code receipts} tak punya
     * {@code invoice_id} — satu kuitansi bisa menutup beberapa invoice sekaligus.</p>
     *
     * <p><b>{@code dateFrom}/{@code dateTo} TIDAK memenuhi syarat lingkup</b> (14 Agu 2026).
     * Keduanya mempersempit, bukan membatasi siapa yang boleh dilihat: daftar berentang
     * tanggal tanpa {@code invoiceId}/{@code tripId}/{@code outletId} tetap membuka SELURUH
     * penerimaan uang perusahaan, hanya untuk periode yang lebih pendek. Karena itu
     * {@code SalesScope.requireAny} di implementasinya sengaja tidak menyebut keduanya.</p>
     *
     * <p>Rentangnya dibandingkan terhadap {@code receivedAt} — kapan uangnya DITERIMA —
     * bukan {@code createdAt} yang cuma mencatat kapan barisnya sampai ke database.
     * {@code dateTo} INKLUSIF: batas atasnya awal hari BERIKUTNYA (eksklusif).</p>
     */
    PageResponse<ReceiptResponse> listReceipts(UUID invoiceId, UUID tripId, UUID outletId,
                                               ReceiptStatus status, LocalDate dateFrom,
                                               LocalDate dateTo, Pageable pageable);
}
