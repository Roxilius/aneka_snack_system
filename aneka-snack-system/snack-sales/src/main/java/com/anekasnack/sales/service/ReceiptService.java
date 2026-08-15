package com.anekasnack.sales.service;

import com.anekasnack.sales.model.CreateOfficeReceiptRequest;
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
 * <p><b>Yang BELUM ada di sini: {@code POST /receipts}</b> (§8.5, jalur sales lapangan
 * yang menagih di outlet dengan {@code tripId} WAJIB). Ia menunggu alur kunjungan →
 * quotation → invoice yang belum digarap (TECH_DEBT T-2). Jalur kantor di bawah bukan
 * penggantinya dan tidak boleh dipakai sebagai penggantinya — lihat javadoc
 * {@link #createOfficeReceipt}.</p>
 */
public interface ReceiptService {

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
