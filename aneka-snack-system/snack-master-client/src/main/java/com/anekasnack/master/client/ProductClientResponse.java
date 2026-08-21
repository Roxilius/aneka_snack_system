package com.anekasnack.master.client;

import java.util.UUID;

/**
 * Potret produk untuk modul lain — record standalone, tidak membocorkan
 * entity JPA. Harga dalam Rupiah utuh (BIGINT → long, DB_SCHEMA §1).
 *
 * <p><b>Diperlebar 15 Agu 2026 (ADITIF) untuk {@code GET /sync/pull} (§15.1):</b>
 * {@code categoryId}, {@code unit}, dan {@code isActive}. Ketiganya kolom cache katalog
 * di perangkat sales — tab Produk mengelompokkan menurut kategori dan mencetak satuan di
 * samping harga, keduanya saat tidak ada sinyal untuk bertanya lagi. Ditambahkan di sini
 * alih-alih lewat kontrak produk kedua: dua potret produk yang berbeda isi akan menjawab
 * berbeda begitu salah satunya berubah, dan yang berbeda dibaca di dua layar sekaligus.</p>
 *
 * <p>{@code isActive} ikut meski {@link ProductClient#listActiveProducts()} hanya
 * mengembalikan yang aktif: {@link ProductClient#getProducts(java.util.Collection)}
 * TIDAK menyaringnya (ia melabeli dokumen lama, yang produknya boleh saja sudah
 * dinonaktifkan), sehingga nilainya benar-benar bervariasi di jalur itu. Menyetelnya
 * {@code true} secara buta di perakit mana pun akan membuat produk yang sudah dimatikan
 * tetap bisa dijual dari cache.</p>
 */
public record ProductClientResponse(
        UUID id,
        String sku,
        String name,
        UUID categoryId,
        long basePrice,
        String unit,
        boolean isActive,
        int lowStockThreshold
) {
}
