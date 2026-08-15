package com.anekasnack.auth.service.impl;

import com.anekasnack.auth.entity.Role;
import com.anekasnack.auth.entity.User;
import com.anekasnack.auth.model.UserResponse;
import com.anekasnack.auth.repository.UserRepository;
import com.anekasnack.auth.service.UserResponseAssembler;
import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.platform.client.ErrorCode;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MeServiceTest {

    @Mock
    private UserRepository userRepository;
    @Mock
    private UserResponseAssembler userResponseAssembler;

    @InjectMocks
    private MeServiceImpl meService;

    private User user;

    @BeforeEach
    void setUp() {
        Role role = new Role();
        role.setId(UUID.randomUUID());
        role.setName("OWNER");
        user = new User();
        user.setId(UUID.randomUUID());
        user.setEmail("owner@anekasnack.com");
        user.setFullName("Bapak Hasan");
        user.setRole(role);
        user.setActive(true);
    }

    @Test
    void meMengembalikanProfilLengkap() {
        UserResponse expected = new UserResponse(user.getId(), user.getEmail(), user.getFullName(),
                null, new UserResponse.RoleSummary(UUID.randomUUID(), "OWNER", List.of("outlet:approve")),
                true, LocalDateTime.now(), LocalDateTime.now());
        when(userRepository.findByIdWithRole(user.getId())).thenReturn(Optional.of(user));
        when(userResponseAssembler.toResponse(user)).thenReturn(expected);

        UserResponse profile = meService.execute(user.getId());

        assertThat(profile).isSameAs(expected);
    }

    @Test
    void meUserTakDitemukanDitolakTokenInvalid() {
        UUID unknownId = UUID.randomUUID();
        when(userRepository.findByIdWithRole(unknownId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> meService.execute(unknownId))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getCode()).isEqualTo(ErrorCode.AUTH_TOKEN_INVALID));
    }

    @Test
    void meUserNonaktifDitolakTokenInvalid() {
        user.setActive(false);
        when(userRepository.findByIdWithRole(user.getId())).thenReturn(Optional.of(user));

        assertThatThrownBy(() -> meService.execute(user.getId()))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getCode()).isEqualTo(ErrorCode.AUTH_TOKEN_INVALID));
    }
}
