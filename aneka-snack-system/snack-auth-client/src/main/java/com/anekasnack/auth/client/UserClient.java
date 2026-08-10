package com.anekasnack.auth.client;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Kontrak baca user untuk modul lain (sales/trip/stock/reporting).
 *
 * <p>Ada karena FK lintas modul ke `auth.users` disimpan sebagai UUID polos
 * (PDD §2.4.2), sehingga layar yang menampilkan "kunjungan oleh siapa" atau
 * "invoice dibuat siapa" tidak punya satu pun jalur sah untuk mengubah UUID itu
 * menjadi nama. Sebelum ini modul lain hanya bisa memajang UUID mentah.</p>
 *
 * <p>User ter-soft-delete TETAP dikembalikan — berbeda dari {@code OutletClient}.
 * Alasannya: invoice dan kunjungan yang dibuat staf yang sudah keluar tetap ada di
 * riwayat, dan menyembunyikan namanya membuat baris lama tampak dibuat "oleh
 * tak-dikenal" padahal datanya utuh.</p>
 */
public interface UserClient {

    Optional<UserClientResponse> getUser(UUID userId);

    /**
     * Versi BATCH — wajib dipakai saat melabeli daftar (tabel invoice, riwayat
     * kunjungan). Memanggil {@link #getUser} per baris menghasilkan N+1 query yang
     * baru terasa setelah data lapangan menumpuk.
     *
     * <p>Id yang tidak ditemukan cukup absen dari hasil; pemanggil yang memutuskan
     * cara menampilkannya.</p>
     */
    List<UserClientResponse> getUsers(Collection<UUID> userIds);
}
