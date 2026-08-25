package com.anekasnack.sales.model;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Request {@code POST /activities/{id}/photos} (API_CONTRACT §7.2).
 *
 * <p><b>JSON, bukan multipart</b> (21 Agu 2026). Berkasnya tidak pernah melewati backend:
 * klien meminta izin unggah (§17.1), meng-{@code PUT} langsung ke penyimpanan, lalu
 * mengirim URL hasilnya ke sini. Varian multipart yang sempat direncanakan §7.2 dicabut.</p>
 *
 * <p><b>Endpoint ini untuk foto yang diambil SESUDAH check-in</b> — etalase setelah barang
 * ditata, kondisi barang yang diretur. Foto saat tiba ikut di body check-in (§7.1), sebab
 * di lapangan tanpa sinyal activity-nya belum punya id dari server.</p>
 *
 * @param photoUrls URL hasil presign; yang di luar itu ditolak 400 {@code FILE_URL_INVALID}
 * @param caption   keterangan opsional, berlaku untuk seluruh foto di permintaan ini
 * @param capturedAt kapan fotonya DIAMBIL, bukan kapan sampai di server — keduanya bisa
 *                   berjarak berhari-hari bila sales bekerja di daerah tanpa sinyal. Null →
 *                   server memakai waktu terima.
 */
public record AddActivityPhotosRequest(
        @NotNull @NotEmpty @Size(max = 10) List<String> photoUrls,
        String caption,
        LocalDateTime capturedAt
) {
}
