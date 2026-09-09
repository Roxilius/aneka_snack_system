package com.anekasnack.reporting.model;

/**
 * Berkas hasil ekspor beserta identitasnya, untuk endpoint unduhan (UC-O-26 §19).
 *
 * <p>Nama berkas dan tipe kontennya ikut, tidak dirakit ulang di controller: keduanya dibaca
 * browser bersamaan, dan berkas {@code .xlsx} yang bertipe PDF akan dibuka Excel sebagai
 * berkas rusak. Satu tempat yang menyusunnya — service — membuat keduanya mustahil
 * berselisih.</p>
 *
 * <p>Bukan record yang dipajang di daftar: ia membawa seluruh byte workbook, dan satu-satunya
 * jalur yang boleh menghasilkannya adalah permintaan unduhan.</p>
 */
public record ReportExportFile(String fileName, String contentType, byte[] content) {
}
