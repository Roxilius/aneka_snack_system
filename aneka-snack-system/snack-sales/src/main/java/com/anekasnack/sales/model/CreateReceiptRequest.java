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
 * @param id        id kuitansi, DIBUAT KLIEN (J8). Boleh {@code null} — pemanggil yang tak
 *                  butuh mengantre offline (mis. uji manual) dibiarkan server yang
 *                  menomori. Alasan ia boleh datang dari klien sama dengan dokumen
 *                  kunjungan lain: perangkat harus bisa menyimpan barisnya SEBELUM ada
 *                  sinyal, dan baris yang id-nya baru lahir di server tak akan pernah bisa
 *                  ditimpa jawabannya — ia melahirkan baris kedua. Id yang sudah ada
 *                  ditolak {@code DUPLICATE_RESOURCE}, bukan diam-diam menimpa.
 * @param activityId kunjungan yang menaungi penerimaan ini (J12) — OPSIONAL, dan kedua
 *                  keadaannya sah. Terisi bila sales menagih di dalam kunjungan; kosong
 *                  bila lewat menu pembayaran di luar kunjungan, tempat sales menyapu
 *                  piutang lama tanpa singgah resmi. {@code tripId} tetap wajib di
 *                  keduanya: uang lapangan selalu lahir di dalam sebuah perjalanan, dan
 *                  itulah yang membuatnya ikut rekonsiliasi setoran.
 *                  <p>Pada penjualan WALK-IN ia WAJIB terisi (26 Agu 2026): tagihan walk-in
 *                  tak beroutlet, jadi kunjungannya satu-satunya yang bisa menerangkan uang
 *                  ini milik penjualan yang mana.</p>
 * @param outletId  WAJIB pada penerimaan dari outlet, WAJIB kosong pada walk-in — ditegakkan
 *                  service, bukan {@code @NotNull}, sebab yang menentukannya adalah jenis
 *                  kunjungan yang ditunjuk {@code activityId}.
 * @param createdTz zona (id IANA) tempat penerimaan dicatat, mis.
 *                  {@code Asia/Makassar}. Diisi klien dari perangkatnya, bukan diketik
 *                  pengguna. Jam yang tercetak di kuitansi pelanggan berasal dari
 *                  perangkat yang sama, jadi zonanya harus ikut tersimpan agar layar
 *                  owner menunjukkan angka yang sama. Waktunya sendiri tetap UTC.
 */
public record CreateReceiptRequest(
        UUID id,
        UUID activityId,
        UUID outletId,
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
