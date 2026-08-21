package com.anekasnack.sales.service.impl;

import com.anekasnack.sales.client.OutletReceivableSlice;
import com.anekasnack.sales.client.SalesReceivableClient;
import com.anekasnack.sales.entity.InvoiceStatus;
import com.anekasnack.sales.repository.OutletReceivableRow;
import com.anekasnack.sales.repository.ReceivableRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collection;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

/**
 * Implementasi {@link SalesReceivableClient} — guard hapus outlet milik modul master
 * (API_CONTRACT §4.5).
 *
 * <p>Satu {@code exists}, bukan menghitung sisa tagihannya lalu membandingkan dengan nol:
 * pemanggil hanya perlu memutuskan boleh atau tidak, dan {@code exists} berhenti pada
 * baris pertama yang cocok alih-alih memindai seluruh invoice outlet itu.</p>
 */
@Service
@RequiredArgsConstructor
public class SalesReceivableClientImpl implements SalesReceivableClient {

    /**
     * Definisi "beredar" — SATU-SATUNYA di jalur ini, sengaja sama dengan seluruh method
     * {@link ReceivableRepository}.
     *
     * <p>Menuliskannya ulang dengan kata lain di jalur hapus berarti outlet bisa lolos
     * dihapus menurut satu definisi sementara piutangnya tetap terpajang di
     * {@code GET /receivables/aging} menurut definisi yang lain — dan yang terlihat di
     * layar bukan galat, melainkan baris tagihan tanpa nama.</p>
     *
     * <p>{@code PAID} dan {@code VOID} tidak menahan: keduanya riwayat, dan menahan
     * penghapusan selamanya hanya karena outlet itu pernah bertransaksi membuat outlet
     * lama menumpuk tanpa cara membersihkannya.</p>
     */
    private static final EnumSet<InvoiceStatus> OUTSTANDING =
            EnumSet.of(InvoiceStatus.UNPAID, InvoiceStatus.PARTIAL);

    private final ReceivableRepository receivableRepository;

    @Override
    @Transactional(readOnly = true)
    public boolean hasOutstandingReceivable(UUID outletId) {
        return receivableRepository.existsByOutletIdAndStatusIn(outletId, OUTSTANDING);
    }

    /**
     * Rekap piutang BATCH untuk paket {@code /sync/pull} (§15.1).
     *
     * <p>Definisi "beredar" tidak diulang di sini: ia sudah tertulis di dalam query
     * ({@code status IN ('UNPAID','PARTIAL')}), sama persis dengan {@link #OUTSTANDING}
     * dan dengan seluruh method {@code ReceivableRepository} lain.</p>
     *
     * <p>{@code LinkedHashMap} agar urutan hasil query bertahan sampai ke response —
     * bukan demi kebenaran (pemanggil memakainya sebagai peta), melainkan supaya dua
     * pemanggilan atas data yang sama menghasilkan JSON yang sama dan selisih di log bisa
     * dibaca manusia.</p>
     *
     * <p>Koleksi kosong dijawab lebih awal: {@code IN ()} bukan SQL yang sah, dan sales
     * tanpa satu pun outlet tertugaskan adalah keadaan normal di antara dua trip.</p>
     */
    @Override
    @Transactional(readOnly = true)
    public Map<UUID, OutletReceivableSlice> summarizeByOutlets(Collection<UUID> outletIds) {
        if (outletIds == null || outletIds.isEmpty()) {
            return Map.of();
        }
        Map<UUID, OutletReceivableSlice> hasil = new LinkedHashMap<>();
        for (OutletReceivableRow row : receivableRepository.summarizeByOutlets(outletIds)) {
            hasil.put(row.getOutletId(), new OutletReceivableSlice(
                    row.getOutletId(),
                    row.getOutstandingInvoiceCount(),
                    row.getOutstandingAmount(),
                    row.getOldestDueDate(),
                    row.getStatus()));
        }
        return hasil;
    }
}
