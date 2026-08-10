package com.anekasnack.auth.service;

import java.util.UUID;

/** Use case logout — revoke SEMUA refresh token user (API_CONTRACT §2.4). */
public interface LogoutService {

    void execute(UUID userId);
}
