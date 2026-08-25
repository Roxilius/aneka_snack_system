package com.anekasnack.sales.service;

import com.anekasnack.sales.model.BalanceStockRequest;
import com.anekasnack.sales.model.BalanceStockResponse;

import java.util.UUID;

/**
 * Balance stock (API_CONTRACT §9.1) — menutup sebuah stock in slip: menghitung apa yang
 * laku, mengembalikan sisanya ke van, dan (untuk konsinyasi) menerbitkan tagihannya.
 *
 * <p><b>Ia dokumen yang MENGOSONGKAN lokasi outlet.</b> Barang yang keluar van saat slip
 * terbit menumpuk di sana sampai balance dikerjakan: yang diretur pulang ke van, yang laku
 * keluar dari ledger. Lokasi outlet yang saldonya menumpuk lintas kunjungan karena itu
 * adalah tanda balance-nya belum tuntas, bukan keadaan normal.</p>
 */
public interface BalanceStockService {

    /**
     * @param salesUserId pelaku, dari TOKEN — tidak pernah dari body.
     */
    BalanceStockResponse create(BalanceStockRequest request, UUID salesUserId);
}
