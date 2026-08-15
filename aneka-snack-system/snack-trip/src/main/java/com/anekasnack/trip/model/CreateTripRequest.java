package com.anekasnack.trip.model;

import com.anekasnack.platform.client.validation.ValidTimeZone;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;
import java.util.UUID;

/**
 * Request POST /trips (API_CONTRACT §6.1).
 *
 * @param createdTz zona (id IANA) tempat trip ini dibuat, mis. {@code Asia/Makassar}.
 *                  Diisi klien dari perangkatnya, bukan diketik pengguna dan bukan
 *                  diturunkan dari rute — pembuat trip belum tentu berada di wilayah
 *                  rutenya. Waktunya sendiri tetap disimpan UTC.
 */
public record CreateTripRequest(
        @NotNull UUID routeId,
        @NotNull UUID salesUserId,
        /**
         * OPSIONAL sejak 13 Agu 2026. Dikosongkan → dipakai van MILIK sales itu, dan
         * dibuatkan bila ia belum punya ({@code StockClient.findOrCreateVanForSales}).
         *
         * <p>Dulu {@code @NotNull}, dan itu jalan buntu bagi sales baru: tidak ada satu
         * pun endpoint yang bisa membuat lokasi bertipe VAN, sehingga satu-satunya cara
         * menyelesaikan form adalah memilih van milik orang lain — yang mencampur saldo
         * dua sales di satu baris lokasi, tanpa cara memisahkannya kembali.</p>
         *
         * <p>Bila diisi, nilainya menang — tetapi ditolak bila van itu milik sales lain.</p>
         */
        UUID vanLocationId,
        @NotNull LocalDate plannedStartDate,
        LocalDate plannedEndDate,
        String notes,
        @NotBlank @ValidTimeZone String createdTz
) {
}
