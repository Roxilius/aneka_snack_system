package com.anekasnack.trip.model;

import com.anekasnack.platform.client.validation.ValidTimeZone;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

/**
 * Request POST /trips/{id}/close — idempotent (API_CONTRACT §6.1).
 *
 * <p><b>TIDAK menerima {@code opnameItems[]}.</b> Opname van adalah langkah GUDANG yang
 * terpisah dan sudah ada ({@code POST /stock/opnames} ber-{@code locationId} van +
 * {@code tripId}), disusul transfer barang layak van→gudang dan write-off yang rusak
 * hingga van benar-benar nol. {@code close} adalah langkah OWNER: memverifikasi setoran
 * dan memfinalisasi. Menggabungkan keduanya berarti satu permintaan menghitung fisik
 * sekaligus menutup buku, sehingga selisih opname tidak pernah sempat diperiksa
 * siapa pun sebelum tripnya terkunci.</p>
 *
 * <p>Sistem menghitung {@code seharusnya_setor = Σ tunai penjualan − Σ expense}; owner
 * mencocokkannya dengan {@code cashDeposited} fisik. (Komponen refund dikeluarkan dari
 * cakupan MVP — retur diselesaikan lewat swap, yang tidak menyentuh uang.)</p>
 *
 * @param createdTz zona (id IANA) tempat trip ditutup. Diisi klien dari perangkatnya,
 *                  bukan diketik pengguna. Menerangkan {@code closedAt}, yang tetap
 *                  disimpan UTC.
 */
public record CloseTripRequest(
        @NotNull @PositiveOrZero Long cashDeposited,
        String notes,
        @NotBlank @ValidTimeZone String createdTz
) {
}
