package com.anekasnack.common.event;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Perakit potret {@code before}/{@code after} untuk {@link AuditLogEvent}.
 *
 * <p><b>Kenapa ada, padahal cuma membungkus {@code LinkedHashMap}.</b> Dialog detail di
 * UC-O-24 memajang kedua sisi berdampingan baris demi baris. Bila tiap penerbit merakit
 * petanya sendiri dengan {@code Map.of(...)}, urutan kuncinya berbeda-beda — bahkan antara
 * dua pembukaan dialog yang sama — dan pembaca melihat baris berpindah tempat, yang
 * terbaca persis seperti data yang berubah. {@code LinkedHashMap} mempertahankan urutan
 * penyisipan; kelas ini memastikan seluruh penerbit memakainya.
 *
 * <p><b>Sengaja tanpa Jackson dan tanpa Spring</b> — ia murni Java, jadi mapper potret di
 * tiap modul tetap bisa diuji tanpa merakit konteks apa pun.
 *
 * <p><b>Yang dioper ke sini haruslah nilai, bukan entity.</b> Menyerahkan entity JPA
 * membuat seluruh isinya ikut tercatat, termasuk kolom yang tidak boleh pernah muncul di
 * layar audit (hash password, token). Potret audit selalu daftar field yang dipilih
 * sengaja, bukan salinan baris.
 */
public final class AuditSnapshot {

    private final Map<String, Object> values = new LinkedHashMap<>();

    private AuditSnapshot() {
    }

    public static AuditSnapshot of() {
        return new AuditSnapshot();
    }

    /** Menyisipkan satu field; nilai {@code null} TETAP dicatat sebagai null. */
    public AuditSnapshot put(String key, Object value) {
        values.put(key, value);
        return this;
    }

    /** Menyisipkan hanya bila ada isinya — untuk field yang absennya tak bermakna. */
    public AuditSnapshot putIfPresent(String key, Object value) {
        if (value != null) {
            values.put(key, value);
        }
        return this;
    }

    public Map<String, Object> build() {
        return Collections.unmodifiableMap(new LinkedHashMap<>(values));
    }
}
