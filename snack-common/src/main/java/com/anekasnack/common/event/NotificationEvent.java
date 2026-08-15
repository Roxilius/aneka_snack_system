package com.anekasnack.common.event;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Pemberitahuan yang layak dilihat seseorang, dipancarkan modul mana pun lewat
 * {@code ApplicationEventPublisher} dan didengarkan modul notifikasi.
 *
 * <p><b>Kenapa event, bukan {@code NotificationClient}.</b> Notifikasi adalah satu-satunya
 * hal yang boleh gagal tanpa membatalkan pekerjaan yang memicunya: permintaan top-up yang
 * berhasil tersimpan tidak boleh dianulir hanya karena barisnya gagal ditulis. Dengan
 * kontrak sinkron, kegagalan itu merambat balik ke pemanggil. Sebagai tambahan, event
 * membuat penerbit tidak perlu mengetahui SIAPA yang mendengarkan — dan modul notifikasi
 * tidak perlu diimpor modul mana pun.</p>
 *
 * <p><b>Seluruh isinya String dan primitif, tanpa satu pun tipe domain</b> — kelas ini ada
 * di {@code snack-common}, yang dijaga ArchUnit agar NOL pengetahuan domain supaya bisa
 * dibawa ke project lain. {@code type} karenanya String, bukan enum: nilainya
 * ({@code TOPUP_PENDING}, {@code LOW_STOCK}, …) adalah kosakata project pemakai, dan
 * katalog sahnya ditegakkan CHECK constraint di tabel {@code notification.notifications},
 * bukan oleh library ini.</p>
 *
 * <p><b>Sasaran dinyatakan salah satu dari dua cara.</b> {@code recipientUserIds} untuk
 * orang tertentu; {@code recipientRole} untuk "siapa pun yang berperan X" — pendengarnya
 * yang menerjemahkan peran menjadi daftar orang, sebab hanya modul auth yang tahu isinya
 * dan daftar itu berubah tiap kali ada staf masuk atau keluar. Bila keduanya kosong,
 * pendengar berhak mengabaikan event ini: pemberitahuan tanpa penerima tidak akan pernah
 * terbaca siapa pun.</p>
 *
 * @param type          jenis pemberitahuan, mis. {@code "TOPUP_PENDING"}.
 * @param title         judul singkat yang dibaca lebih dulu.
 * @param body          keterangan; boleh null.
 * @param link          path tujuan saat pemberitahuan diklik, mis.
 *                      {@code "/warehouse/topup-requests"}; boleh null.
 * @param recipientRole nama peran sasaran, mis. {@code "WAREHOUSE_STAFF"}; boleh null.
 * @param recipientUserIds orang-orang sasaran; boleh kosong.
 * @param metadata      keterangan tambahan bebas (mis. {@code refId}); tidak pernah null.
 */
public record NotificationEvent(
        String type,
        String title,
        String body,
        String link,
        String recipientRole,
        List<UUID> recipientUserIds,
        Map<String, String> metadata
) {

    public NotificationEvent {
        recipientUserIds = recipientUserIds == null ? List.of() : List.copyOf(recipientUserIds);
        metadata = metadata == null ? Map.of() : Map.copyOf(metadata);
    }

    /** Pemberitahuan untuk SEMUA pemegang sebuah peran — bentuk yang paling sering dipakai. */
    public static NotificationEvent toRole(String type, String role, String title, String body,
                                           String link, Map<String, String> metadata) {
        return new NotificationEvent(type, title, body, link, role, List.of(), metadata);
    }

    /** Pemberitahuan untuk orang tertentu. */
    public static NotificationEvent toUsers(String type, Collection<UUID> userIds, String title,
                                            String body, String link,
                                            Map<String, String> metadata) {
        return new NotificationEvent(type, title, body, link, null, List.copyOf(userIds), metadata);
    }
}
