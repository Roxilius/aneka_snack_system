package com.anekasnack.auth.service;

import com.anekasnack.auth.model.UserResponse;

import java.util.UUID;

/** Use case profil user dari access token (API_CONTRACT §2.3). */
public interface MeService {

    UserResponse execute(UUID userId);
}
