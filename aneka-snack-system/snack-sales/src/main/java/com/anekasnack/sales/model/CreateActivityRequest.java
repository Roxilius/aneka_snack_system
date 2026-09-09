package com.anekasnack.sales.model;

import com.anekasnack.platform.client.validation.ValidTimeZone;
import com.anekasnack.sales.entity.ActivityKind;
import com.anekasnack.sales.entity.ActivityServiceType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Request POST /activities — pembuka sebuah episode kerja lapangan, idempotent
 * (API_CONTRACT §7.1). Lat/lng boleh null bila GPS gagal lock 10 detik (R-06).
 *
 * <p><b>Dua bentuk, satu endpoint</b> (26 Agu 2026). {@code OUTLET_VISIT} adalah check-in di
 * sebuah toko; {@code WALK_IN} adalah penjualan kepada pembeli perorangan di depan van, yang
 * memakai rantai dokumen yang SAMA persis dan hanya berbeda dua hal: tidak ada balance stock,
 * dan tagihannya wajib dibayar di tempat. Endpoint {@code POST /walk-in-sales} yang dulu
 * dijanjikan §10.1 karena itu DICABUT — rantai kedua yang mirip akan menyimpang dari yang
 * pertama tepat pada aturan yang paling jarang disentuh.</p>
 *
 * @param kind        jenis episode. Baku {@code OUTLET_VISIT} bila tak disebut, sehingga
 *                    pemanggil lama tidak berubah. <b>Disilang-validasi dengan
 *                    {@code outletId}</b>, dan itu bukan formalitas: bila walk-in disimpulkan
 *                    dari "{@code outletId} kosong", satu check-in outlet yang kehilangan
 *                    parameternya (URL yang tertinggal, payload yang cacat) akan tercatat
 *                    sebagai penjualan di van — dokumennya sah, tak ada layar yang terlihat
 *                    salah, dan kunjungan itu lenyap dari {@code COUNT(DISTINCT outlet_id)}
 *                    yang dipakai dashboard maupun peringkat sales.
 * @param outletId    WAJIB pada {@code OUTLET_VISIT}, WAJIB kosong pada {@code WALK_IN} —
 *                    ditegakkan service, bukan {@code @NotNull}, sebab yang menentukan
 *                    wajib-tidaknya adalah {@code kind}. DDL menegakkan hal yang sama lewat
 *                    CHECK {@code activities_walk_in_or_outlet}.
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
 *                    Baku {@code NORMAL} bila tak disebut. Pada {@code WALK_IN} nilainya
 *                    DIPAKSA {@code NORMAL} — "toko tutup" tak punya arti di depan van, dan
 *                    walk-in yang lahir {@code COMPLETED} tak akan pernah bisa menjual apa pun.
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
        ActivityKind kind,
        UUID outletId,
        ActivityServiceType serviceType,
        BigDecimal checkInLat,
        BigDecimal checkInLng,
        LocalDateTime checkInAt,
        String notes,
        List<String> photoUrls,
        @NotBlank @ValidTimeZone String createdTz
) {
}
