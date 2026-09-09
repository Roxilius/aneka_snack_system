package com.anekasnack.reporting.model;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Potret satu trip untuk layar monitor owner ({@code GET /api/monitoring/trips/{id}},
 * UC-O-18b §14.7) — rencana rutenya, jejak yang benar-benar terjadi, dokumennya, dan
 * rekapnya, dalam SATU permintaan.
 *
 * <p><b>Satu amplop, bukan enam permintaan.</b> Layar ini disegarkan berulang kali selama
 * sales di jalan; enam permintaan yang tiba pada saat berbeda membuat peta, lini masa, dan
 * kartu rekap menggambarkan tiga momen yang berlainan — dan selisihnya persis terbaca sebagai
 * data yang salah. Semuanya karena itu dirakit dari satu {@code serverTime}.</p>
 *
 * <p><b>KETIGA status trip dilayani</b> — {@code PLANNED}, {@code IN_PROGRESS}, dan
 * {@code CLOSED} — dan tak satu pun ditolak. Trip yang belum berangkat menjawab 200 dengan
 * larik kosong dan {@code lastCheckIn} null: owner memang perlu melihat rute yang akan
 * ditempuh, dan 422 pada halaman yang tautannya ada di daftar trip terbaca sebagai layar
 * rusak. Trip yang sudah ditutup pun tetap dibuka — pertanyaannya sekadar berubah dari "di
 * mana sales sekarang" menjadi "apa yang terjadi kemarin", dan itu dijawab data yang sama.</p>
 *
 * @param serverTime  jam SERVER saat potret ini dirakit. Umur data ("posisi berumur 12
 *                    menit") diturunkan terhadapnya, BUKAN terhadap jam browser owner: jam
 *                    perangkat pembaca bisa meleset berjam-jam, dan yang salah kemudian
 *                    adalah kesimpulan bahwa seorang sales berhenti bergerak. Ia juga yang
 *                    membuat seluruh angka di amplop ini mengaku berasal dari satu momen.
 * @param lastCheckIn posisi terakhir yang BERKOORDINAT; {@code null} bila belum ada. Bandingkan
 *                    dengan {@code summary.lastActivityAt} — alasannya di
 *                    {@link LastCheckInResponse}.
 * @param outlets     RENCANA: seluruh perhentian rute, urut {@code sequenceOrder} menaik,
 *                    termasuk yang belum didatangi.
 * @param activities  KEJADIAN: kunjungan yang benar-benar terjadi, urut {@code checkInAt}
 *                    menaik, termasuk yang di luar rute dan walk-in. Yang dibatalkan tidak
 *                    ikut (§7.4).
 * @param documents   lini masa dokumen yang DIRATAKAN jadi satu larik ber-{@code type}, urut
 *                    {@code issuedAt} MENURUN. {@code amount}-nya berbeda arti per tipe dan
 *                    TIDAK boleh dijumlahkan — lihat {@link MonitorDocumentResponse}.
 * @param salesName   {@code null} bila akun salesnya sudah tak terbaca; nomor dan jejak
 *                    tripnya tetap sah, dan layar menyebutnya apa adanya alih-alih gagal muat.
 * @param routeName   {@code null} bila rutenya sudah dihapus setelah trip berjalan.
 */
public record TripMonitorResponse(
        UUID tripId,
        String status,
        UUID salesUserId,
        String salesName,
        UUID routeId,
        String routeName,
        Instant actualStartAt,
        Instant actualEndAt,
        Instant serverTime,
        LastCheckInResponse lastCheckIn,
        List<MonitorOutletResponse> outlets,
        List<MonitorActivityResponse> activities,
        List<MonitorDocumentResponse> documents,
        TripMonitorSummaryResponse summary
) {
}
