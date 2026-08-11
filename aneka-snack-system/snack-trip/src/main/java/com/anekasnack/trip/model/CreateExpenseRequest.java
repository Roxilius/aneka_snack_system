package com.anekasnack.trip.model;

import com.anekasnack.platform.client.validation.ValidTimeZone;
import com.anekasnack.trip.entity.ExpenseCategory;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Request POST /expenses — idempotent, boleh kapan saja selama trip
 * IN_PROGRESS (API_CONTRACT §12.1). Foto struk via multipart terpisah.
 *
 * @param createdTz zona (id IANA) tempat biaya dicatat, mis. {@code Asia/Makassar}.
 *                  Diisi klien dari perangkatnya, bukan diketik pengguna. Menerangkan
 *                  {@code spentAt}, yang tetap disimpan UTC — biaya perjalanan justru
 *                  paling sering dicatat jauh dari zona kantor.
 */
public record CreateExpenseRequest(
        @NotNull UUID tripId,
        @NotNull ExpenseCategory category,
        @NotNull @Positive Long amount,
        LocalDateTime spentAt,
        String notes,
        @NotBlank @ValidTimeZone String createdTz
) {
}
