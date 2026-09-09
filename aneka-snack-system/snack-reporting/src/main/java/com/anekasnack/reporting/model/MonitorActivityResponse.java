package com.anekasnack.reporting.model;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * Satu kunjungan pada lini masa monitor trip (UC-O-18b §14.7) — apa yang BENAR-BENAR
 * terjadi, berbeda dari {@link MonitorOutletResponse} yang menggambar rencananya.
 *
 * <p>Terurut {@code checkInAt} MENAIK, urutan perjalanan sebagaimana ia terjadi — ditetapkan
 * server (lihat {@code SalesTripClient.activitiesByTrip}), bukan diurutkan ulang di browser:
 * peta dan lini masa di layar yang sama harus mustahil berselisih tentang mana yang terakhir.</p>
 *
 * <p><b>Kunjungan luar-rute dan walk-in IKUT di sini</b> — keduanya tak punya baris di daftar
 * rute, dan membuangnya membuat sales yang membuka outlet baru sepanjang hari terlihat
 * berhenti bergerak. Layar membedakannya lewat {@code kind} dan lewat ada-tidaknya
 * {@code outletId} di daftar rute, bukan lewat tebakan.</p>
 *
 * @param outletName  {@code null} pada walk-in ({@code outletId} juga null). Bukan data
 *                    rusak: penjualan pinggir jalan memang tidak menunjuk outlet mana pun.
 * @param status      {@code STARTED} berarti sales masih DI DALAM kunjungan itu — keadaan
 *                    yang paling dicari monitor, dan justru yang tersaring habis oleh
 *                    definisi "kunjungan selesai" milik layar penilaian.
 * @param completedAt {@code null} selama kunjungannya masih berjalan.
 * @param latitude    titik check-in yang terekam PERANGKAT; {@code null} bila izin lokasi
 *                    ditolak (§7.1). Tidak pernah diganti koordinat outlet — titik yang
 *                    dikarang di peta tak bisa dibedakan dari titik yang benar-benar ada.
 * @param createdTz   zona (id IANA) tempat kunjungan dicatat; jam yang dipajang memakai zona
 *                    ini, bukan zona browser owner.
 * @param photoCount  cacah foto bukti kunjungan — <b>DICACAH, tidak dirender</b> (UC-O-18 E2).
 *                    Yang dijawab layar monitor adalah "kunjungan mana yang membawa bukti";
 *                    fotonya sendiri dibuka di halaman detail kunjungan, tempat ia memang
 *                    dicari saat ada sanggahan. Mengirim URL-nya berarti setiap penyegaran
 *                    mengangkut alamat berkas yang tak satu pun dilihat. {@code 0} berarti
 *                    tidak ada foto — bukan "belum diketahui".
 */
public record MonitorActivityResponse(
        UUID id,
        UUID outletId,
        String outletName,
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
