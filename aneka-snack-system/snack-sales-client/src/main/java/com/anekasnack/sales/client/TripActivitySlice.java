package com.anekasnack.sales.client;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * Satu kunjungan sebuah trip, beserta KOORDINAT check-in-nya — bahan monitor trip
 * ({@code GET /api/monitoring/trips/{id}}, UC-O-18b), ditambahkan 1 Sep 2026.
 *
 * <p><b>Kenapa koordinatnya ikut di kontrak, bukan diambil terpisah.</b> Yang dicari layar
 * monitor bukan daftar kunjungan melainkan JEJAK: di mana sales berada, dan kapan terakhir
 * ia terlihat. Titik itu hanya ada di {@code activities.check_in_lat/lng} — koordinat
 * OUTLET tidak bisa menggantikannya, sebab outlet yang koordinatnya diisi kantor bukan
 * bukti bahwa seseorang pernah berdiri di sana, dan kunjungan luar-rute ke outlet yang baru
 * dibuka kerap belum punya koordinat sama sekali.</p>
 *
 * <p><b>Keduanya boleh {@code null}, dan null-nya BERMAKNA</b>: perangkat yang izin
 * lokasinya ditolak tetap boleh check-in (§7.1), jadi kunjungan tanpa titik adalah keadaan
 * normal — bukan baris rusak. Pemanggil yang memutuskan artinya; modul ini tidak menebak
 * koordinat pengganti, sebab titik yang dikarang di peta tidak bisa dibedakan dari titik
 * yang benar-benar terekam.</p>
 *
 * <p><b>Enum menjadi String</b> ({@code kind}, {@code serviceType}, {@code status}) —
 * ketiganya milik modul impl {@code snack-sales}, dan membocorkannya berarti setiap
 * pemanggil ikut memikul enum yang bukan miliknya (pola {@code TripClientResponse.status}).
 * Waktu menjadi {@link Instant}, bukan {@code LocalDateTime}: kolomnya menyimpan jam
 * dinding UTC (DB_SCHEMA §1), dan bentuk yang membawa momennya sendiri tidak bisa salah
 * ditafsirkan pemanggil yang menghitung umur data terhadap jam server.</p>
 *
 * @param completedAt {@code null} selama kunjungannya masih berjalan — itulah justru yang
 *                    dicari monitor: sales yang sedang berada di dalam sebuah toko.
 * @param createdTz   zona (id IANA) tempat kunjungan dicatat. Ikut karena jam yang dipajang
 *                    monitor harus jam tempat kejadiannya, bukan jam browser owner —
 *                    perbedaannya nyata di rute WITA/WIT.
 * @param photoCount cacah foto bukti kunjungan — CACAHNYA saja, bukan URL-nya (UC-O-18 E2).
 *                   Yang dicari monitor adalah "kunjungan mana yang membawa bukti", dan itulah
 *                   yang dijawab sebuah angka; membawa daftar URL berarti setiap penyegaran
 *                   layar mengangkut alamat berkas yang tak satu pun dibuka sampai ada
 *                   sanggahan. {@code 0} untuk kunjungan tanpa foto — nol, bukan null: tak ada
 *                   perbedaan yang perlu dijaga antara "tidak memfoto" dan "tidak diketahui",
 *                   sebab keduanya sama-sama berarti tak ada bukti yang bisa ditunjukkan.
 */
public record TripActivitySlice(
        UUID id,
        UUID outletId,
        String kind,
        String serviceType,
        String status,
        Instant checkInAt,
        Instant completedAt,
        BigDecimal latitude,
        BigDecimal longitude,
        String createdTz,
        int photoCount
) {
}
