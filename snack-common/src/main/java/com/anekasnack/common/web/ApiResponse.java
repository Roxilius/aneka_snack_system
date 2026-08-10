package com.anekasnack.common.web;

import java.util.LinkedHashMap;
import java.util.Map;
import java.time.LocalDateTime;

/**
 * Wrapper response universal — format wajib semua endpoint
 * (API_CONTRACT.md §1.1).
 *
 * @param success  {@code true} bila operasi berhasil
 * @param message  pesan human-readable (Bahasa Indonesia)
 * @param data     payload; {@code null} bila gagal
 * @param errors   {@code null} bila sukses; selain itu selalu berbentuk
 *                 {@code {code, [fields]}} — lihat {@link #validationError}
 * @param timestamp waktu server (ISO-8601)
 * @param path     path endpoint yang dipanggil
 * @param status   HTTP status code
 */
public record ApiResponse<T>(
        boolean success,
        String message,
        T data,
        Object errors,
        LocalDateTime timestamp,
        String path,
        Integer status
) {

    public static <T> ApiResponse<T> ok(T data, String message, String path) {
        return new ApiResponse<>(true, message, data, null, LocalDateTime.now(), path, 200);
    }

    public static <T> ApiResponse<T> created(T data, String message, String path) {
        return new ApiResponse<>(true, message, data, null, LocalDateTime.now(), path, 201);
    }

    public static <T> ApiResponse<T> error(String message, int status, String path) {
        return new ApiResponse<>(false, message, null, null, LocalDateTime.now(), path, status);
    }

    /**
     * Validasi gagal (400). Peta field→pesan DISARANGKAN di bawah {@code fields},
     * bukan ditaruh langsung di {@code errors}.
     *
     * <p>Dulu keduanya berbagi ruang yang sama, sehingga {@code errors.code} berarti
     * dua hal: kode error pada kegagalan biasa, tetapi pesan validasi bila kebetulan
     * ada field bernama {@code code}. Outlet punya field seperti itu — akibatnya klien
     * membaca pesan validasi sebagai kode error, gagal mengenalinya, lalu menampilkan
     * "Validation failed" apa adanya SEKALIGUS membuang error field-nya sehingga isian
     * yang salah tak pernah disorot. Menyarangkan membuat {@code errors.code} selalu
     * berarti satu hal saja.</p>
     */
    public static <T> ApiResponse<T> validationError(Object fields, String path) {
        Map<String, Object> errors = new LinkedHashMap<>();
        errors.put("code", "VALIDATION_FAILED");
        errors.put("fields", fields);
        return new ApiResponse<>(false, "Validation failed", null, errors, LocalDateTime.now(), path, 400);
    }
}
