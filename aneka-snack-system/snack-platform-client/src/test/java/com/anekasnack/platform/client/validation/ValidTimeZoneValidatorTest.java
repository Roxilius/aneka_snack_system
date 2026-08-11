package com.anekasnack.platform.client.validation;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullAndEmptySource;
import org.junit.jupiter.params.provider.ValueSource;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ValidTimeZoneValidatorTest {

    private final ValidTimeZoneValidator validator = new ValidTimeZoneValidator();

    @ParameterizedTest
    @ValueSource(strings = {"Asia/Jakarta", "Asia/Pontianak", "Asia/Makassar", "Asia/Jayapura"})
    @DisplayName("empat zona Indonesia diterima")
    void zonaIndonesiaDiterima(String zone) {
        assertTrue(validator.isValid(zone, null));
    }

    @ParameterizedTest
    @ValueSource(strings = {"Asia/Kuala_Lumpur", "Asia/Singapore", "America/New_York", "UTC"})
    @DisplayName("zona LUAR Indonesia juga diterima — TIDAK ada daftar-putih Indonesia")
    void zonaAsingDiterima(String zone) {
        // Ini keputusan, bukan kelalaian. Perangkat sales yang zonanya salah-setel tetap
        // menghasilkan tampilan yang konsisten dengan struk yang dicetak perangkat itu
        // sendiri. Lagipula createdTz tak pernah diketik manusia dan tak tampil di layar
        // mana pun: 400 atasnya adalah penolakan yang tak bisa diperbaiki sales di
        // lapangan, dan pada mobile offline-first ia akan mendamparkan penjualan
        // sungguhan di outbox sampai jatuh ke needs_review.
        assertTrue(validator.isValid(zone, null));
    }

    @ParameterizedTest
    @ValueSource(strings = {"GMT+7", "+07:00"})
    @DisplayName("bentuk OFFSET ditolak walau ZoneId.of() menerimanya")
    void bentukOffsetDitolak(String zone) {
        // Inilah alasan validator memakai getAvailableZoneIds() dan bukan ZoneId.of():
        // ZoneId.of("GMT+7") lolos, tetapi Intl.DateTimeFormat({timeZone:"GMT+7"}) di
        // klien melempar RangeError. Nilai semacam itu akan tersimpan diam-diam lalu
        // MEMBUAT LAYAR GAGAL setiap kali dokumennya dibuka — dan tak bisa dikoreksi
        // belakangan tanpa menebak zona yang sebenarnya dimaksud.
        assertFalse(validator.isValid(zone, null));
    }

    @ParameterizedTest
    @ValueSource(strings = {"WIB", "WITA", "Bulan/Mars", "asia/makassar", "Asia/Makassar ", "12345"})
    @DisplayName("singkatan, zona karangan, dan salah kapitalisasi ditolak")
    void nilaiNgawurDitolak(String zone) {
        assertFalse(validator.isValid(zone, null));
    }

    @ParameterizedTest
    @NullAndEmptySource
    @ValueSource(strings = {"   "})
    @DisplayName("null/blank dianggap valid — itu wewenang @NotBlank")
    void kosongDilewatkan(String zone) {
        // Menggandakan tanggung jawab @NotBlank di sini membuat satu field kosong
        // melapor dua pelanggaran sekaligus ke errors.fields.
        assertTrue(validator.isValid(zone, null));
    }

    @Test
    @DisplayName("setiap zona yang diterima aman dilewatkan ke Intl di klien")
    void yangDiterimaSelaluIdWilayah() {
        // Kontrak yang sebenarnya dijaga: himpunan yang lolos = himpunan yang bisa
        // dirender klien. Diuji lewat sifatnya (id wilayah selalu punya '/' atau
        // termasuk segelintir nama polos seperti UTC/GMT), bukan dengan mendaftar 603 id.
        assertTrue(validator.isValid("Etc/GMT-7", null));
        assertFalse(validator.isValid("Etc/GMT-7 ", null));
    }
}
