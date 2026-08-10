package com.anekasnack.master.client;

import java.util.UUID;

/**
 * Potret outlet untuk modul lain — record standalone, tidak membocorkan
 * entity JPA. {@code status} berupa String nama enum
 * ({@code PENDING_APPROVAL} / {@code ACTIVE} / {@code INACTIVE}) karena
 * enum aslinya milik modul impl master.
 */
public record OutletClientResponse(
        UUID id,
        String name,
        String status
) {
}
