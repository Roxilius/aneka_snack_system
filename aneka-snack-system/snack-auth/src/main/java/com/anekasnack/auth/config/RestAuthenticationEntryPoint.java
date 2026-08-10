package com.anekasnack.auth.config;

import com.anekasnack.common.web.ApiResponse;
import com.anekasnack.platform.client.ErrorCode;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.time.LocalDateTime;
import java.util.Map;

/**
 * Penolak 401 di filter chain (di luar DispatcherServlet, sehingga
 * {@code @RestControllerAdvice} tidak menjangkaunya) — menulis envelope
 * ApiResponse (API_CONTRACT §1.1) dengan {@code errors.code} (§16) manual.
 */
@Component
@RequiredArgsConstructor
public class RestAuthenticationEntryPoint implements AuthenticationEntryPoint {

    private final ObjectMapper objectMapper;

    @Override
    public void commence(HttpServletRequest request,
                         HttpServletResponse response,
                         AuthenticationException authException) throws IOException {
        ErrorCode code = (ErrorCode) request.getAttribute(JwtAuthenticationFilter.AUTH_ERROR_ATTRIBUTE);
        if (code == null) {
            code = ErrorCode.AUTH_TOKEN_INVALID;
        }
        ApiResponse<Void> body = new ApiResponse<>(
                false, code.defaultMessage(), null, Map.of("code", code.name()),
                LocalDateTime.now(), request.getRequestURI(), HttpServletResponse.SC_UNAUTHORIZED);

        response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        objectMapper.writeValue(response.getWriter(), body);
    }
}
