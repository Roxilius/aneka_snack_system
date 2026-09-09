package com.anekasnack.reporting.model;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;

import java.util.List;

/**
 * Simpan sekelompok pengaturan sekaligus (UC-O-25).
 *
 * <p>Daftar objek, BUKAN map JSON {@code {"umkm_name": "..."}}: map mustahil
 * divalidasi {@code @Valid} per elemen, dan pesan kesalahannya kehilangan posisi
 * sehingga tak bisa menyebut kunci mana yang ditolak.
 */
public record BulkUpdateSettingsRequest(
        @NotEmpty(message = "Tidak ada pengaturan yang dikirim")
        @Valid
        List<SettingValueItem> settings) {
}
