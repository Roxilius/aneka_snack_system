package com.anekasnack.reporting.model;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Ubah satu pengaturan (UC-O-25).
 *
 * <p>{@code @NotNull}, BUKAN {@code @NotBlank}: {@code umkm_logo_url} ter-seed
 * kosong dan harus bisa dikosongkan lagi ("tak ada logo" adalah nilai yang sah).
 * Larangan blank ditegakkan per {@code value_type} di {@code SettingValidator},
 * tempat yang tahu tipe mana yang boleh kosong.
 */
public record UpdateSettingRequest(
        @NotNull(message = "Nilai wajib diisi")
        @Size(max = 2000, message = "Nilai maksimal 2000 karakter")
        String value) {
}
