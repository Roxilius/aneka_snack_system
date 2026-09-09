package com.anekasnack.reporting.service.impl;

import com.anekasnack.reporting.entity.SystemSetting;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;

import java.net.URI;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

/**
 * Memvalidasi nilai baru sebuah pengaturan menurut {@code value_type}-nya, lalu
 * mengembalikan bentuk yang dinormalkan untuk disimpan (UC-O-25, skenario gagal E1).
 *
 * <p><b>Rentang angka hardcode di sini, bukan kolom di tabel.</b> Tiga alasannya:
 * (a) menambah kolom berarti menyunting V014 yang sudah ter-apply — aturan "sunting
 * migrasi langsung" hanya berlaku untuk V003; (b) rentang adalah aturan PROGRAM,
 * bukan data: rentang yang bisa disunting owner justru menghapus pagar yang sedang
 * dipasang di sini; (c) konsekuensi sebuah rentang ada di kode yang MEMBACA
 * pengaturan itu, jadi keduanya harus bisa berubah dalam satu commit.
 *
 * <p>Kunci yang tidak terdaftar di {@link #INTEGER_RANGES} divalidasi tipenya saja —
 * menambah baris pengaturan baru di seed karena itu tidak akan pernah membuat
 * endpoint ini pecah.
 */
final class SettingValidator {

    /** Batas kolom {@code system_settings.value} yang dipakai layar; bukan batas DB (TEXT). */
    private static final int MAX_STRING_LENGTH = 255;
    private static final int MAX_URL_LENGTH = 500;

    private static final Map<String, IntRange> INTEGER_RANGES = Map.of(
            // 0 sah: "jangan pernah beri alert". Batas atas bukan pagar bisnis —
            // ia di atas kapasitas gudang mana pun, jadi hanya penangkal salah ketik.
            "default_low_stock_threshold", new IntRange(0, 100_000),
            // 0 hari berarti invoice lahir sudah jatuh tempo; 180 hari sudah dua kali
            // lipat tempo terpanjang yang masuk akal bagi UMKM.
            "default_invoice_due_days", new IntRange(1, 180),
            // 0 sah: OVERDUE tepat setelah due_date. Lebih dari setahun berarti tak ada
            // piutang yang pernah dinyatakan macet.
            "receivable_overdue_days", new IntRange(0, 365),
            // Di bawah 10 detik klien membanjiri server (nilainya dipakai FE untuk polling);
            // satu jam adalah titik di mana "notifikasi" berhenti berarti notifikasi.
            "notification_polling_interval_sec", new IntRange(10, 3600),
            // 0 bulan membuat pembersih menghapus log yang baru ditulis hari itu juga;
            // 60 bulan menahan tabel append-only tumbuh tanpa batas.
            "audit_log_retention_months", new IntRange(1, 60),
            // Rupiah integer. 0 = FOC dilarang; batas atas menangkap salah ketik nol.
            "default_foc_limit_per_activity", new IntRange(0, 10_000_000)
    );

    private final ObjectMapper objectMapper;

    SettingValidator(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    /** Pilihan sah sebuah pengaturan ENUM; kosong untuk tipe lain. */
    static List<String> enumOptions(SystemSetting setting) {
        String raw = setting.getEnumOptions();
        if (raw == null || raw.isBlank()) {
            return List.of();
        }
        return Arrays.stream(raw.split(","))
                .map(String::trim)
                .filter(option -> !option.isEmpty())
                .toList();
    }

    /**
     * @return nilai ternormalkan yang siap disimpan
     * @throws SettingValueRejected bila nilainya tidak memenuhi aturan tipenya;
     *         pesannya sudah menyebut kunci dan batasnya, siap dipakai apa adanya
     */
    String validate(SystemSetting setting, String rawValue) {
        // Selalu di-trim: spasi di ujung nama UMKM akan tercetak di struk thermal
        // dan tidak terlihat sama sekali di form yang mengetiknya.
        String value = rawValue == null ? "" : rawValue.trim();
        String key = setting.getKey();

        return switch (setting.getValueType()) {
            case INTEGER -> validateInteger(key, value);
            case BOOLEAN -> validateBoolean(key, value);
            case ENUM -> validateEnum(setting, value);
            case URL -> validateUrl(key, value);
            case JSON -> validateJson(key, value);
            case STRING -> validateString(key, value);
        };
    }

    private String validateInteger(String key, String value) {
        int parsed;
        try {
            parsed = Integer.parseInt(value);
        } catch (NumberFormatException e) {
            IntRange range = INTEGER_RANGES.get(key);
            throw new SettingValueRejected(range == null
                    ? "%s harus bilangan bulat (diterima: '%s')".formatted(key, value)
                    : "%s harus bilangan bulat %d–%d (diterima: '%s')"
                            .formatted(key, range.min(), range.max(), value));
        }
        IntRange range = INTEGER_RANGES.get(key);
        if (range != null && (parsed < range.min() || parsed > range.max())) {
            throw new SettingValueRejected("%s harus bilangan bulat %d–%d (diterima: '%s')"
                    .formatted(key, range.min(), range.max(), value));
        }
        // Bentuk kanonik: "007" tersimpan sebagai "7" sehingga no-op guard tidak
        // menganggapnya perubahan pada penyimpanan berikutnya.
        return Integer.toString(parsed);
    }

    private String validateBoolean(String key, String value) {
        if ("true".equalsIgnoreCase(value) || "false".equalsIgnoreCase(value)) {
            return value.toLowerCase();
        }
        throw new SettingValueRejected("%s harus true atau false (diterima: '%s')".formatted(key, value));
    }

    private String validateEnum(SystemSetting setting, String value) {
        List<String> options = enumOptions(setting);
        if (options.isEmpty()) {
            // Konfigurasi barisnya sendiri yang salah — tak ada nilai yang bisa lolos.
            // Dikatakan apa adanya alih-alih menolak nilai owner yang mungkin benar.
            throw new SettingValueRejected(
                    "%s bertipe pilihan tetapi belum punya daftar pilihan".formatted(setting.getKey()));
        }
        if (!options.contains(value)) {
            throw new SettingValueRejected("%s harus salah satu dari: %s (diterima: '%s')"
                    .formatted(setting.getKey(), String.join(", ", options), value));
        }
        return value;
    }

    private String validateUrl(String key, String value) {
        // Kosong = "tak ada logo", nilai yang sah dan memang bentuk seed-nya.
        if (value.isEmpty()) {
            return value;
        }
        if (value.length() > MAX_URL_LENGTH) {
            throw new SettingValueRejected("%s maksimal %d karakter".formatted(key, MAX_URL_LENGTH));
        }
        try {
            URI uri = URI.create(value);
            String scheme = uri.getScheme();
            if (uri.getHost() == null
                    || scheme == null
                    || !(scheme.equalsIgnoreCase("http") || scheme.equalsIgnoreCase("https"))) {
                throw new IllegalArgumentException("skema atau host tidak lengkap");
            }
        } catch (IllegalArgumentException e) {
            throw new SettingValueRejected(
                    "%s harus URL http/https yang valid atau dikosongkan (diterima: '%s')"
                            .formatted(key, value));
        }
        return value;
    }

    private String validateJson(String key, String value) {
        try {
            objectMapper.readTree(value);
        } catch (JacksonException e) {
            throw new SettingValueRejected("%s bukan JSON yang valid".formatted(key));
        }
        return value;
    }

    private String validateString(String key, String value) {
        if (value.isEmpty()) {
            throw new SettingValueRejected("%s tidak boleh kosong".formatted(key));
        }
        if (value.length() > MAX_STRING_LENGTH) {
            throw new SettingValueRejected("%s maksimal %d karakter".formatted(key, MAX_STRING_LENGTH));
        }
        return value;
    }

    private record IntRange(int min, int max) {
    }

    /**
     * Penolakan satu nilai, dibawa sebagai pesan siap-pakai.
     *
     * <p>Sengaja BUKAN {@code BusinessException} langsung: jalur bulk perlu MENGUMPULKAN
     * beberapa penolakan sebelum melempar satu kegagalan gabungan, dan exception yang
     * sudah membawa kode error akan menggoda pemanggil untuk melemparnya kembali satu
     * per satu — yang membuat owner memperbaiki isian satu demi satu.
     */
    static final class SettingValueRejected extends RuntimeException {
        SettingValueRejected(String message) {
            super(message);
        }
    }
}
