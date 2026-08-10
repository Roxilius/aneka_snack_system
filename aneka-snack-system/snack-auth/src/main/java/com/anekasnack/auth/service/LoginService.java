package com.anekasnack.auth.service;

import com.anekasnack.auth.model.LoginRequest;
import com.anekasnack.auth.model.LoginResponse;

/** Use case login (API_CONTRACT §2.1). */
public interface LoginService {

    LoginResponse execute(LoginRequest request, String ipAddress, String userAgent);
}
