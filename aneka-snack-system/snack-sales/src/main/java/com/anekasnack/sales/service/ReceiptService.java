package com.anekasnack.sales.service;

import com.anekasnack.sales.model.CreateOfficeReceiptRequest;
import com.anekasnack.sales.model.CreateReceiptRequest;
import com.anekasnack.sales.model.ReceiptResponse;

import java.util.UUID;

/**
 * SISI TULIS kuitansi / penerimaan pembayaran — dibuka 15 Agu 2026.
 *
 * <p>Terpisah dari {@link ReceiptQueryService} yang murni baca: yang di sini memindahkan
 * uang antar baris ({@code invoices.paid_amount}, {@code invoices.status}) dan karena itu
 * seluruhnya berjalan dalam satu transaksi. Menggabungkan keduanya ke satu kelas membuat
 * {@code @Transactional(readOnly = true)} pada jalur baca harus dicabut atau ditulis
 * per-method, dan satu method tulis yang terlewat akan gagal diam-diam di Postgres.</p>
 *
 * <p><b>Dua jalur catat, dan keduanya sengaja terpisah</b> (24 Agu 2026):
 * {@link #createFieldReceipt} untuk sales yang menagih di lapangan ({@code tripId} WAJIB),
 * {@link #createOfficeReceipt} untuk owner yang mencatat transfer masuk di kantor (tanpa
 * trip sama sekali). Yang dipakai bersama adalah ALOKASInya — FIFO tagihan tertua lebih
 * dulu, dan penurunan status invoice dari {@code paidAmount} — sebab dua salinan aturan
 * uang akan menyimpang tepat pada kasus yang paling jarang diuji.</p>
 */
public interface ReceiptService {

    /**
     * Mencatat pembayaran yang diterima SALES DI LAPANGAN, di dalam sebuah trip
     * (API_CONTRACT §8.5).
     *
     * <p><b>Kenapa {@code tripId} wajib padahal kolomnya nullable.</b> Yang nullable adalah
     * kuitansi KANTOR, dan ia punya endpointnya sendiri. Melonggarkan jalur ini berarti
     * permintaan sales yang KEHILANGAN {@code tripId} — bug klien, entri outbox yang rusak —
     * diam-diam berubah menjadi kuitansi kantor: uangnya hilang dari rekonsiliasi setoran
     * trip yang seharusnya memuatnya, dan tak ada satu pun layar yang terlihat salah.</p>
     *
     * <p><b>{@code activityId} opsional, dan itu bukan kelonggaran yang sama.</b> Sales
     * menagih dari dua tempat: di dalam kunjungan (langkah 5) dan lewat menu pembayaran
     * yang menyapu piutang lama tanpa singgah resmi. Keduanya terjadi di dalam trip, jadi
     * yang absen hanyalah kunjungannya — bukan lingkupnya.</p>
     *
     * <p><b>Bukti transfer diperiksa dua kali.</b> Ada minimal satu (D5 — transfer tanpa
     * foto tak bisa dicocokkan ke mutasi rekening oleh siapa pun), dan setiap URL-nya
     * benar-benar terbit dari presign milik trip ini ({@code FILE_URL_INVALID}). Tanpa
     * pemeriksaan kedua, kolom bukti hanyalah teks bebas.</p>
     *
     * @param salesUserId pengguna yang LOGIN — bukan field di body, alasan yang sama dengan
     *                    jalur kantor: siapa yang menerima uang tidak boleh bisa diketik
     *                    pemanggil
     * @throws com.anekasnack.common.exception.BusinessException {@code TRIP_NOT_ACTIVE},
     *         {@code ACTIVITY_ALREADY_COMPLETED}, {@code DUPLICATE_RESOURCE} (id kuitansi
     *         sudah ada), {@code FILE_URL_INVALID}, {@code INVOICE_ALREADY_PAID},
     *         {@code VALIDATION_FAILED} (nominal nol/melebihi sisa tagihan, transfer tanpa
     *         ref atau tanpa bukti, invoice bukan milik outlet itu)
     */
    ReceiptResponse createFieldReceipt(CreateReceiptRequest request, UUID salesUserId);

    /**
     * Mencatat pembayaran yang masuk REKENING/tangan OWNER di kantor, tanpa trip
     * (API_CONTRACT §8.5a).
     *
     * <p><b>Kenapa jalur ini ada sama sekali.</b> Selama ~2 bulan tidak ada satu pun trip,
     * sementara outlet tetap melunasi tagihannya lewat transfer. Pembayaran yang
     * benar-benar terjadi itu tidak punya baris yang sah untuk ditempati —
     * {@code receipts.trip_id} dulu NOT NULL — sehingga invoice-nya tak pernah berpindah
     * ke {@code PARTIAL}/{@code PAID} dan {@code GET /receivables} memajang tunggakan yang
     * sudah dibayar, selamanya.</p>
     *
     * <p><b>Kenapa endpoint TERSENDIRI, bukan {@code tripId} opsional di §8.5.</b>
     * Melonggarkan §8.5 membuat permintaan sales yang KEHILANGAN {@code tripId} — bug
     * klien, entri outbox rusak — diam-diam melahirkan kuitansi kantor alih-alih ditolak.
     * Izinnya pun berbeda peruntukan: {@code receipt:create_office} milik owner,
     * {@code receipt:create} milik sales, dan satu endpoint tidak bisa menyandang
     * keduanya tanpa membiarkan yang satu menyamar jadi yang lain.</p>
     *
     * <p>Alokasinya FIFO oldest-first di antara invoice terpilih, aturan yang sama persis
     * dengan §8.5 — bukan aturan kedua.</p>
     *
     * @param receivedByUserId pengguna yang LOGIN, bukan field di body. Siapa yang
     *                         menerima uang tidak boleh bisa diketik pemanggil.
     * @return kuitansi yang baru dicatat beserta alokasinya, dalam bentuk yang sama
     *         dengan {@code GET /receipts}
     * @throws com.anekasnack.common.exception.BusinessException {@code VALIDATION_FAILED}
     *         (nominal nol/melebihi sisa tagihan, {@code transferRef} kosong padahal ada
     *         transfer, invoice bukan milik outlet itu), {@code INVOICE_ALREADY_PAID}
     *         (invoice terpilih sudah lunas), {@code RESOURCE_NOT_FOUND} (ada id invoice
     *         yang tidak ada)
     */
    ReceiptResponse createOfficeReceipt(CreateOfficeReceiptRequest request, UUID receivedByUserId);

    /**
     * Membatalkan penerimaan uang yang SALAH DICATAT (API_CONTRACT §8.8, UC-O-28).
     *
     * <p>Berlaku untuk SEMUA kuitansi — lapangan maupun kantor, ber-trip maupun tidak.
     * Kekeliruan pencatatan tidak mengenal asal dokumennya, dan kuitansi yang tak
     * terjangkau jalur koreksi mana pun adalah persis keadaan yang membuat void ini
     * dibuat.</p>
     *
     * <p>Void bersifat LUNAK: baris kuitansi dan alokasinya TIDAK pernah dihapus. Ini
     * uang; jejak bahwa sebuah penerimaan pernah dicatat lalu dibatalkan justru bagian
     * yang harus bertahan — tanpa itu nomor dokumen akan melompat tanpa ada yang bisa
     * menjelaskan sebabnya.</p>
     *
     * <p><b>SELURUH alokasinya dibalik, bukan sepotong.</b> Satu kuitansi bisa melunasi
     * invoice dari beberapa kunjungan dan beberapa trip; membalik sepotong menyisakan
     * {@code totalAmount} yang lebih besar daripada jumlah alokasinya — uang yang fisiknya
     * ada tapi tidak tercatat menempel ke mana pun.</p>
     *
     * @param voidedByUserId pengguna yang login; disimpan bersama {@code voidedAt} dan
     *                       alasannya. Zona pembatalan sengaja TIDAK disimpan —
     *                       {@code createdTz} adalah zona PEMBUATAN, dan owner bisa
     *                       membatalkan dari tempat lain.
     * @throws com.anekasnack.common.exception.BusinessException
     *         {@code RESOURCE_NOT_FOUND} (kuitansi tidak ada),
     *         {@code RECEIPT_ALREADY_VOID} (sudah pernah dibatalkan)
     */
    ReceiptResponse voidReceipt(UUID receiptId, String reason, UUID voidedByUserId);
}
