package com.anekasnack.common.event;

import java.util.UUID;

/**
 * Satu perubahan pada data sensitif, dipancarkan modul mana pun lewat
 * {@code ApplicationEventPublisher} dan didengarkan modul reporting (FR-AUDIT-01, UC-O-24).
 *
 * <p><b>Kenapa event, bukan {@code AuditLogClient}.</b> Alasannya sama dengan
 * {@link NotificationEvent}: penerbit tidak perlu tahu siapa yang mendengarkan, dan modul
 * reporting tidak perlu diimpor modul mana pun. Konsekuensi yang harus DISADARI dan
 * berbeda dari notifikasi: pendengarnya berjalan {@code AFTER_COMMIT}, sehingga baris
 * audit BISA hilang bila penyimpanannya gagal sementara perubahannya sudah commit. Itu
 * harga yang dibayar supaya jejak audit tidak pernah membatalkan perubahan yang sah.
 * Jalur {@code system_settings} (UC-O-25) sengaja TIDAK dipindah ke event dan tetap
 * sinkron di dalam transaksi — dua jaminan yang berbeda, keduanya disengaja.
 *
 * <p><b>Seluruh isinya String, UUID, dan primitif — tanpa satu pun tipe domain.</b> Kelas
 * ini ada di {@code snack-common} yang dijaga ArchUnit agar NOL pengetahuan domain supaya
 * bisa dibawa ke project lain. {@code action} karenanya String, bukan enum: katalog sahnya
 * ({@code CREATE}, {@code UPDATE}, {@code DELETE}, {@code APPROVE}, {@code REJECT})
 * ditegakkan CHECK constraint di tabel {@code reporting.audit_logs}, bukan oleh library ini.
 *
 * <p><b>{@code beforeJson}/{@code afterJson} sudah berupa JSON, bukan objek hidup.</b>
 * Kalau event membawa entity, yang men-serialisasi adalah pendengar — di
 * {@code AFTER_COMMIT}, yakni saat session JPA penerbit bisa saja sudah tertutup, sehingga
 * relasi lazy meledak di dalam pendengar, di luar transaksi, tanpa satu pun pemanggil yang
 * bisa memperbaikinya. Serialisasinya terjadi di penerbit, di dalam transaksinya.
 *
 * @param entityType nama TABEL yang berubah ({@code "outlets"}, {@code "price_codes"},
 *                   {@code "users"}, {@code "receipts"}, {@code "products"}), bukan nama kelas.
 * @param entityId   id baris yang berubah.
 * @param action     salah satu katalog aksi; String, lihat catatan di atas.
 * @param beforeJson keadaan sebelum sebagai JSON objek; {@code null} untuk CREATE.
 * @param afterJson  keadaan sesudah sebagai JSON objek; {@code null} untuk DELETE.
 * @param summary    ringkasan satu baris untuk daftar; dipotong 255 oleh penyimpannya.
 * @param actor      pelaku; tidak pernah null — pakai {@link AuditActor#system()} bila tak ada.
 */
public record AuditLogEvent(
        String entityType,
        UUID entityId,
        String action,
        String beforeJson,
        String afterJson,
        String summary,
        AuditActor actor
) {

    public AuditLogEvent {
        actor = actor == null ? AuditActor.system() : actor;
    }
}
