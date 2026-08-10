package com.anekasnack.master.model;

import jakarta.validation.constraints.NotBlank;

import java.util.List;
import java.util.UUID;

/** Request POST/PUT /routes (API_CONTRACT §4.7); outletIds hanya dipakai saat create. */
public record RouteRequest(
        @NotBlank String name,
        String description,
        List<UUID> outletIds
) {
}
