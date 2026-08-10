package com.anekasnack.auth.model;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

/** Request POST /users — Owner only (API_CONTRACT §4.1). */
public record CreateUserRequest(
        @NotBlank @Email String email,
        @NotBlank @Size(min = 6, message = "Minimal 6 karakter") String password,
        @NotBlank String fullName,
        String phone,
        @NotNull UUID roleId
) {
}
