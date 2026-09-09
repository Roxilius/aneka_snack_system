package com.anekasnack.sales.model;

import com.anekasnack.platform.client.validation.ValidTimeZone;
import com.anekasnack.sales.entity.FocReason;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.util.List;
import java.util.UUID;

/**
 * Request {@code POST /checkout} — langkah TERAKHIR sebuah kunjungan (API_CONTRACT §10.A.1),
 * idempotent.
 *
 * <p><b>Field {@code context} DICABUT 26 Agu 2026</b>, bersama {@code walkInTripId} dan
 * {@code walkInReceiptId}. Sejak penjualan walk-in menjadi kunjungan biasa yang dibedakan
 * {@code activity.kind}, tidak ada lagi konteks yang bisa disebut klien — dan konteks yang
 * tidak menentukan apa pun adalah field yang akan diisi salah suatu hari, lalu membuat
 * checkout kunjungan outlet terbaca sebagai checkout walk-in: barang gratisnya tercatat tanpa
 * outlet, dan kunjungannya tak pernah tertutup. Yang menentukan bentuk dokumen sekarang adalah
 * kunjungan yang ditunjuk {@code activityId}, satu-satunya sumber yang tak bisa diketik ulang
 * pemanggil.</p>
 *
 * <p>{@code activityId} karena itu WAJIB, dan kunjungannya SELALU ditutup ({@code COMPLETED}) —
 * termasuk penjualan walk-in, yang memang punya kunjungannya sendiri sejak
 * {@code POST /activities} ber-{@code kind = WALK_IN}.</p>
 *
 * <p>FOC opsional; bila {@code foc.items} berisi barang, minimal 1 foto wajib
 * ({@code FOC_PHOTO_REQUIRED}) dan stok van harus cukup ({@code STOCK_INSUFFICIENT}).</p>
 */
public record CheckoutRequest(
        @NotNull UUID activityId,
        String recipientName,
        String recipientPhone,
        @Valid FocPayload foc
) {

    /**
     * Barang gratis yang diserahkan saat berpamitan.
     *
     * <p><b>Id dokumen ada DI SINI, bukan di akar request</b> (keputusan 24 Agu 2026).
     * Checkout tanpa FOC tidak melahirkan dokumen apa pun — yang terjadi hanya kunjungan
     * berpindah status — jadi id di akar akan menjadi field yang pada kebanyakan permintaan
     * tidak menunjuk apa-apa. Di sini ia menunjuk satu-satunya dokumen yang benar-benar
     * lahir.</p>
     *
     * @param id        id transaksi FOC, <b>dibuat KLIEN</b> (keputusan 21 Agu 2026, J8):
     *                  checkout diantrekan di perangkat tanpa sinyal, dan id yang menunggu
     *                  jawaban server tak bisa ditunjuk siapa pun selagi mengantre. Boleh
     *                  null untuk pemanggil online; id yang sudah terpakai dibalas 409
     *                  {@code DUPLICATE_RESOURCE}, bukan ditimpa.
     * @param photoUrls URL hasil {@code POST /files/presign} ber-{@code kind=FOC} (§17);
     *                  selain itu ditolak 400 {@code FILE_URL_INVALID}.
     * @param createdTz zona (id IANA) tempat pemberian dicatat — menerangkan {@code givenAt}
     *                  yang tetap UTC. Diisi klien dari perangkatnya, dan TIDAK bisa
     *                  diturunkan dari outlet: FOC walk-in tak punya outlet sama sekali.
     */
    public record FocPayload(
            UUID id,
            @Valid List<Item> items,
            @NotNull FocReason reason,
            String notes,
            List<String> photoUrls,
            @NotBlank @ValidTimeZone String createdTz
    ) {

        /**
         * Satu baris barang gratis — <b>TANPA harga</b> (keputusan pemilik proyek,
         * 24 Agu 2026).
         *
         * <p>Nilai FOC ({@code total_value}) adalah angka INFORMASI, bukan tagihan: ia tak
         * pernah masuk hitungan penjualan mana pun (§8.4b, §14.1) dan tidak ditagihkan ke
         * siapa pun. Karena itu harganya ditetapkan SERVER dari {@code products.base_price},
         * dan klien tak diberi kesempatan menyimpang sama sekali — bukan dicocokkan lalu
         * ditolak seperti harga slip (D4), sebab menolak checkout demi angka yang tidak
         * ditagihkan berarti kunjungan tertahan di lapangan tanpa sebab yang berarti.</p>
         */
        public record Item(
                @NotNull UUID productId,
                @NotNull @Positive Integer qty
        ) {
        }
    }
}
