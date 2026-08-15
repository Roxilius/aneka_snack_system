package com.anekasnack.sales.model;

import com.anekasnack.platform.client.validation.ValidTimeZone;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

import java.util.List;
import java.util.UUID;

/**
 * Request {@code POST /receipts/office} — pembayaran yang masuk REKENING OWNER lalu
 * dicatat owner di kantor (API_CONTRACT §8.5a). Alokasinya FIFO oldest-first di antara
 * invoice terpilih, aturan yang sama persis dengan §8.5.
 *
 * <p><b>Tiga field yang SENGAJA tidak ada di sini, dan ketiadaannya yang menjelaskan
 * kenapa request ini terpisah dari {@link CreateReceiptRequest}:</b></p>
 *
 * <ol>
 *   <li><b>{@code tripId}.</b> Pembayaran ini tidak lahir dari trip mana pun — outlet
 *       mentransfer sendiri. Menumpangkannya ke {@code POST /receipts} dengan
 *       {@code tripId} opsional akan membuat permintaan sales yang KEHILANGAN
 *       {@code tripId} (bug klien, entri outbox rusak) diam-diam melahirkan kuitansi
 *       kantor alih-alih ditolak.</li>
 *   <li><b>{@code evidenceUrls}.</b> Backend belum punya penyimpanan berkas sama sekali
 *       (TECH_DEBT T-13). Meminta bukti unggahan berarti menjanjikan sesuatu yang pasti
 *       hilang; {@code transferRef} adalah bukti yang benar-benar bisa disimpan dan
 *       benar-benar bisa dicocokkan ke mutasi rekening.</li>
 *   <li><b>{@code isWalkIn}.</b> Walk-in selalu terjadi di dalam trip, jadi ia mustahil
 *       lahir dari jalur ini.</li>
 * </ol>
 *
 * @param cashAmount tunai DAN transfer sama-sama boleh terisi: owner kadang menerima
 *                   sebagian tunai langsung di kantor. Jumlah keduanya wajib &gt; 0 dan
 *                   ≤ Σ sisa tagihan invoice terpilih — divalidasi service, bukan di sini,
 *                   sebab batas atasnya baru diketahui setelah invoice-nya dibaca.
 * @param transferRef WAJIB bila {@code transferAmount > 0}. Dijaga service supaya galatnya
 *                    400 bermakna, bukan 500 dari CHECK di DDL yang memang sudah ada.
 * @param createdTz zona (id IANA) tempat pencatatan dilakukan, mis. {@code Asia/Jakarta}.
 *                  Diisi klien dari perangkatnya, BUKAN dibaca server — server berjalan di
 *                  UTC (conventions.md §3.9), jadi membacanya di sana membuat setiap
 *                  kuitansi mengaku dibuat di UTC.
 */
public record CreateOfficeReceiptRequest(
        @NotNull UUID outletId,
        @NotEmpty List<UUID> selectedInvoiceIds,
        @NotNull @PositiveOrZero Long cashAmount,
        @NotNull @PositiveOrZero Long transferAmount,
        String transferRef,
        String notes,
        @NotBlank @ValidTimeZone String createdTz
) {
}
