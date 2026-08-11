package com.anekasnack.sales.model;

import com.anekasnack.platform.client.validation.ValidTimeZone;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

import java.util.List;
import java.util.UUID;

/**
 * Request POST /receipts — pembayaran multi-invoice, alokasi FIFO
 * oldest-first di server (API_CONTRACT §8.5). Validasi service:
 * cash+transfer > 0 dan ≤ total outstanding; transfer > 0 wajib
 * transferRef + minimal 1 evidence.
 *
 * @param createdTz zona (id IANA) tempat penerimaan dicatat, mis.
 *                  {@code Asia/Makassar}. Diisi klien dari perangkatnya, bukan diketik
 *                  pengguna. Jam yang tercetak di kuitansi pelanggan berasal dari
 *                  perangkat yang sama, jadi zonanya harus ikut tersimpan agar layar
 *                  owner menunjukkan angka yang sama. Waktunya sendiri tetap UTC.
 */
public record CreateReceiptRequest(
        @NotNull UUID outletId,
        @NotNull UUID tripId,
        @NotEmpty List<UUID> selectedInvoiceIds,
        @NotNull @PositiveOrZero Long cashAmount,
        @NotNull @PositiveOrZero Long transferAmount,
        String transferRef,
        String notes,
        List<String> evidenceUrls,
        @NotBlank @ValidTimeZone String createdTz
) {
}
