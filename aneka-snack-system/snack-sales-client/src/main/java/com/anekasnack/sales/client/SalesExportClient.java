package com.anekasnack.sales.client;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

/**
 * Kontrak baca BARIS-PER-BARIS penjualan untuk ekspor laporan (UC-O-26, API_CONTRACT §19).
 *
 * <p><b>Seluruh method di sini berlingkup BATCH / RENTANG-PERIODE dan memang dimaksudkan
 * mengembalikan ribuan baris sekaligus</b> — kebalikan dari {@link SalesDashboardClient} dan
 * {@link SalesPerformanceClient}, yang Javadoc-nya melarang pemanggilan per-baris. Interface
 * TERSENDIRI, sebab menumpangkan method ekspor ke sana akan menghapus larangan itu untuk
 * seluruh pemakainya: pembaca berikutnya yang menemukan method berlingkup-baris di dalam
 * kontrak dashboard akan menyimpulkan aturannya sudah dicabut, dan yang lahir dari
 * kesimpulan itu adalah N+1 lintas modul di layar yang dibuka setiap hari.</p>
 *
 * <p><b>Setiap method menerima {@code maxRows} dan WAJIB memakainya sebagai batas query,
 * bukan memotong hasilnya di memori.</b> Pagar itu yang membuat periode lima tahun tidak
 * menarik seluruh tabel ke heap — tanpanya yang mati bukan job ekspornya, melainkan seluruh
 * backend. Pemanggil menolak dengan {@code REPORT_EXPORT_TOO_LARGE} bila hasilnya menyentuh
 * batas, jadi implementasi boleh mengambil {@code maxRows + 1} untuk membedakan "pas" dari
 * "terpotong".</p>
 *
 * <p><b>Invoice ber-status {@code VOID} IKUT bila diminta</b> — penyimpangan SADAR dari
 * aturan modul ini, yang di seluruh kontrak agregat lain selalu membuangnya. Sebabnya
 * pembacanya berbeda: laporan ini diserahkan ke akuntan dan pemeriksa pajak, dan nomor
 * dokumen yang BOLONG justru yang paling perlu bisa dijelaskan. Karena itu
 * {@link InvoiceExportRow} SELALU membawa {@code status}, bahkan ketika saringannya hanya
 * satu nilai: total yang tidak menyebut status dokumennya membuat penerima menjumlahkan
 * baris batal bersama yang sah.</p>
 *
 * <p><b>Nama entitas (outlet, produk, pengguna) TIDAK ikut di record mana pun.</b> Ia milik
 * modul master/auth, dan pemanggil melabelinya secara BATCH untuk seluruh daftar. Menyertakan
 * nama di sini berarti modul penjualan memanggil modul master per baris — dan pada ekspor ia
 * terjadi 50.000 kali, bukan 20.</p>
 *
 * <p>Seluruh rentang berbentuk {@code [from, to)} — batas bawah inklusif, batas atas
 * eksklusif — supaya dua periode berurutan tidak menghitung ganda dokumen yang jatuh persis
 * di perbatasan. {@link Instant} diterima apa adanya: zona adalah keputusan PEMANGGIL, yang
 * menghitung batas harinya di WIB.</p>
 */
public interface SalesExportClient {

    // ── Laporan Penjualan (FR-EXPORT-01b) ───────────────────────────────────

    /**
     * Invoice yang terbit pada {@code [from, to)}, terlama dulu.
     *
     * <p>Urutannya MENAIK, kebalikan dari seluruh daftar layar yang menaruh terbaru di
     * atas: berkas laporan dibaca dari awal periode ke akhir, dan pembacanya menjumlahkan
     * kolom sambil menyusuri barisnya.</p>
     *
     * @param statuses nama konstanta {@code InvoiceStatus} apa adanya. KOSONG atau
     *                 {@code null} berarti SEMUA status, {@code VOID} termasuk — lihat
     *                 catatan di kepala interface.
     */
    List<InvoiceExportRow> invoices(Instant from, Instant to, UUID outletId,
                                    Collection<String> statuses, int maxRows);

    /**
     * Kuitansi yang diterima pada {@code [from, to)}, terlama dulu.
     *
     * <p>Kuitansi ber-status {@code VOID} IKUT, dengan alasan yang sama seperti invoice
     * batal: uang yang pernah dicatat lalu dibatalkan adalah kejadian yang harus bisa
     * dijelaskan, bukan kejadian yang dihapus dari laporan.</p>
     */
    List<ReceiptExportRow> receipts(Instant from, Instant to, UUID outletId, int maxRows);

    /** Rekap Laporan Penjualan atas SELURUH hasil saringan — bukan atas baris yang terambil. */
    SalesExportTotals salesTotals(Instant from, Instant to, UUID outletId,
                                  Collection<String> statuses);

    // ── Aging Piutang (FR-EXPORT-01d) ───────────────────────────────────────

    /**
     * Piutang beredar per outlet beserta sebaran umurnya, POSISI PADA {@code asOf}.
     *
     * <p><b>Sisanya direkonstruksi dari {@code receipt_invoice_allocations}, BUKAN dibaca
     * dari {@code invoices.paid_amount}.</b> Kolom itu denormalisasi dan selalu berisi
     * keadaan hari ini — memakainya bersama tanggal lampau akan menerbitkan laporan yang
     * BERBOHONG dengan rapi: ember umurnya bergeser mengikuti tanggal, tapi sisa tagihannya
     * tetap angka hari ini. Yang dijumlahkan di sini hanya alokasi dari kuitansi yang sudah
     * diterima pada tanggal itu dan belum dibatalkan pada tanggal itu.</p>
     *
     * <p><b>Pembatalan invoice ikut berlingkup waktu:</b> tagihan yang dibatalkan SESUDAH
     * {@code asOf} tetap dihitung sebagai piutang pada tanggal itu, sebab saat itu ia memang
     * terutang. Yang dibuang hanya yang sudah batal pada tanggal itu.</p>
     *
     * <p>Ember umurnya sama dengan {@code GET /receivables/aging} (FR-AR-04): Σ keempatnya
     * selalu sama dengan {@code outstandingAmount}, dan umur dihitung sejak {@code issued_at},
     * bukan sejak jatuh tempo. Outlet ber-sisa NOL tidak muncul — aging adalah daftar
     * PEKERJAAN.</p>
     *
     * @param asOf tanggal potretnya. Berlingkup POSISI, bukan rentang — laporan ini memang
     *             tidak punya tanggal mulai.
     */
    List<AgingExportRow> receivableAging(LocalDate asOf, UUID outletId, int maxRows);

    /** Rekap aging atas SELURUH hasil saringan, pada tanggal yang sama. */
    AgingExportTotals agingTotals(LocalDate asOf, UUID outletId);

    // ── FOC (FR-EXPORT-01e) ─────────────────────────────────────────────────

    /**
     * Transaksi barang gratis pada {@code [from, to)}, terlama dulu.
     *
     * <p>FOC yang DIBATALKAN ikut, ditandai {@code canceledAt} — alasan yang sama dengan
     * invoice {@code VOID}. Ia menyimpang dari {@code GET /foc-transactions} yang melayani
     * layar owner; bedanya disengaja, sebab layar menjawab "apa yang berlaku sekarang"
     * sedangkan berkas ini menjawab "apa yang pernah terjadi".</p>
     *
     * @param reason nama konstanta {@code FocReason}, {@code null} berarti semua.
     */
    List<FocExportRow> focTransactions(Instant from, Instant to, UUID outletId,
                                       String reason, int maxRows);

    /** Rekap FOC atas SELURUH hasil saringan, dipecah per alasan. */
    FocExportTotals focTotals(Instant from, Instant to, UUID outletId, String reason);

    // ── Aktivitas Operasional — sisi transaksi (FR-EXPORT-01c) ──────────────

    /**
     * Dokumen penjualan yang DIBUAT seorang pengguna pada {@code [from, to)}, terlama dulu.
     *
     * <p><b>Atribusinya {@code created_by_user_id}/{@code received_by_user_id} — pembuat
     * dokumennya, BUKAN sales pemilik trip.</b> Pembedaan itu yang membuat laporan ini
     * berbeda dari Performance Sales: yang dicari di sini adalah siapa yang MENGETIK, sebab
     * laporan aktivitas operasional dipakai menelusuri jejak orang, sementara penilaian
     * penjualan diatribusikan lewat trip (K2). Menyamakan keduanya membuat dokumen yang
     * dibuat owner dari kantor tercatat atas nama sales yang sedang di jalan.</p>
     *
     * @param userId wajib — laporan ini selalu tentang seseorang. {@code null} akan
     *               mengembalikan daftar kosong, bukan seluruh pengguna.
     */
    List<UserDocumentExportRow> documentsByUser(Instant from, Instant to, UUID userId,
                                                int maxRows);
}
