package com.anekasnack.master.model;

import jakarta.validation.constraints.NotNull;

import java.util.UUID;

/** Request POST /routes/{id}/assign-sales (API_CONTRACT §4.7). */
public record AssignSalesRequest(
        @NotNull UUID salesUserId
) {
}
