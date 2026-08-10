package com.anekasnack.auth.service.impl;

import com.anekasnack.auth.entity.User;
import com.anekasnack.auth.model.UserResponse;
import com.anekasnack.auth.repository.UserRepository;
import com.anekasnack.auth.service.MeService;
import com.anekasnack.auth.service.UserResponseAssembler;
import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.platform.client.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

/** Profil user dari access token (API_CONTRACT §2.3). */
@Service
@RequiredArgsConstructor
public class MeServiceImpl implements MeService {

    private final UserRepository userRepository;
    private final UserResponseAssembler userResponseAssembler;

    @Override
    @Transactional(readOnly = true)
    public UserResponse execute(UUID userId) {
        return userRepository.findByIdWithRole(userId)
                .filter(User::isActive)
                .map(userResponseAssembler::toResponse)
                .orElseThrow(() -> new BusinessException(ErrorCode.AUTH_TOKEN_INVALID));
    }
}
