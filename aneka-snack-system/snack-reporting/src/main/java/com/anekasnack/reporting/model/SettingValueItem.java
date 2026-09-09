package com.anekasnack.reporting.model;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** Satu pasangan kunci-nilai di dalam permintaan bulk (UC-O-25). */
public record SettingValueItem(
        @NotBlank(message = "Kunci pengaturan wajib diisi")
        @Size(max = 100, message = "Kunci pengaturan maksimal 100 karakter")
        String key,

        @NotNull(message = "Nilai wajib diisi")
        @Size(max = 2000, message = "Nilai maksimal 2000 karakter")
        String value) {
}
