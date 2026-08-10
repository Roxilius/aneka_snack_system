package com.anekasnack.common.web;

import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.common.exception.CommonErrorCode;
import com.anekasnack.common.exception.ErrorCode;
import jakarta.servlet.http.HttpServletRequest;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.InvalidDataAccessApiUsageException;
// Spring Data Commons 4: pindah dari org.springframework.data.mapping
import org.springframework.data.core.PropertyReferenceException;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

/**
 * Pemetaan exception → envelope ApiResponse (API_CONTRACT §1.1) untuk
 * SELURUH aplikasi — berlaku lintas modul karena component scan berakar di
 * {@code com.anekasnack}. Satu-satunya {@code @RestControllerAdvice} di app,
 * sehingga tidak ada advice yang saling berebut dan {@code @Order} tak perlu.
 *
 * <p>Generik penuh: status &amp; kode dibaca dari kontrak {@link ErrorCode},
 * katalog kode konkret milik project (enum di modul kontrak project).</p>
 *
 * <p>Exception yang dilempar di dalam filter chain (mis. 401 dari Spring
 * Security) TIDAK sampai ke sini — DispatcherServlet belum terlibat; itu
 * ditangani entry point / filter project yang menulis envelope-nya sendiri.</p>
 */
@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {

    /** Status diambil dari {@code code.httpStatus()} — handler tidak mengenal kode spesifik. */
    @ExceptionHandler(BusinessException.class)
    public ResponseEntity<ApiResponse<Void>> handleBusiness(BusinessException ex,
                                                            HttpServletRequest request) {
        ErrorCode code = ex.getCode();
        log.debug("BusinessException {} di {}: {}", code, request.getRequestURI(), ex.getMessage());
        return ResponseEntity.status(code.httpStatus())
                .body(envelope(ex.getMessage(), code, code.httpStatus(), request));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiResponse<Void>> handleValidation(MethodArgumentNotValidException ex,
                                                              HttpServletRequest request) {
        Map<String, String> fieldErrors = new LinkedHashMap<>();
        for (FieldError error : ex.getBindingResult().getFieldErrors()) {
            fieldErrors.putIfAbsent(error.getField(), error.getDefaultMessage());
        }
        return ResponseEntity.badRequest()
                .body(ApiResponse.validationError(fieldErrors, request.getRequestURI()));
    }

    /** Body absen/JSON rusak → 400 dengan envelope yang sama (bukan error page Boot). */
    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ApiResponse<Void>> handleUnreadableBody(HttpServletRequest request) {
        return ResponseEntity.badRequest()
                .body(ApiResponse.validationError(
                        Map.of("body", "Request body wajib dan harus JSON valid"),
                        request.getRequestURI()));
    }

    /**
     * Query param WAJIB yang tidak dikirim → 400 dengan NAMA paramnya di
     * {@code errors.fields}, bukan 500.
     *
     * <p>Tanpa handler ini ia jatuh ke {@link #handleUnexpected} dan klien menerima
     * "terjadi kesalahan pada server" untuk sesuatu yang sepenuhnya bisa ia perbaiki
     * sendiri — tanpa satu pun petunjuk parameter mana yang kurang. Bentuk balasannya
     * disamakan dengan validasi body ({@code errors.fields}) supaya form di klien
     * menempelkan pesannya ke isian yang tepat lewat jalur yang sama.</p>
     */
    @ExceptionHandler(MissingServletRequestParameterException.class)
    public ResponseEntity<ApiResponse<Void>> handleMissingParam(MissingServletRequestParameterException ex,
                                                                HttpServletRequest request) {
        return ResponseEntity.badRequest()
                .body(ApiResponse.validationError(
                        Map.of(ex.getParameterName(), "Parameter wajib diisi"),
                        request.getRequestURI()));
    }

    /**
     * Nilai param/path variable yang tidak bisa dikonversi ke tipenya (mis.
     * {@code ?outletId=bukan-uuid}) → 400 dengan nama paramnya.
     *
     * <p>Gejala dan sebabnya sama persis dengan param yang hilang: kesalahan klien yang
     * dulu keluar sebagai 500. Dipisah dari handler di atas hanya karena Spring memakai
     * exception berbeda untuk "tidak dikirim" dan "dikirim tapi salah bentuk".</p>
     */
    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ApiResponse<Void>> handleTypeMismatch(MethodArgumentTypeMismatchException ex,
                                                                HttpServletRequest request) {
        String tipe = ex.getRequiredType() == null ? "nilai yang benar"
                : ex.getRequiredType().getSimpleName();
        return ResponseEntity.badRequest()
                .body(ApiResponse.validationError(
                        Map.of(ex.getName(), "Nilai '" + ex.getValue() + "' bukan " + tipe + " yang valid"),
                        request.getRequestURI()));
    }

    /**
     * Properti sort tidak dikenal (mis. {@code ?sort=string} dari placeholder
     * Swagger) → 400: kesalahan input klien, bukan error server.
     */
    @ExceptionHandler(PropertyReferenceException.class)
    public ResponseEntity<ApiResponse<Void>> handleUnknownProperty(PropertyReferenceException ex,
                                                                   HttpServletRequest request) {
        return ResponseEntity.badRequest()
                .body(ApiResponse.validationError(
                        Map.of("sort", "Properti '" + ex.getPropertyName()
                                + "' tidak dikenal — format sort: properti,arah (mis. createdAt,desc)"),
                        request.getRequestURI()));
    }

    /**
     * Spring Data melempar exception ini untuk sort expression tak valid pada
     * findAll/@Query ber-Pageable — itu kesalahan input klien → 400. Pesan
     * lain dari exception yang sama bisa jadi bug pemrograman, tetap 500.
     */
    @ExceptionHandler(InvalidDataAccessApiUsageException.class)
    public ResponseEntity<ApiResponse<Void>> handleInvalidDataAccess(InvalidDataAccessApiUsageException ex,
                                                                     HttpServletRequest request) {
        if (ex.getMessage() != null && ex.getMessage().contains("Sort expression")) {
            return ResponseEntity.badRequest()
                    .body(ApiResponse.validationError(
                            Map.of("sort", "Parameter sort tidak valid — format: properti,arah "
                                    + "(mis. createdAt,desc)"),
                            request.getRequestURI()));
        }
        return handleUnexpected(ex, request);
    }

    /** URL tidak dikenal → 404 ber-envelope, bukan halaman error default. */
    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ApiResponse<Void>> handleNoResource(HttpServletRequest request) {
        ErrorCode code = CommonErrorCode.RESOURCE_NOT_FOUND;
        return ResponseEntity.status(code.httpStatus())
                .body(envelope(code.defaultMessage(), code, code.httpStatus(), request));
    }

    /**
     * Otorisasi gagal di level method ({@code @PreAuthorize}) → 403.
     * {@code AuthorizationDeniedException} adalah subclass
     * {@link AccessDeniedException}, jadi keduanya tertangkap di sini.
     */
    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ApiResponse<Void>> handleAccessDenied(HttpServletRequest request) {
        ErrorCode code = CommonErrorCode.PERMISSION_DENIED;
        return ResponseEntity.status(code.httpStatus())
                .body(envelope(code.defaultMessage(), code, code.httpStatus(), request));
    }

    /**
     * Jaring pengaman: apa pun yang tidak terduga → 500 dengan errorId pendek.
     * Detail internal hanya masuk log; klien cukup menyebut errorId saat
     * melapor sehingga stack trace bisa dicari tanpa membocorkannya.
     */
    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiResponse<Void>> handleUnexpected(Exception ex,
                                                              HttpServletRequest request) {
        String errorId = UUID.randomUUID().toString().substring(0, 8);
        log.error("Unhandled exception [{}] di {} {}", errorId,
                request.getMethod(), request.getRequestURI(), ex);
        ApiResponse<Void> body = new ApiResponse<>(
                false, "Terjadi kesalahan pada server (errorId: " + errorId + ")",
                null, null, LocalDateTime.now(), request.getRequestURI(), 500);
        return ResponseEntity.internalServerError().body(body);
    }

    /**
     * {@code ApiResponse.error()} tidak bisa mengisi {@code errors.code},
     * jadi envelope dibangun lewat canonical constructor record.
     */
    private static ApiResponse<Void> envelope(String message, ErrorCode code, int status,
                                              HttpServletRequest request) {
        return new ApiResponse<>(false, message, null, Map.of("code", code.name()),
                LocalDateTime.now(), request.getRequestURI(), status);
    }
}
