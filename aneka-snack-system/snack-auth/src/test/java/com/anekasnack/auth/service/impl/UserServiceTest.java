package com.anekasnack.auth.service.impl;

import com.anekasnack.auth.entity.Role;
import com.anekasnack.auth.entity.User;
import com.anekasnack.auth.model.CreateUserRequest;
import com.anekasnack.auth.model.ResetPasswordRequest;
import com.anekasnack.auth.model.UpdateUserRequest;
import com.anekasnack.auth.model.UserResponse;
import com.anekasnack.auth.repository.RoleRepository;
import com.anekasnack.auth.repository.UserRepository;
import com.anekasnack.auth.security.authorization.RolePermissionCache;
import com.anekasnack.auth.security.session.WebSessionService;
import com.anekasnack.auth.service.RefreshTokenStore;
import com.anekasnack.auth.service.UserResponseAssembler;
import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.common.exception.ResourceNotFoundException;
import com.anekasnack.platform.client.ErrorCode;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    private static final UUID SELF_ID = UUID.fromString("550e8400-e29b-41d4-a716-446655440000");

    @Mock
    private UserRepository userRepository;
    @Mock
    private RoleRepository roleRepository;
    @Mock
    private UserResponseAssembler assembler;
    @Mock
    private PasswordEncoder passwordEncoder;
    @Mock
    private RolePermissionCache rolePermissionCache;
    @Mock
    private WebSessionService webSessionService;
    @Mock
    private RefreshTokenStore refreshTokenStore;

    @InjectMocks
    private UserServiceImpl userService;

    private Role salesRole;
    private User existingUser;

    @BeforeEach
    void setUp() {
        salesRole = new Role();
        salesRole.setId(UUID.randomUUID());
        salesRole.setName("SALES_STAFF");

        existingUser = new User();
        existingUser.setId(UUID.randomUUID());
        existingUser.setEmail("uda@anekasnack.com");
        existingUser.setFullName("Uda Joni");
        existingUser.setRole(salesRole);
    }

    private CreateUserRequest createRequest() {
        return new CreateUserRequest("baru@anekasnack.com", "password123",
                "Uni Sari", "+628111222333", salesRole.getId());
    }

    private UserResponse sampleResponse() {
        return new UserResponse(existingUser.getId(), "baru@anekasnack.com", "Uni Sari",
                "+628111222333", new UserResponse.RoleSummary(UUID.randomUUID(), "SALES_STAFF", List.of()),
                true, null, LocalDateTime.now());
    }

    // ---------- CREATE ----------

    @Test
    void createMenyimpanPasswordTerHashBukanPlain() {
        when(userRepository.existsByEmailIncludingDeleted("baru@anekasnack.com")).thenReturn(false);
        when(roleRepository.findById(salesRole.getId())).thenReturn(Optional.of(salesRole));
        when(passwordEncoder.encode("password123")).thenReturn("$2a$10$hash-bcrypt");
        when(userRepository.saveAndFlush(any())).thenAnswer(inv -> inv.getArgument(0));
        when(assembler.toResponse(any())).thenReturn(sampleResponse());

        userService.create(createRequest());

        ArgumentCaptor<User> saved = ArgumentCaptor.forClass(User.class);
        verify(userRepository).saveAndFlush(saved.capture());
        assertThat(saved.getValue().getPasswordHash()).isEqualTo("$2a$10$hash-bcrypt");
        assertThat(saved.getValue().getPasswordHash()).isNotEqualTo("password123");
        assertThat(saved.getValue().getRole()).isEqualTo(salesRole);
    }

    @Test
    void createEmailDuplikatDitolak409() {
        when(userRepository.existsByEmailIncludingDeleted("baru@anekasnack.com")).thenReturn(true);

        assertThatThrownBy(() -> userService.create(createRequest()))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getCode()).isEqualTo(ErrorCode.DUPLICATE_RESOURCE));
        verify(userRepository, never()).saveAndFlush(any());
    }

    @Test
    void createRoleIdTakDikenalDitolak404() {
        when(userRepository.existsByEmailIncludingDeleted("baru@anekasnack.com")).thenReturn(false);
        when(roleRepository.findById(salesRole.getId())).thenReturn(Optional.empty());

        assertThatThrownBy(() -> userService.create(createRequest()))
                .isInstanceOf(ResourceNotFoundException.class);
        verify(userRepository, never()).saveAndFlush(any());
    }

    // ---------- UPDATE ----------

    @Test
    void updateMenonaktifkanDiriSendiriDitolak400() {
        existingUser.setId(SELF_ID);
        when(userRepository.findByIdWithRole(SELF_ID)).thenReturn(Optional.of(existingUser));

        UpdateUserRequest request = new UpdateUserRequest("uda@anekasnack.com", "Uda Joni",
                null, salesRole.getId(), false);
        assertThatThrownBy(() -> userService.update(SELF_ID, request, SELF_ID))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getCode()).isEqualTo(ErrorCode.VALIDATION_FAILED));
    }

    @Test
    void updateUserLainSuksesMengubahRoleDanStatus() {
        Role warehouse = new Role();
        warehouse.setId(UUID.randomUUID());
        warehouse.setName("WAREHOUSE_STAFF");
        when(userRepository.findByIdWithRole(existingUser.getId()))
                .thenReturn(Optional.of(existingUser));
        when(roleRepository.findById(warehouse.getId())).thenReturn(Optional.of(warehouse));
        when(assembler.toResponse(existingUser)).thenReturn(sampleResponse());

        userService.update(existingUser.getId(),
                new UpdateUserRequest("uda@anekasnack.com", "Uda Joni", "+62812",
                        warehouse.getId(), false), SELF_ID);

        assertThat(existingUser.getRole()).isEqualTo(warehouse);
        assertThat(existingUser.isActive()).isFalse();
        // Ganti role/nonaktif harus langsung terasa di token lama
        verify(rolePermissionCache).evictUser(existingUser.getId());
    }

    // ---------- UPDATE: email (pelunasan utang identitas akun, 10 Agu 2026) ----------

    @Test
    void updateTanpaMengubahEmailTidakBentrokDenganDirinyaSendiri() {
        when(userRepository.findByIdWithRole(existingUser.getId()))
                .thenReturn(Optional.of(existingUser));
        when(roleRepository.findById(salesRole.getId())).thenReturn(Optional.of(salesRole));
        when(assembler.toResponse(existingUser)).thenReturn(sampleResponse());

        // Hanya nomor telepon yang berubah — email dikirim apa adanya.
        userService.update(existingUser.getId(),
                new UpdateUserRequest("uda@anekasnack.com", "Uda Joni", "+62899",
                        salesRole.getId(), true), SELF_ID);

        assertThat(existingUser.getPhone()).isEqualTo("+62899");
        // Pemeriksaan keunikan TIDAK dijalankan sama sekali: email user itu sendiri
        // selalu ada di tabel, jadi memeriksanya berarti setiap update ditolak 409.
        verify(userRepository, never()).existsByEmailIncludingDeletedAndIdNot(any(), any());
    }

    @Test
    void updateEmailHanyaBerbedaHurufBesarBukanPerubahan() {
        when(userRepository.findByIdWithRole(existingUser.getId()))
                .thenReturn(Optional.of(existingUser));
        when(roleRepository.findById(salesRole.getId())).thenReturn(Optional.of(salesRole));
        when(assembler.toResponse(existingUser)).thenReturn(sampleResponse());

        // Indeks uniknya lower(email), jadi ini bukan perubahan bagi DB.
        userService.update(existingUser.getId(),
                new UpdateUserRequest("Uda@AnekaSnack.com", "Uda Joni", null,
                        salesRole.getId(), true), SELF_ID);

        verify(userRepository, never()).existsByEmailIncludingDeletedAndIdNot(any(), any());
    }

    @Test
    void updateEmailBentrokDitolak409TermasukMilikUserTerhapus() {
        when(userRepository.findByIdWithRole(existingUser.getId()))
                .thenReturn(Optional.of(existingUser));
        // existsByEmailIncludingDeletedAndIdNot native → menembus soft delete, sehingga
        // email bekas akun yang sudah dihapus tetap dianggap terpakai (DB_SCHEMA §3.1).
        when(userRepository.existsByEmailIncludingDeletedAndIdNot("bekas@anekasnack.com",
                existingUser.getId())).thenReturn(true);

        assertThatThrownBy(() -> userService.update(existingUser.getId(),
                new UpdateUserRequest("bekas@anekasnack.com", "Uda Joni", null,
                        salesRole.getId(), true), SELF_ID))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getCode()).isEqualTo(ErrorCode.DUPLICATE_RESOURCE));

        assertThat(existingUser.getEmail()).isEqualTo("uda@anekasnack.com");
    }

    @Test
    void updateEmailBaruSuksesDanTIDAKMencabutSesi() {
        when(userRepository.findByIdWithRole(existingUser.getId()))
                .thenReturn(Optional.of(existingUser));
        when(userRepository.existsByEmailIncludingDeletedAndIdNot("baru@anekasnack.com",
                existingUser.getId())).thenReturn(false);
        when(roleRepository.findById(salesRole.getId())).thenReturn(Optional.of(salesRole));
        when(assembler.toResponse(existingUser)).thenReturn(sampleResponse());

        userService.update(existingUser.getId(),
                new UpdateUserRequest("baru@anekasnack.com", "Uda Joni", null,
                        salesRole.getId(), true), SELF_ID);

        assertThat(existingUser.getEmail()).isEqualTo("baru@anekasnack.com");
        // Identitas sesi & JWT memakai userId, bukan email — memaksa login ulang demi
        // sekadar ganti email adalah hukuman yang tak perlu.
        verify(webSessionService, never()).deleteAllForUser(any(), any());
        verify(refreshTokenStore, never()).revokeAll(any());
    }

    // ---------- DELETE ----------

    @Test
    void deleteDiriSendiriDitolak400() {
        assertThatThrownBy(() -> userService.delete(SELF_ID, SELF_ID))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getCode()).isEqualTo(ErrorCode.VALIDATION_FAILED));
        verify(userRepository, never()).delete(any());
        verify(rolePermissionCache, never()).evictUser(any());
    }

    @Test
    void deleteUserLainMemanggilSoftDelete() {
        when(userRepository.findByIdWithRole(existingUser.getId()))
                .thenReturn(Optional.of(existingUser));

        userService.delete(existingUser.getId(), SELF_ID);

        // repo.delete = soft delete (@SQLDelete set deleted_at pada entity User)
        verify(userRepository).delete(existingUser);
        verify(rolePermissionCache).evictUser(existingUser.getId());
    }

    // ---------- RESET PASSWORD (§4.1, 10 Agu 2026) ----------

    @Test
    void resetPasswordDiriSendiriDitolak400() {
        assertThatThrownBy(() -> userService.resetPassword(SELF_ID,
                new ResetPasswordRequest("password-baru"), SELF_ID))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getCode()).isEqualTo(ErrorCode.VALIDATION_FAILED));

        // Tidak ada yang berubah dan tidak ada sesi yang dicabut — kalau owner bisa
        // mereset dirinya tanpa password lama, sesi yang dicuri bisa menguncinya keluar.
        verify(userRepository, never()).findByIdWithRole(any());
        verify(webSessionService, never()).deleteAllForUser(any(), any());
    }

    @Test
    void resetPasswordStafMenyimpanHashDanMencabutSeluruhSesi() {
        when(userRepository.findByIdWithRole(existingUser.getId()))
                .thenReturn(Optional.of(existingUser));
        when(passwordEncoder.encode("password-baru")).thenReturn("$2a$10$hash-baru");

        userService.resetPassword(existingUser.getId(),
                new ResetPasswordRequest("password-baru"), SELF_ID);

        assertThat(existingUser.getPasswordHash()).isEqualTo("$2a$10$hash-baru");
        assertThat(existingUser.getPasswordHash()).isNotEqualTo("password-baru");
        // `null` = tanpa pengecualian: SELURUH sesi staf itu diputus, termasuk yang
        // sedang berjalan. Password baru yang tidak memutus akses lama tak berguna.
        verify(webSessionService).deleteAllForUser(existingUser.getId(), null);
        verify(refreshTokenStore).revokeAll(existingUser.getId());
    }

    // ---------- LIST ----------

    @Test
    void listMembangunPatternLowercaseDiService() {
        Pageable pageable = PageRequest.of(0, 20);
        when(userRepository.search(eq("SALES_STAFF"), eq("%budi%"), eq(pageable)))
                .thenReturn(new PageImpl<>(List.of(existingUser), pageable, 1));
        when(assembler.toResponse(eq(existingUser), any())).thenReturn(sampleResponse());

        var page = userService.list("SALES_STAFF", "Budi", pageable);

        assertThat(page.content()).hasSize(1);
        assertThat(page.metadata().totalElements()).isEqualTo(1);
    }

    @Test
    void listTanpaFilterMengirimNull() {
        Pageable pageable = PageRequest.of(0, 20);
        when(userRepository.search(eq(null), eq(null), eq(pageable)))
                .thenReturn(new PageImpl<>(List.of(), pageable, 0));

        var page = userService.list(null, "  ", pageable);

        assertThat(page.content()).isEmpty();
    }
}
