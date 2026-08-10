package com.anekasnack.auth.client;

import java.util.UUID;

/**
 * Potret user untuk modul lain — record standalone, tidak membocorkan entity JPA
 * maupun `passwordHash`/`role` yang bukan urusan modul pemanggil.
 *
 * <p>Isinya sengaja MINIMUM: yang dibutuhkan modul lain sejauh ini hanyalah
 * mengubah `sales_user_id`/`created_by_user_id` (UUID polos, PDD §2.4.2) menjadi
 * sesuatu yang bisa dibaca manusia di layar. Menambah field ke sini berarti
 * menyebarkan detail auth ke modul yang tidak berhak mengetahuinya.</p>
 */
public record UserClientResponse(UUID id, String fullName, String email) {
}
