package com.anekasnack.sales.repository;

import com.anekasnack.sales.entity.ReceiptInvoiceAllocation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

/**
 * Alokasi kuitansi ke invoice (§8.5).
 *
 * <p>Alokasi lahir bersama kuitansinya dalam satu transaksi ({@code ReceiptServiceImpl})
 * dan TIDAK pernah ditulis sendiri — karena itu tak ada method tulis di sini,
 * {@code saveAll} bawaan sudah cukup. Ia juga tidak pernah DIHAPUS: pembatalan membalik
 * angkanya di {@code invoices}, sementara barisnya di sini tetap tinggal sebagai jejak
 * ke mana uang itu sempat dialokasikan.</p>
 */
public interface ReceiptAllocationRepository extends JpaRepository<ReceiptInvoiceAllocation, UUID> {

    /**
     * Alokasi milik sekumpulan kuitansi sekaligus — BATCH untuk seluruh halaman.
     *
     * <p>Bukan {@code receipt.getAllocations()} per baris: satu halaman berisi 20 kuitansi
     * akan menjadi 20 query tambahan yang baru terasa setelah data lapangan menumpuk.
     * Karena alasan yang sama {@code Receipt} sengaja tidak punya koleksi
     * {@code @OneToMany} ke sini — koleksi yang ada akan dipakai, dan yang memakainya
     * hampir selalu memakainya per baris.</p>
     *
     * <p>Urut {@code allocated_amount} menurun supaya invoice terbesar yang ditutup
     * kuitansi ini muncul lebih dulu; tanpa urutan eksplisit, dua alokasi dalam satu
     * kuitansi bisa bertukar tempat antar panggilan dan layar terlihat "berubah sendiri".</p>
     */
    @Query("""
            select a from ReceiptInvoiceAllocation a
            where a.receipt.id in :receiptIds
            order by a.allocatedAmount desc
            """)
    List<ReceiptInvoiceAllocation> findByReceiptIdIn(@Param("receiptIds") Collection<UUID> receiptIds);

    /**
     * Arah SEBALIKNYA — alokasi yang menyentuh sekumpulan invoice (§7.4, pembatalan kunjungan).
     *
     * <p>Pembatalan bertanya dua hal berturut-turut, dan keduanya butuh arah ini: kuitansi
     * MANA yang menyentuh tagihan kunjungan ini, lalu apakah kuitansi itu juga menyentuh
     * tagihan di LUAR kunjungan ini. Menjawabnya lewat {@link #findByReceiptIdIn} berarti
     * memuat dulu seluruh kuitansi trip lalu menyaringnya di memori — dan yang disaring di
     * sana adalah pagar yang memutuskan boleh-tidaknya sebuah pembatalan.</p>
     */
    @Query("""
            select a from ReceiptInvoiceAllocation a
            where a.invoice.id in :invoiceIds
            """)
    List<ReceiptInvoiceAllocation> findByInvoiceIdIn(@Param("invoiceIds") Collection<UUID> invoiceIds);
}
