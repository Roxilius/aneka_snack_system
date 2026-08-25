package com.anekasnack.common.idempotency;

import com.anekasnack.common.exception.CommonErrorCode;
import com.anekasnack.common.exception.ErrorCode;
import com.anekasnack.common.idempotency.IdempotencyStore.CachedResponse;
import com.anekasnack.common.web.ApiResponse;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.annotation.AnnotatedElementUtils;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerExecutionChain;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;
import org.springframework.web.util.ContentCachingResponseWrapper;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDateTime;
import java.util.HexFormat;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

/**
 * Idempotency untuk request mutating: key yang sama mengembalikan response
 * tersimpan (via {@link IdempotencyStore} milik project) tanpa mengeksekusi
 * ulang business logic.
 *
 * <p>Daftarkan SETELAH filter chain Spring Security agar SecurityContext
 * sudah terisi saat mencatat user_id — rantai Auth → Idempotency.</p>
 *
 * <p>Sengaja BUKAN {@code @Component}: bean bertipe Filter ikut didaftarkan
 * Spring Boot sebagai servlet filter container sehingga jalan dua kali.
 * Instansiasi lewat {@code FilterRegistrationBean} di config project.</p>
 *
 * <p>Kebijakan cache: <b>hanya response 2xx</b> (keputusan 16 Jul 2026) —
 * meng-cache kegagalan mengunci klien pada key yang sama meski kondisi
 * penyebabnya sudah diperbaiki.</p>
 */
@Slf4j
@RequiredArgsConstructor
public class IdempotencyFilter extends OncePerRequestFilter {

    public static final String HEADER = "X-Idempotency-Key";

    private static final Set<String> MUTATING_METHODS = Set.of("POST", "PUT", "PATCH", "DELETE");

    /** UUID v4: digit versi '4' + variant [89ab]. */
    private static final Pattern UUID_V4 = Pattern.compile(
            "^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$",
            Pattern.CASE_INSENSITIVE);

    private final IdempotencyStore idempotencyStore;
    private final RequestMappingHandlerMapping handlerMapping;
    private final ObjectMapper objectMapper;

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        if (!MUTATING_METHODS.contains(request.getMethod())) {
            filterChain.doFilter(request, response);
            return;
        }

        String key = request.getHeader(HEADER);
        if (key == null || key.isBlank()) {
            if (requiresIdempotency(request)) {
                writeError(request, response, CommonErrorCode.IDEMPOTENCY_KEY_MISSING);
                log.warn("Header {} tidak ditemukan di {} {} (endpoint @Idempotent)", HEADER, request.getMethod(), request.getRequestURI());
                return;
            }
            filterChain.doFilter(request, response);
            return;
        }
        if (!UUID_V4.matcher(key).matches()) {
            writeError(request, response, CommonErrorCode.IDEMPOTENCY_KEY_INVALID);
            return;
        }

        CachedBodyHttpServletRequest cachedRequest = new CachedBodyHttpServletRequest(request);
        String requestHash = sha256(cachedRequest.body());

        Optional<CachedResponse> cached = idempotencyStore.find(key);
        if (cached.isPresent()) {
            CachedResponse hit = cached.get();
            if (!requestHash.equals(hit.requestHash())) {
                log.warn("Key idempotency {} dipakai ulang dengan body berbeda di {} {}",
                        key, request.getMethod(), request.getRequestURI());
                writeError(request, response, CommonErrorCode.IDEMPOTENCY_BODY_MISMATCH);
                return;
            }
            log.info("Replay response ter-cache untuk key idempotency {} ({} {})",
                    key, request.getMethod(), request.getRequestURI());
            replay(response, hit);
            return;
        }

        ContentCachingResponseWrapper responseWrapper = new ContentCachingResponseWrapper(response);
        try {
            filterChain.doFilter(cachedRequest, responseWrapper);
            int status = responseWrapper.getStatus();
            if (isSuccess(status)) {
                String body = new String(responseWrapper.getContentAsByteArray(), StandardCharsets.UTF_8);
                idempotencyStore.save(key, currentUserId(), request.getMethod(),
                        request.getRequestURI(), requestHash, status, body);
            } else {
                log.debug("Response {} tidak di-cache (kebijakan 2xx-saja) untuk key {}", status, key);
            }
        } finally {
            responseWrapper.copyBodyToResponse();
        }
    }

    /** Hanya endpoint ber-{@link Idempotent} yang mewajibkan header. */
    private boolean requiresIdempotency(HttpServletRequest request) {
        try {
            HandlerExecutionChain chain = handlerMapping.getHandler(request);
            if (chain == null || !(chain.getHandler() instanceof HandlerMethod handlerMethod)) {
                return false;
            }
            return AnnotatedElementUtils.hasAnnotation(handlerMethod.getMethod(), Idempotent.class)
                    || AnnotatedElementUtils.hasAnnotation(handlerMethod.getBeanType(), Idempotent.class);
        } catch (Exception e) {
            // Resolusi handler gagal (mis. URL tak dikenal) → biarkan
            // DispatcherServlet yang memutuskan; jangan menolak di sini.
            log.debug("Tidak bisa meresolusi handler untuk {}: {}",
                    request.getRequestURI(), e.getMessage());
            return false;
        }
    }

    private static boolean isSuccess(int status) {
        return status >= 200 && status < 300;
    }

    /** Sub dari access token = UUID user; null bila anonim/bukan UUID. */
    private static UUID currentUserId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || auth.getName() == null) {
            return null;
        }
        try {
            return UUID.fromString(auth.getName());
        } catch (IllegalArgumentException e) {
            return null; // principal anonymousUser (mis. /api/auth/login)
        }
    }

    private static String sha256(byte[] body) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(body));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 wajib tersedia di setiap JVM", e);
        }
    }

    private static void replay(HttpServletResponse response, CachedResponse hit) throws IOException {
        response.setStatus(hit.responseStatus());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.getWriter().write(hit.responseBody());
    }

    /**
     * Envelope ditulis manual: exception di dalam filter tidak menjangkau
     * {@code @RestControllerAdvice} (DispatcherServlet belum terlibat).
     */
    private void writeError(HttpServletRequest request, HttpServletResponse response,
                            ErrorCode code) throws IOException {
        ApiResponse<Void> body = new ApiResponse<>(
                false, code.defaultMessage(), null, Map.of("code", code.name()),
                LocalDateTime.now(), request.getRequestURI(), code.httpStatus());
        response.setStatus(code.httpStatus());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        objectMapper.writeValue(response.getWriter(), body);
    }
}
