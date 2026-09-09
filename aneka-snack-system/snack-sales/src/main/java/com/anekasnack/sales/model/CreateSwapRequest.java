package com.anekasnack.sales.model;

import com.anekasnack.platform.client.validation.ValidTimeZone;
import com.anekasnack.stock.client.StockCondition;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.util.List;
import java.util.UUID;

/**
 * Request {@code POST /swaps} — tukar barang yang SUDAH TERTAGIH (API_CONTRACT §11.5),
 * idempotent.
 *
 * <p><b>Nol uang.</b> Tidak ada satu pun field harga di sini, dan itu bukan kelalaian:
 * penukaran 1:1 tidak mengubah tagihan apa pun. Menyatukannya dengan jalur uang akan membuat
 * penggantian barang rusak tampak sebagai pengurangan penjualan.</p>
 *
 * @param id          id dokumen, <b>dibuat KLIEN</b> (§3.1a, J8) — swap diantrekan di
 *                    perangkat tanpa sinyal. Boleh null untuk pemanggil online; id yang sudah
 *                    terpakai dibalas 409 {@code DUPLICATE_RESOURCE}, bukan ditimpa.
 * @param quotationId slip asal barangnya; boleh slip yang SUDAH ditutup ({@code is_returned}),
 *                    dan justru itu yang paling lazim — barang yang tertagih adalah barang
 *                    yang perhitungannya sudah selesai. Outletnya wajib sama dengan outlet
 *                    kunjungan ini.
 * @param items       tiap baris menukar {@code qty} unit produk yang SAMA:
 *                    {@code returnedCondition} masuk van, {@code GOOD} keluar van.
 * @param photoUrls   WAJIB minimal 1 ({@code SWAP_PHOTO_REQUIRED}) — inilah satu-satunya
 *                    bukti bahwa barang yang ditukar memang ada, sebab tak ada satu pun angka
 *                    uang yang bisa membantahnya kelak. URL hasil
 *                    {@code POST /files/presign} ber-{@code kind=SWAP} (§17); selain itu
 *                    ditolak 400 {@code FILE_URL_INVALID}.
 * @param createdTz   zona (id IANA) tempat penukaran dicatat — diwariskan movement yang lahir
 *                    darinya. Server berjalan UTC, jadi membacanya di sana membuat mutasinya
 *                    tampil meleset dari dokumennya.
 */
public record CreateSwapRequest(
        UUID id,
        @NotNull UUID activityId,
        @NotNull UUID quotationId,
        String notes,
        @NotEmpty @Valid List<Item> items,
        @NotEmpty List<String> photoUrls,
        @NotBlank @ValidTimeZone String createdTz
) {

    /**
     * Satu baris tukar — <b>satu produk, bukan sepasang</b>.
     *
     * <p>Yang diganti selalu produk yang SAMA (1:1, keputusan pemilik proyek 29 Agu 2026):
     * pembeli menukar barang rusak dengan barang yang sama dalam keadaan baik. Produk
     * pengganti yang berbeda akan membuat nilai kedua sisinya bisa timpang tanpa satu pun
     * pagar yang bisa menahannya, sebab swap memang tidak menyentuh uang.</p>
     *
     * @param returnedCondition kondisi barang yang MASUK van; yang keluar selalu {@code GOOD}.
     */
    public record Item(
            @NotNull UUID productId,
            @NotNull @Positive Integer qty,
            @NotNull StockCondition returnedCondition
    ) {
    }
}
