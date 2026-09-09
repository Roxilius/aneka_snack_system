package com.anekasnack.reporting.model;

import java.time.Instant;

/**
 * Rekap satu trip untuk monitor (UC-O-18b §14.7) — dihitung SERVER, tak satu pun diturunkan
 * dengan menjumlahkan larik di respons yang sama.
 *
 * <p>Alasannya sama dengan {@code owner/receivables} (§12.2): larik yang dijumlahkan di layar
 * melaporkan apa yang KEBETULAN terkirim sebagai total, dan tak ada yang terlihat salah sebab
 * angkanya memang cocok dengan yang terlihat. Di sini bahayanya lebih tajam lagi —
 * {@code documents} memuat beberapa jenis {@code amount} yang artinya berbeda-beda, sehingga
 * menjumlahkannya menghasilkan uang yang tak pernah ada (lihat
 * {@link MonitorDocumentResponse}).</p>
 *
 * @param routeOutletCount jumlah perhentian RUTE — penyebut satu-satunya pecahan di layar ini.
 * @param outletsVisited   IRISAN outlet-yang-dikunjungi dengan outlet-RUTE, bukan cacah
 *                         seluruh outlet yang dikunjungi. Sales boleh membuka outlet baru di
 *                         luar rute (UC-S-05), dan mencacahnya di sini membuat pecahan
 *                         {@code outletsVisited/routeOutletCount} melebihi 1 — "9 dari 8" —
 *                         pada sales yang justru bekerja paling banyak. Peringatan yang sama
 *                         sudah tertulis di javadoc
 *                         {@code SalesPerformanceClient.visitedOutletIds}.
 * @param offRouteVisits   kunjungan yang outletnya TIDAK ada di rute, dicacah TERPISAH dan
 *                         TANPA penyebut: tak ada rencana yang bisa menjadi pembanding, dan
 *                         pecahan yang dua sisinya berbeda lingkup tidak bisa diselamatkan
 *                         oleh label apa pun. Walk-in tidak ikut di sini — ia tak menunjuk
 *                         outlet mana pun, jadi "di luar rute" tidak berlaku baginya; ia
 *                         tetap terlihat di {@code activities} lewat {@code kind}.
 * @param activityCount    seluruh kunjungan trip ini yang tidak dibatalkan, walk-in termasuk.
 *                         Sengaja BUKAN cacah "kunjungan selesai": yang sedang berlangsung
 *                         adalah keadaan yang justru dipantau.
 * @param quotationValue   Σ nilai slip yang lahir dari trip ini — "barang yang sudah keluar",
 *                         bukan "uang yang ditagihkan". Titipan yang belum laku ikut
 *                         terhitung; alasannya di
 *                         {@code SalesPerformanceClient.quotationValueByTrips}.
 * @param invoicedAmount   Σ tagihan yang TERBIT di trip ini ({@code VOID} tidak ikut). Ia
 *                         BAGIAN yang sudah menjadi tagihan dari {@code quotationValue} di
 *                         atas, bukan angka lepas — dua angka bersebelahan yang saling memuat
 *                         pasti dijumlahkan pembacanya bila layar diam.
 * @param collectedAmount  uang yang benar-benar diterima trip ini (tunai + transfer).
 * @param outstandingAmount sisa tagihan yang lahir di trip ini — bagian
 *                          {@code invoicedAmount} yang belum dibayar. Sengaja BUKAN piutang
 *                          seluruh outlet: yang dipantau adalah perjalanan ini.
 * @param expenseTotal     Σ biaya perjalanan yang dicatat pada trip ini.
 * @param vanRemainingQty  sisa pcs di van, MENJUMLAHKAN semua kondisi (GOOD+OBBF+SPOILED) —
 *                         definisi yang sama dengan guard "van harus nol" saat penutupan
 *                         trip, supaya angka yang dilihat owner adalah angka yang kelak
 *                         menahan trip ini ditutup. {@code 0} pada trip yang belum punya van
 *                         ({@code PLANNED}), dan di situ nol berarti "belum ada van", bukan
 *                         "van sudah kosong" — status trip di respons yang sama
 *                         membedakannya.
 * @param lastActivityAt   check-in kunjungan terakhir APA PUN, berkoordinat atau tidak.
 *                         Sengaja tidak sama dengan {@code lastCheckIn.checkInAt}, yang hanya
 *                         menghitung kunjungan BERKOORDINAT: selisih keduanya adalah satu-
 *                         satunya cara layar bisa mengatakan "titik yang dipajang bukan posisi
 *                         terakhir". {@code null} bila belum ada kunjungan sama sekali.
 * @param lastActivityTz   zona (id IANA) milik kunjungan yang menjadi {@code lastActivityAt} —
 *                         pasangannya, sebagaimana {@code createdTz} menyertai setiap stempel
 *                         waktu lain di bundel ini. Tanpanya layar hanya bisa menyatakan BAHWA
 *                         ada kunjungan lebih baru tanpa menyebut jamnya, dan mencetak jamnya
 *                         akan berarti memilih antara WIB tak berlabel di sebelah waktu WITA,
 *                         atau meminjam zona {@code lastCheckIn} yang bukan miliknya — dua
 *                         kunjungan berbeda memang bisa dicatat di dua zona berbeda dalam satu
 *                         trip lintas pulau.
 *                         <p><b>Ia hidup dan mati bersama {@code lastActivityAt}</b>: {@code null}
 *                         persis ketika waktunya {@code null}, dan tidak pernah terisi
 *                         sendirian. Ditulis di sini supaya pembaca berikutnya tidak
 *                         memperlakukan nol-nya sebagai bug — zona tanpa waktu tidak punya
 *                         arti apa pun.</p>
 */
public record TripMonitorSummaryResponse(
        int routeOutletCount,
        int outletsVisited,
        int offRouteVisits,
        int activityCount,
        long quotationValue,
        long invoicedAmount,
        long collectedAmount,
        long outstandingAmount,
        long expenseTotal,
        long vanRemainingQty,
        Instant lastActivityAt,
        String lastActivityTz
) {
}
