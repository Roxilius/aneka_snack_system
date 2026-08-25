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
 * Request {@code POST /checkout} — langkah TERAKHIR kunjungan (API_CONTRACT §10.A.1),
 * idempotent.
 *
 * <p>{@code context = ACTIVITY} → {@code activityId} wajib, dan kunjungannya ditutup
 * ({@code COMPLETED}). {@code context = WALK_IN} → {@code walkInTripId} wajib, dan tidak ada
 * kunjungan yang ditutup.</p>
 *
 * <p>FOC opsional; bila {@code foc.items} berisi barang, minimal 1 foto wajib
 * ({@code FOC_PHOTO_REQUIRED}) dan stok van harus cukup ({@code STOCK_INSUFFICIENT}).</p>
 *
 * @param walkInReceiptId kuitansi walk-in yang menaungi pemberian ini — dibawa demi
 *                        penelusuran, tidak menentukan apa pun di sisi tulis.
 */
public record CheckoutRequest(
        @NotNull Context context,
        UUID activityId,
        UUID walkInTripId,
        UUID walkInReceiptId,
        String recipientName,
        String recipientPhone,
        @Valid FocPayload foc
) {

    public enum Context { ACTIVITY, WALK_IN }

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
