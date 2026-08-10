package com.anekasnack.auth.service;

import com.anekasnack.auth.entity.Role;
import com.anekasnack.auth.entity.User;
import com.anekasnack.auth.model.UserResponse;
import com.anekasnack.auth.repository.RolePermissionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserResponseAssemblerTest {

    @Mock
    private RolePermissionRepository rolePermissionRepository;

    @InjectMocks
    private UserResponseAssembler assembler;

    private Role sales;

    @BeforeEach
    void setUp() {
        sales = new Role();
        sales.setId(UUID.randomUUID());
        sales.setName("SALES_STAFF");
    }

    private User user(String email) {
        User user = new User();
        user.setId(UUID.randomUUID());
        user.setEmail(email);
        user.setFullName(email);
        user.setRole(sales);
        return user;
    }

    /** Inti perbaikan N+1: satu halaman list = satu query izin per role. */
    @Test
    void memoMembuatIzinHanyaDiQuerySekaliPerRole() {
        when(rolePermissionRepository.findPermissionStrings(sales.getId()))
                .thenReturn(List.of("outlet:create"));
        Map<UUID, List<String>> memo = new HashMap<>();

        UserResponse first = assembler.toResponse(user("a@anekasnack.com"), memo);
        UserResponse second = assembler.toResponse(user("b@anekasnack.com"), memo);

        verify(rolePermissionRepository, times(1)).findPermissionStrings(sales.getId());
        assertThat(first.role().permissions()).containsExactly("outlet:create");
        assertThat(second.role().permissions()).containsExactly("outlet:create");
    }

    /** Varian tanpa memo (login/me) tetap bekerja seperti semula. */
    @Test
    void tanpaMemoTetapMerakitProfilLengkap() {
        when(rolePermissionRepository.findPermissionStrings(sales.getId()))
                .thenReturn(List.of("outlet:create"));

        UserResponse response = assembler.toResponse(user("a@anekasnack.com"));

        assertThat(response.role().name()).isEqualTo("SALES_STAFF");
        assertThat(response.role().permissions()).containsExactly("outlet:create");
    }
}
