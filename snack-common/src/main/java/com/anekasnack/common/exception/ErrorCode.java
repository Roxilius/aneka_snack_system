package com.anekasnack.common.exception;

/**
 * Kontrak error code yang dibawa {@link BusinessException} — snack-common
 * sengaja TIDAK memiliki katalog kode domain: setiap project mendefinisikan
 * enum-nya sendiri ({@code implements} interface ini) berisi kode + pesan +
 * HTTP status miliknya (keputusan 17 Jul 2026). {@code GlobalExceptionHandler}
 * cukup membaca kontrak ini sehingga tetap generik.
 */
public interface ErrorCode {

    /** Nama kode untuk {@code errors.code} — enum otomatis menyediakannya. */
    String name();

    int httpStatus();

    String defaultMessage();
}
