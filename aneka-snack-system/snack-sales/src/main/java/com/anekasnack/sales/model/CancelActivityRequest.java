package com.anekasnack.sales.model;

import jakarta.validation.constraints.NotBlank;

/**
 * Request POST /activities/{id}/cancel (API_CONTRACT §7.4).
 * Side effect: rollback total — stock return di-revert, quotation di-void.
 */
public record CancelActivityRequest(
        @NotBlank String reason
) {
}
