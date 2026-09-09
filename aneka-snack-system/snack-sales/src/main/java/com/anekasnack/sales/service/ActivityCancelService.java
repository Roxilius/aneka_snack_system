package com.anekasnack.sales.service;

import com.anekasnack.sales.model.CancelActivityRequest;
import com.anekasnack.sales.model.CancelActivityResponse;

import java.util.UUID;

/**
 * Pembatalan kunjungan beserta SELURUH isinya (API_CONTRACT §7.4, UC-S-08) — sisa terakhir
 * TECH_DEBT T-2, mendarat 1 Sep 2026.
 *
 * <p><b>Berdiri sendiri, bukan method di {@code ActivityService}.</b> Yang ada di sana adalah
 * check-in dan foto: dua jalur yang menyentuh satu tabel. Jalur ini menyentuh tujuh entity
 * (activity, quotation, invoice, receipt, FOC, swap, baris balance) dan empat klien lintas
 * modul, dan menumpangkannya ke kelas yang sekarang berukuran satu layar membuat aturan
 * check-in dan aturan pembatalan dibaca sebagai satu hal.</p>
 *
 * <p><b>Ia MEMBATALKAN catatan yang keliru, bukan merekam toko tutup.</b> Toko tutup dicatat
 * saat check-in lewat {@code serviceType = CLOSED} (§7.1) dan merupakan hasil kunjungan yang
 * SAH. Memakai jalur ini untuk keduanya membuat satu status memikul dua arti, sehingga owner
 * tak bisa membedakan sales yang mendatangi toko tertutup — kerja yang patut dihargai — dari
 * sales yang salah input lalu membatalkan.</p>
 *
 * <p><b>Online-only, tidak lewat outbox.</b> Boleh-tidaknya sebuah pembatalan bergantung pada
 * keadaan SERVER (kuitansi mana menyentuh invoice mana, saldo van sudah ditarik siapa), jadi
 * pembatalan yang diantrekan bisa ditolak berjam-jam setelah sales menyangka kunjungannya
 * sudah batal — dan pada saat itu ia sudah check-in ulang.</p>
 */
public interface ActivityCancelService {

    /**
     * Membatalkan kunjungan dan membalik seluruh isinya dalam SATU transaksi.
     *
     * <p>Yang terjadi, dalam urutan MUNDUR menurut waktu kejadiannya: kuitansi yang alokasinya
     * hanya menyentuh tagihan kunjungan ini di-void, tagihan &amp; slip miliknya menjadi
     * {@code VOID}, FOC/swap/baris balance ditandai batal, seluruh gerakan stoknya dibalik,
     * dan slip milik kunjungan LAIN yang ditutup balance di sini DIBUKA kembali.</p>
     *
     * <p>Urutan mundur itu bukan selera: slip kunjungan ini mengisi rak outlet, sedangkan
     * balance-nya menarik barang dari rak ke van. Membalik slip lebih dulu berarti menagih
     * saldo rak yang baru akan dikembalikan oleh pembalikan balance sesudahnya.</p>
     *
     * @param activityId       kunjungan yang dibatalkan
     * @param request          alasan pembatalan — wajib, dan tersimpan di
     *                         {@code activities.cancel_reason} beserta setiap dokumen anaknya
     * @param actorId          pengguna yang LOGIN; ia pula yang tercatat sebagai pembatal
     *                         kuitansi dan pelaku gerakan stok pembalik
     * @param canCancelAnyones {@code true} bila pemanggil boleh membatalkan kunjungan milik
     *                         sales LAIN (owner). Diputuskan controller dari otoritas token,
     *                         bukan disimpulkan di sini — service tidak mengenal peran
     * @throws com.anekasnack.common.exception.ResourceNotFoundException kunjungan tak ada,
     *         termasuk bila ia milik sales lain dan pemanggil bukan owner
     * @throws com.anekasnack.common.exception.BusinessException
     *         {@code ACTIVITY_ALREADY_COMPLETED} (sudah ditutup atau sudah dibatalkan),
     *         {@code RECEIPT_SPANS_OTHER_INVOICES} (E1),
     *         {@code ACTIVITY_CANCEL_STOCK_MOVED} (barangnya sudah berpindah lagi)
     */
    CancelActivityResponse cancel(UUID activityId, CancelActivityRequest request,
                                  UUID actorId, boolean canCancelAnyones);
}
