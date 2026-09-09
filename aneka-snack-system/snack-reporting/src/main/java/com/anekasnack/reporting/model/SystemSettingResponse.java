package com.anekasnack.reporting.model;

import com.anekasnack.reporting.entity.SettingValueType;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Satu baris pengaturan sistem (UC-O-25).
 *
 * <p>{@code enumOptions} dipecah menjadi daftar DI SINI, bukan diteruskan mentah
 * sebagai {@code "a,b,c"}: kalau tidak, web dan mobile masing-masing menulis parser
 * koma sendiri, dan keduanya bisa berselisih soal spasi tanpa satu pun terlihat salah.
 *
 * <p>{@code id} sengaja tidak diekspos — identitas publik sebuah pengaturan adalah
 * {@code key} (itu yang dipakai di URL). Memajang UUID mengundang klien memakainya
 * sebagai identitas kedua.
 */
public record SystemSettingResponse(
        String key,
        String value,
        SettingValueType valueType,
        List<String> enumOptions,
        String description,
        String category,
        boolean editable,
        LocalDateTime updatedAt) {
}
