package com.anekasnack.sales.model;

import com.anekasnack.platform.client.validation.ValidTimeZone;
import com.anekasnack.sales.entity.ActivityServiceType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Request POST /activities — check-in kunjungan outlet, idempotent
 * (API_CONTRACT §7.1). Lat/lng boleh null bila GPS gagal lock 10 detik (R-06).
 *
 * @param id          id dokumen, <b>dibuat KLIEN</b> (keputusan 21 Agu 2026). Tanpa ini
 *                    seluruh dokumen anak — quotation, checkout, swap, foto — mustahil
 *                    diantrekan offline: semuanya menunjuk {@code activityId}, dan di
 *                    lapangan tanpa sinyal tidak ada yang bisa memberikan id dari server.
 *                    Boleh null untuk pemanggil online (server yang membuatkan); id yang
 *                    sudah terpakai dibalas 409 {@code DUPLICATE_RESOURCE}, bukan ditimpa.
 * @param serviceType hasil kunjungan. {@code NORMAL} → status {@code STARTED} dan
 *                    transaksi menempel padanya; {@code CLOSED} (outlet tutup) → langsung
 *                    {@code COMPLETED} dan tidak boleh punya transaksi apa pun. Bukan
 *                    {@code CANCELED}: outlet tutup adalah hasil kunjungan yang SAH dan
 *                    benar-benar terjadi, sedangkan CANCELED berarti "catatan ini keliru".
 *                    Baku {@code NORMAL} bila tak disebut.
 * @param photoUrls   bukti kedatangan, OPSIONAL (revisi FR-ACT-01b): mewajibkannya
 *                    menghalangi penjualan di tempat bersinyal buruk — persis tempat yang
 *                    paling sering dikunjungi. Berisi URL hasil {@code POST /files/presign}
 *                    (§17); URL di luar itu ditolak 400 {@code FILE_URL_INVALID}. Foto yang
 *                    diambil SESUDAH check-in masuk lewat {@code POST /activities/{id}/photos}.
 * @param createdTz   zona (id IANA) tempat check-in terjadi, mis. {@code Asia/Makassar}.
 *                    Diisi klien dari perangkatnya, bukan diketik pengguna, dan TIDAK bisa
 *                    diturunkan dari outlet: walk-in tak punya outlet sama sekali.
 *                    Menerangkan {@code checkInAt}, yang tetap UTC.
 */
public record CreateActivityRequest(
        UUID id,
        @NotNull UUID tripId,
        @NotNull UUID outletId,
        ActivityServiceType serviceType,
        BigDecimal checkInLat,
        BigDecimal checkInLng,
        LocalDateTime checkInAt,
        String notes,
        List<String> photoUrls,
        @NotBlank @ValidTimeZone String createdTz
) {
}
