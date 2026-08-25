package com.anekasnack.sales.model;

import com.anekasnack.platform.client.validation.ValidTimeZone;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;

import java.util.List;
import java.util.UUID;

/**
 * Request POST /quotations — idempotent (API_CONTRACT §8.1).
 * confirmWithInvoice: false = konsinyasi (PENDING, tanpa invoice);
 * true = direct sale (SUCCESS + invoice auto-create).
 *
 * @param createdTz zona (id IANA) tempat dokumen dibuat, mis. {@code Asia/Makassar}.
 *                  Diisi klien dari perangkatnya, bukan diketik pengguna, dan ikut
 *                  terekam di outbox saat dokumen dibuat — bukan saat di-push, supaya
 *                  dokumen yang mengantre offline tidak memakai zona tempat sinkron.
 *                  Waktunya sendiri tetap disimpan UTC. Invoice yang lahir dari
 *                  quotation ini mewarisi zona yang sama.
 */
public record CreateQuotationRequest(
        /**
         * Id dokumen, dibuat KLIEN (§3.1a). Opsional bagi pemanggil online; id yang sudah
         * terpakai dibalas 409 {@code DUPLICATE_RESOURCE}.
         */
        UUID id,
        /**
         * Id invoice yang akan terbit bila {@code confirmWithInvoice = true} — juga dari
         * klien, dan alasannya sama: kuitansi menunjuk {@code selectedInvoiceIds}, jadi
         * pembayaran di outlet yang sama pada kunjungan yang sama mustahil diantrekan offline
         * selama id invoice-nya baru ada setelah server menjawab.
         *
         * <p>Diabaikan pada konsinyasi — di sana memang tidak ada invoice yang terbit.</p>
         */
        UUID invoiceId,
        UUID activityId,
        @NotNull UUID outletId,
        @NotNull UUID tripId,
        @NotEmpty @Valid List<Item> items,
        boolean confirmWithInvoice,
        String notes,
        /**
         * Foto barang yang diserahkan — <b>OPSIONAL</b> (keputusan pemilik proyek,
         * 24 Agu 2026).
         *
         * <p>Opsional dengan sengaja, berbeda dari foto FOC yang wajib: slip adalah dokumen
         * yang sah tanpa foto, dan mewajibkannya berarti barang yang benar-benar diserahkan
         * tidak tercatat sama sekali hanya karena kamera perangkat bermasalah — di tempat
         * yang justru paling sering bersinyal buruk.</p>
         *
         * <p>Berisi URL hasil {@code POST /files/presign} ber-{@code kind=QUOTATION} (§17);
         * URL di luar itu ditolak 400 {@code FILE_URL_INVALID}.</p>
         */
        List<String> photoUrls,
        @NotBlank @ValidTimeZone String createdTz
) {

    public record Item(
            @NotNull UUID productId,
            @NotNull @Positive Integer qty,
            @NotNull @PositiveOrZero Long unitPrice
    ) {
    }
}
