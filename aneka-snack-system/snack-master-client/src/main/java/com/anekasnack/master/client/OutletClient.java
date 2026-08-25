package com.anekasnack.master.client;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * Kontrak baca outlet untuk modul lain (stock/trip/sales/reporting) — mis. memeriksa
 * outlet ACTIVE sebelum transaksi (FR-MD-04). Outlet soft-deleted tidak
 * pernah dikembalikan.
 */
public interface OutletClient {

    Optional<OutletClientResponse> getOutlet(UUID outletId);

    /**
     * Ambil banyak outlet sekaligus (anti N+1 lintas modul) — dipakai reporting saat
     * mengisi outletName sedaftar "Transaksi Terakhir" pada dashboard owner. Kunci map =
     * outletId; outlet soft-deleted atau id tak dikenal tidak muncul di map (pemanggil
     * memperlakukannya sebagai tak ada). Pola yang sama dengan
     * {@code ProductClient.getProducts}.
     */
    Map<UUID, OutletClientResponse> getOutlets(Collection<UUID> outletIds);

    /**
     * Isi koordinat outlet dari GPS sales — <b>HANYA bila keduanya masih kosong</b>
     * (API_CONTRACT §7.1, D13–D16).
     *
     * <p><b>Namanya menyatakan MAKSUD, bukan operasi.</b> Bukan {@code setCoordinates}:
     * nama seperti itu mengundang pemakaian sebagai jalur ubah koordinat umum, padahal
     * mengubah koordinat outlet adalah wewenang owner lewat {@code PUT /outlets/{id}}.
     * Yang dibuka di sini persis satu hal — mengisi yang belum pernah terisi.</p>
     *
     * <p><b>Penjaga "hanya bila kosong" hidup DI SINI, bukan di pemanggil.</b> Kalau modul
     * sales yang membaca lalu menulis, dua check-in yang hampir bersamaan bisa sama-sama
     * membaca "kosong" lalu yang belakangan menimpa yang duluan — persis hal yang aturan
     * ini ada untuk mencegahnya. Pemeriksaan dan penulisannya karena itu satu operasi di
     * dalam modul yang memiliki tabelnya.</p>
     *
     * <p><b>Idempoten:</b> outlet yang koordinatnya sudah ada adalah no-op, bukan galat.
     * Kunjungan kedua dari titik yang berbeda TIDAK menggeser titik yang pertama.</p>
     *
     * <p><b>Ini panggilan ANTAR-MODUL di satu proses, bukan endpoint HTTP</b> — tidak ada
     * {@code @PreAuthorize} yang berlaku, dan sales memang TIDAK diberi
     * {@code outlet:update}. Jangan "memperbaikinya" dengan memberikan izin itu: ia membuka
     * pengubahan seluruh data outlet, jauh melampaui satu koordinat kosong.</p>
     *
     * <p>Berlaku untuk outlet berstatus apa pun yang masih hidup, termasuk
     * {@code PENDING_APPROVAL} — outlet buatan sales lahir tanpa koordinat, dan justru
     * itulah yang paling membutuhkannya (UC-S-05).</p>
     *
     * @return {@code true} bila baris ini benar-benar terisi oleh panggilan ini
     */
    boolean fillCoordinatesIfEmpty(UUID outletId, BigDecimal latitude, BigDecimal longitude);
}
