package com.anekasnack.sales.service.impl;

import com.anekasnack.sales.client.SalesReceivableClient;
import com.anekasnack.sales.entity.InvoiceStatus;
import com.anekasnack.sales.repository.ReceivableRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.EnumSet;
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
}
