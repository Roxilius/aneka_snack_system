package com.anekasnack.platform.client.validation;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

import java.time.ZoneId;

/**
 * Implementasi {@link ValidTimeZone}: sah bila nilainya ada di
 * {@link ZoneId#getAvailableZoneIds()} — id WILAYAH IANA, mis. {@code Asia/Makassar}.
 *
 * <p><b>Sengaja BUKAN {@code ZoneId.of(value)}.</b> {@code ZoneId.of} juga menerima
 * bentuk offset seperti {@code "GMT+7"} dan {@code "+07:00"}, padahal
 * {@code Intl.DateTimeFormat({timeZone: "GMT+7"})} di sisi klien melempar
 * {@code RangeError} — nilai itu akan lolos tersimpan lalu MEMBUAT LAYAR GAGAL setiap
 * kali dokumennya dibuka, dan tak bisa dikoreksi tanpa menebak zona yang dimaksud.
 * Daftar {@code getAvailableZoneIds()} persis berisi yang bisa dirender klien
 * (sudah diuji: 603 id, termasuk {@code UTC} dan {@code Etc/GMT-7}); yang di luar itu
 * ({@code "WIB"}, {@code "GMT+7"}, {@code "+07:00"}, salah kapitalisasi) ditolak.</p>
 *
 * <p>{@code null} dan blank sengaja dilewatkan sebagai VALID — itu urusan
 * {@code @NotBlank}, dan menggandakan tanggung jawabnya di sini membuat satu field
 * kosong melapor dua pelanggaran sekaligus ke {@code errors.fields}.</p>
 */
public class ValidTimeZoneValidator implements ConstraintValidator<ValidTimeZone, String> {

    @Override
    public boolean isValid(String value, ConstraintValidatorContext context) {
        if (value == null || value.isBlank()) {
            return true;
        }
        return ZoneId.getAvailableZoneIds().contains(value);
    }
}
