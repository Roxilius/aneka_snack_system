package com.anekasnack.auth.config;

import com.anekasnack.auth.security.authorization.RolePermissionCache;
import com.anekasnack.auth.security.authorization.RolePermissionCache.UserAccess;
import com.anekasnack.platform.client.ErrorCode;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.JwtValidationException;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Autentikasi per-request: baca access token dari header
 * {@code Authorization: Bearer} — dikirim langsung oleh klien mobile,
 * atau disuntikkan {@link SessionResolveFilter} untuk sesi web opaque.
 * Filter TIDAK pernah menulis response — bila token bermasalah, kode
 * errornya dititipkan sebagai request attribute dan penolakan 401
 * diserahkan ke {@link RestAuthenticationEntryPoint}.
 *
 * <p>Sengaja BUKAN {@code @Component}: bean bertipe Filter ikut didaftarkan
 * Spring Boot sebagai servlet filter container sehingga jalan dua kali dan
 * SecurityContext-nya tertimpa. Instansiasi hanya di {@link SecurityConfig}.</p>
 */
@Slf4j
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    /** Request attribute berisi {@link ErrorCode} untuk entry point. */
    public static final String AUTH_ERROR_ATTRIBUTE = "AUTH_ERROR_CODE";

    private static final String BEARER_PREFIX = "Bearer ";

    private final JwtDecoder jwtDecoder;
    private final RolePermissionCache rolePermissionCache;

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        String token = resolveToken(request);
        if (token != null) {
            try {
                Jwt jwt = jwtDecoder.decode(token);
                // Role & status dibaca LIVE dari cache/DB, bukan claim "role":
                // ganti role, nonaktifkan, atau hapus user berlaku seketika
                // pada token lama (claim di-set saat login, hidup 1 jam).
                Optional<UserAccess> access =
                        rolePermissionCache.accessOf(UUID.fromString(jwt.getSubject()));
                if (access.isEmpty() || !access.get().active()) {
                    log.debug("Token milik user nonaktif/terhapus ditolak: {}", jwt.getSubject());
                    request.setAttribute(AUTH_ERROR_ATTRIBUTE, ErrorCode.AUTH_TOKEN_INVALID);
                } else {
                    var authentication = new UsernamePasswordAuthenticationToken(
                            jwt.getSubject(), null, authorities(access.get().role()));
                    SecurityContextHolder.getContext().setAuthentication(authentication);
                }
            } catch (IllegalArgumentException e) {
                log.debug("Subject token bukan UUID: {}", e.getMessage());
                request.setAttribute(AUTH_ERROR_ATTRIBUTE, ErrorCode.AUTH_TOKEN_INVALID);
            } catch (JwtValidationException e) {
                // Validator default NimbusJwtDecoder hanya JwtTimestampValidator
                log.debug("Access token kadaluwarsa: {}", e.getMessage());
                request.setAttribute(AUTH_ERROR_ATTRIBUTE, ErrorCode.AUTH_TOKEN_EXPIRED);
            } catch (JwtException e) {
                log.debug("Access token tidak valid: {}", e.getMessage());
                request.setAttribute(AUTH_ERROR_ATTRIBUTE, ErrorCode.AUTH_TOKEN_INVALID);
            }
        }
        filterChain.doFilter(request, response);
    }

    /**
     * {@code ROLE_<nama>} untuk {@code hasRole()}, ditambah satu authority per
     * izin ({@code product:create}) untuk {@code hasAuthority()} — izin
     * dibaca dari DB via cache, bukan dari token, agar pencabutan tidak
     * menunggu access token kadaluwarsa (1 jam).
     */
    private List<SimpleGrantedAuthority> authorities(String roleName) {
        List<SimpleGrantedAuthority> authorities = new ArrayList<>();
        authorities.add(new SimpleGrantedAuthority("ROLE_" + roleName));
        rolePermissionCache.permissionsOf(roleName).stream()
                .map(SimpleGrantedAuthority::new)
                .forEach(authorities::add);
        return authorities;
    }

    private String resolveToken(HttpServletRequest request) {
        String header = request.getHeader("Authorization");
        if (header != null && header.startsWith(BEARER_PREFIX)) {
            return header.substring(BEARER_PREFIX.length());
        }
        return null;
    }
}
