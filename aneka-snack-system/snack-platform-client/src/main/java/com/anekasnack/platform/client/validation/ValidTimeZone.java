package com.anekasnack.platform.client.validation;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Nilainya harus id zona waktu IANA yang sah, mis. {@code Asia/Makassar}.
 *
 * <p>Dipakai pada field {@code createdTz} di request pembuatan dokumen: zona tempat
 * dokumen dibuat ikut disimpan supaya waktunya bisa DITAMPILKAN ULANG memakai jam
 * dinding pembuatnya. Waktu itu sendiri tetap UTC.</p>
 *
 * <p><b>Kenapa divalidasi, bukan diterima apa adanya:</b> nilai seperti {@code "WIB"}
 * atau {@code "GMT+7"} membuat {@code Intl.DateTimeFormat} di sisi klien melempar
 * {@code RangeError}, dan begitu tersimpan ia MEMBUAT LAYAR GAGAL setiap kali dokumen
 * itu dibuka — tak ada cara mengoreksinya belakangan tanpa menebak zona mana yang
 * sebenarnya dimaksud. Yang diterima hanya id WILAYAH (lihat
 * {@link ValidTimeZoneValidator} untuk kenapa {@code ZoneId.of} saja tidak cukup).</p>
 *
 * <p><b>Kenapa TIDAK dibatasi ke empat zona Indonesia:</b> {@code Asia/Kuala_Lumpur}
 * diterima sama sahnya dengan {@code Asia/Makassar}. Perangkat yang zonanya salah-setel
 * tetap menghasilkan tampilan yang KONSISTEN — struk dicetak perangkat yang sama, jadi
 * angka di layar owner cocok dengan kertas di tangan sales, dan itulah yang dikejar.
 * Lagipula {@code createdTz} tidak pernah diketik manusia dan tak tampil di layar mana
 * pun, sehingga 400 atasnya adalah penolakan yang tak bisa diperbaiki sales di lapangan:
 * pada aplikasi mobile yang offline-first, mutasinya akan mendekam di outbox lalu jatuh
 * ke {@code needs_review} dan penjualan sungguhan hilang gara-gara setelan jam ponsel.</p>
 *
 * <p>Pelanggaran menjadi {@code 400 VALIDATION_FAILED} lewat GlobalExceptionHandler
 * (snack-common), dengan nama field di {@code errors.fields} — tanpa kode error baru.</p>
 */
@Documented
@Constraint(validatedBy = ValidTimeZoneValidator.class)
@Target({ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT})
@Retention(RetentionPolicy.RUNTIME)
public @interface ValidTimeZone {

    String message() default "Zona waktu tidak dikenal (harap kirim id IANA, mis. Asia/Makassar)";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}
