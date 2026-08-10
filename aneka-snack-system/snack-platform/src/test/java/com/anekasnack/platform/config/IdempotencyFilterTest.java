package com.anekasnack.platform.config;

import com.anekasnack.common.idempotency.Idempotent;
import com.anekasnack.common.idempotency.IdempotencyFilter;
import com.anekasnack.common.idempotency.IdempotencyStore;
import com.anekasnack.common.idempotency.IdempotencyStore.CachedResponse;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerExecutionChain;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;
import tools.jackson.databind.ObjectMapper;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/**
 * Filter kini generik di snack-common; diuji dari sini karena registrasinya
 * ({@code PlatformWebConfig}) dan implementasi store-nya
 * ({@code IdempotencyServiceImpl}) milik modul platform.
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class IdempotencyFilterTest {

    private static final String VALID_KEY = "550e8400-e29b-41d4-a716-446655440000";
    private static final String BODY = "{\"email\":\"owner@anekasnack.com\"}";

    @Mock
    private IdempotencyStore idempotencyStore;
    @Mock
    private RequestMappingHandlerMapping handlerMapping;
    @Mock
    private FilterChain filterChain;

    private IdempotencyFilter filter;
    private MockHttpServletResponse response;

    @BeforeEach
    void setUp() {
        filter = new IdempotencyFilter(idempotencyStore, handlerMapping, new ObjectMapper());
        response = new MockHttpServletResponse();
    }

    private MockHttpServletRequest mutatingRequest(String key) {
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/quotations");
        request.setContent(BODY.getBytes());
        if (key != null) {
            request.addHeader(IdempotencyFilter.HEADER, key);
        }
        return request;
    }

    private void endpointRequiresKey(boolean required) throws Exception {
        Object handler = required
                ? new HandlerMethod(new AnnotatedEndpoint(),
                        AnnotatedEndpoint.class.getMethod("create"))
                : new HandlerMethod(new PlainEndpoint(),
                        PlainEndpoint.class.getMethod("create"));
        when(handlerMapping.getHandler(any())).thenReturn(new HandlerExecutionChain(handler));
    }

    @Test
    void requestNonMutatingDilewatiTanpaMenyentuhIdempotency() throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/quotations");

        filter.doFilter(request, response, filterChain);

        verify(filterChain).doFilter(request, response);
        verifyNoInteractions(idempotencyStore);
    }

    @Test
    void keyAbsenDiEndpointIdempotentMenjadi400() throws Exception {
        endpointRequiresKey(true);

        filter.doFilter(mutatingRequest(null), response, filterChain);

        assertThat(response.getStatus()).isEqualTo(400);
        assertThat(response.getContentAsString()).contains("IDEMPOTENCY_KEY_MISSING");
        verifyNoInteractions(filterChain);
    }

    @Test
    void keyAbsenDiEndpointBiasaTetapDilanjutkan() throws Exception {
        endpointRequiresKey(false);

        filter.doFilter(mutatingRequest(null), response, filterChain);

        verify(filterChain).doFilter(any(), any());
        verifyNoInteractions(idempotencyStore);
    }

    @Test
    void keyBukanUuidV4Menjadi400() throws Exception {
        // UUID v1 (digit versi '1') — format UUID benar tapi versi salah
        filter.doFilter(mutatingRequest("550e8400-e29b-11d4-a716-446655440000"),
                response, filterChain);

        assertThat(response.getStatus()).isEqualTo(400);
        assertThat(response.getContentAsString()).contains("IDEMPOTENCY_KEY_INVALID");
        verifyNoInteractions(filterChain);
    }

    @Test
    void keyBukanUuidSamaSekaliMenjadi400() throws Exception {
        filter.doFilter(mutatingRequest("bukan-uuid"), response, filterChain);

        assertThat(response.getStatus()).isEqualTo(400);
        assertThat(response.getContentAsString()).contains("IDEMPOTENCY_KEY_INVALID");
    }

    @Test
    void hitDenganHashSamaMengembalikanResponseCachedTanpaMenjalankanHandler() throws Exception {
        CachedResponse cached = new CachedResponse(hashOf(BODY), 201,
                "{\"success\":true,\"data\":{\"id\":\"abc\"}}");
        when(idempotencyStore.find(VALID_KEY)).thenReturn(java.util.Optional.of(cached));

        filter.doFilter(mutatingRequest(VALID_KEY), response, filterChain);

        assertThat(response.getStatus()).isEqualTo(201);
        assertThat(response.getContentAsString()).isEqualTo("{\"success\":true,\"data\":{\"id\":\"abc\"}}");
        verifyNoInteractions(filterChain);
        verify(idempotencyStore, never()).save(anyString(), any(), anyString(), anyString(),
                anyString(), anyInt(), anyString());
    }

    @Test
    void hitDenganHashBerbedaMenjadi409() throws Exception {
        CachedResponse cached = new CachedResponse("hash-dari-body-lain", 201, "{\"success\":true}");
        when(idempotencyStore.find(VALID_KEY)).thenReturn(java.util.Optional.of(cached));

        filter.doFilter(mutatingRequest(VALID_KEY), response, filterChain);

        assertThat(response.getStatus()).isEqualTo(409);
        assertThat(response.getContentAsString()).contains("IDEMPOTENCY_BODY_MISMATCH");
        verifyNoInteractions(filterChain);
    }

    @Test
    void missDenganResponseSuksesDisimpan() throws Exception {
        when(idempotencyStore.find(VALID_KEY)).thenReturn(java.util.Optional.empty());
        respondWith(201, "{\"success\":true}");

        filter.doFilter(mutatingRequest(VALID_KEY), response, filterChain);

        verify(idempotencyStore).save(eq(VALID_KEY), eq(null), eq("POST"), eq("/api/quotations"),
                eq(hashOf(BODY)), eq(201), eq("{\"success\":true}"));
        assertThat(response.getContentAsString()).isEqualTo("{\"success\":true}");
    }

    /** Kebijakan cache 2xx-saja: 422 harus bisa di-retry dengan key yang sama. */
    @Test
    void missDenganResponseGagalTidakDisimpan() throws Exception {
        when(idempotencyStore.find(VALID_KEY)).thenReturn(java.util.Optional.empty());
        respondWith(422, "{\"success\":false}");

        filter.doFilter(mutatingRequest(VALID_KEY), response, filterChain);

        verify(idempotencyStore, never()).save(anyString(), any(), anyString(), anyString(),
                anyString(), anyInt(), anyString());
    }

    @Test
    void bodyTetapTerbacaHandlerMeskiSudahDiHashLebihDulu() throws Exception {
        when(idempotencyStore.find(VALID_KEY)).thenReturn(java.util.Optional.empty());
        StringBuilder seenByHandler = new StringBuilder();
        org.mockito.Mockito.doAnswer(invocation -> {
            var req = (jakarta.servlet.http.HttpServletRequest) invocation.getArgument(0);
            seenByHandler.append(new String(req.getInputStream().readAllBytes()));
            return null;
        }).when(filterChain).doFilter(any(), any());

        filter.doFilter(mutatingRequest(VALID_KEY), response, filterChain);

        assertThat(seenByHandler.toString()).isEqualTo(BODY);
    }

    private void respondWith(int status, String body) throws Exception {
        org.mockito.Mockito.doAnswer(invocation -> {
            var res = (jakarta.servlet.http.HttpServletResponse) invocation.getArgument(1);
            res.setStatus(status);
            res.getWriter().write(body);
            return null;
        }).when(filterChain).doFilter(any(), any());
    }

    private static String hashOf(String body) throws Exception {
        return java.util.HexFormat.of().formatHex(
                java.security.MessageDigest.getInstance("SHA-256").digest(body.getBytes()));
    }

    static class AnnotatedEndpoint {
        @Idempotent
        public void create() {
        }
    }

    static class PlainEndpoint {
        public void create() {
        }
    }
}
