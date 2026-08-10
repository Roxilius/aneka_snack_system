package com.anekasnack.master.model;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Request POST/PUT /categories (API_CONTRACT §4.3).
 *
 * <p>{@code skuPrefix} OPSIONAL: bila kosong, service menurunkannya dari nama
 * kategori. Dibuat opsional supaya klien lama yang hanya mengirim name+description
 * tidak patah, sekaligus supaya owner tidak dipaksa memikirkan kode saat ia hanya
 * ingin menambah kategori.</p>
 */
public record CategoryRequest(
        @NotBlank @Size(max = 100) String name,
        @Size(max = 5) @Pattern(regexp = "^[A-Za-z0-9]*$",
                message = "Awalan SKU hanya boleh huruf dan angka") String skuPrefix,
        String description
) {
}
