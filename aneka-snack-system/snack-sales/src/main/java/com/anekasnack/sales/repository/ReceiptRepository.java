package com.anekasnack.sales.repository;

import com.anekasnack.sales.entity.Receipt;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.UUID;

/**
 * Bukti terima pembayaran — SISI BACA saja untuk saat ini (TECH_DEBT T-2: penerimaan
 * pembayaran lahir dari alur lapangan yang belum digarap).
 */
public interface ReceiptRepository extends JpaRepository<Receipt, UUID> {

    /**
     * Total uang TUNAI yang pernah diterima, sepanjang waktu — setengah dari KPI "kas
     * belum disetor" (API_CONTRACT §14.1).
     *
     * <p>Tanpa rentang waktu: yang ditanya bukan "berapa kas bulan ini" melainkan
     * "berapa kas yang masih ada di tangan sales". Kas yang ditagih Juli dan belum
     * disetor sampai sekarang tetap harus muncul.</p>
     *
     * <p>{@code transfer_amount} sengaja TIDAK ikut — uang yang masuk rekening tidak
     * pernah perlu disetor, dan menjumlahkannya membuat KPI ini melaporkan uang yang
     * sudah sampai ke owner sebagai uang yang belum sampai.</p>
     *
     * <p>Sekarang selalu 0: seed tidak membuat satu pun receipt dan jalur tulisnya belum
     * ada. Nol berarti "belum ada kas tercatat", bukan "gagal dibaca".</p>
     */
    @Query("select coalesce(sum(r.cashAmount), 0L) from Receipt r")
    long sumCashAmount();
}
