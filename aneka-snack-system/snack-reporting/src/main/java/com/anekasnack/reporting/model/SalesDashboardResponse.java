package com.anekasnack.reporting.model;

import java.util.UUID;

/**
 * Response {@code GET /dashboard/sales} — untuk sales yang login (API_CONTRACT §14.3,
 * UC-S-04).
 *
 * <p><b>Ini POTRET TRIP YANG SEDANG DIJALANI, bukan laporan periode</b> (keputusan owner
 * proyek, 19 Agu 2026). {@code ?period=} DIHAPUS seluruhnya beserta kelas rentangnya. Dua
 * hal yang membuatnya keliru sejak awal: pecahan dan angka di layar ini berlingkup TRIP,
 * sementara pemilih periode di atasnya membuat seluruh layar terbaca sebagai laporan; dan
 * "sudah 4 dari 30 outlet rute" adalah pecahan yang kedua sisinya berlingkup berbeda —
 * pembilangnya sehari, penyebutnya seumur trip — sehingga selalu salah dibaca. Yang tidak
 * bisa dibaca benar lebih baik tidak dipajang sebagai pecahan sama sekali.</p>
 *
 * <p><b>TIDAK BOLEH diberi {@code @JsonInclude(NON_NULL)}.</b> Dua nilai di sini memang
 * bisa null — {@link #activeTrip} dan {@link ActiveTrip#totalDays} — dan skema boundary di
 * {@code packages/contracts} memakai {@code .nullable()}, bukan {@code .nullish()}: kunci
 * yang HILANG dianggap bentuk DTO yang salah dan menggagalkan SELURUH dashboard di aplikasi
 * mobile. Perbedaannya disengaja: "kuncinya tidak ada" berarti backend lupa memasangnya,
 * sedangkan {@code null} berarti sales memang sedang tidak bertrip — keadaan yang sangat
 * lazim setiap pergantian trip, dan layarnya menjelaskan sendiri.</p>
 *
 * <p><b>Satu-satunya angka yang lingkupnya BUKAN trip berjalan adalah
 * {@link #outstandingReceivablesOutlets}</b> — ia SALDO seluruh tagihan belum lunas milik
 * sales itu, LINTAS TRIP. Membatasinya pada trip berjalan membuat piutang seseorang menjadi
 * nol setiap kali ia berangkat lagi, padahal tagihan yang terbit tiga trip lalu tetap
 * tanggung jawabnya. Karena itu ia TETAP terisi meski {@link #activeTrip} null.</p>
 *
 * <p><b>Muatan van sengaja TIDAK ada di sini.</b> Aplikasi membacanya langsung dari modul
 * stok ({@code GET /stock/balances?locationId=}, izin {@code stock:view} yang memang sudah
 * dipegang sales). Menariknya ke sini berarti reporting memikul dependensi baru ke stok
 * demi satu kartu, dan modul ini harus tetap bisa dipisah menjadi runtime tersendiri
 * (TECH_DEBT T-16).</p>
 *
 * @param totalSales    Σ nilai QUOTATION yang lahir dari trip ini — bukan invoice, dan itu
 *                      keputusan owner proyek. Pada model konsinyasi barang keluar SEBELUM
 *                      invoice terbit, sehingga angka berbasis invoice akan berbunyi Rp 0
 *                      sepanjang hari sales paling banyak menitipkan barang.
 *                      <b>Konsekuensinya: titipan yang belum laku IKUT terhitung</b> —
 *                      angka ini "barang yang keluar ke outlet", bukan "uang yang
 *                      ditagihkan", dan layar wajib mengatakannya.
 * @param totalCollected Σ kuitansi trip ini, tunai + transfer. Transfer ikut karena yang
 *                      ditanyakan "berapa yang sudah tertagih dari pelanggan"; sales yang
 *                      seluruh tagihannya ditransfer tidak boleh membaca capaiannya nol.
 * @param cashOnHand    Σ kuitansi TUNAI trip ini — uang FISIK yang harus disetor saat trip
 *                      ditutup. Sengaja terpisah dari {@link #totalCollected} dan lahir
 *                      dari perhitungan yang SAMA dengan rekonsiliasi setoran (§6.1): dua
 *                      angka kas yang berselisih akan dipertengkarkan di meja setoran, dan
 *                      tak satu pun bisa dibuktikan benar.
 * @param totalExpense  Σ biaya trip ini, seumur trip — bukan biaya hari ini.
 * @param outstandingReceivablesOutlets SALDO seluruh tagihan belum lunas milik sales ini,
 *                      LINTAS TRIP dan sepanjang waktu.
 * @param newDebt       tagihan yang TERBIT di trip ini dan belum lunas.
 *                      <b>Ia BAGIAN DARI {@link #outstandingReceivablesOutlets}, bukan
 *                      angka lepas</b> — dan itu wajib tertulis di layar: dua angka rupiah
 *                      bersebelahan yang salah satunya memuat yang lain akan DIJUMLAHKAN
 *                      pembacanya, dan hasilnya menghitung utang yang sama dua kali.
 * @param outletsVisited IRISAN himpunan outlet rute ∩ outlet yang sudah dikunjungi sepanjang
 *                      trip ini. <b>Wajib irisan dengan rute</b>: memakai semua outlet yang
 *                      dikunjungi membuat kunjungan ke outlet di LUAR rute (outlet baru
 *                      UC-S-05) menambah pembilang, dan invarian
 *                      {@code outletsVisited + outletsToVisit == routeOutletCount} pecah —
 *                      "sudah 5, tersisa 8, dari 12" adalah tiga angka yang masing-masing
 *                      terlihat wajar.
 * @param outletsVisitedToday outlet DISTINCT yang dikunjungi HARI INI (batas hari WIB),
 *                      <b>sengaja TIDAK dibatasi rute</b>. Ia dipajang layar sebagai angka
 *                      POLOS tanpa penyebut, jadi mustahil disalahbaca sebagai bagian dari
 *                      rute — sementara kunjungan di luar rute tetap pekerjaan hari itu dan
 *                      membuangnya berarti melaporkan sales yang sibuk sebagai sales yang
 *                      diam.
 * @param routeOutletCount jumlah perhentian rute trip berjalan — penyebut dari dua angka di
 *                      atas, dan diturunkan dari HIMPUNAN yang sama dengan keduanya.
 * @param outletsToVisit outlet rute yang BELUM disinggahi sepanjang trip ini. Ia SELISIH
 *                      HIMPUNAN, dan bersama {@link #outletsVisited} berasal dari satu
 *                      himpunan yang sama: dua jalur hitung untuk dua sisi pecahan yang
 *                      sama pasti berselisih suatu saat, dan yang terlihat di layar bukan
 *                      galat melainkan aritmetika yang tidak menutup.
 */
public record SalesDashboardResponse(
        ActiveTrip activeTrip,
        long totalSales,
        long totalCollected,
        long cashOnHand,
        long totalExpense,
        long outstandingReceivablesOutlets,
        long newDebt,
        int outletsVisited,
        int outletsVisitedToday,
        int routeOutletCount,
        int outletsToVisit
) {

    /**
     * Trip yang sedang dijalani — {@code null} pada respons berarti sales tidak sedang
     * bertrip, bukan gagal muat.
     *
     * @param status    nama enum {@code PLANNED}/{@code IN_PROGRESS} sebagai String —
     *                  {@code TripStatus} milik modul impl {@code snack-trip}, dan
     *                  membocorkannya berarti reporting ikut memikul enum yang bukan
     *                  miliknya (pola {@code TripClientResponse.status}).
     * @param currentDay hari ke berapa perjalanan ini berjalan, dihitung terhadap hari ini
     *                  di WIB. <b>0 berarti trip BELUM berangkat</b> (hari ini masih
     *                  sebelum {@code plannedStartDate}) — bukan galat, dan skema boundary
     *                  sengaja menerimanya, sebab pagi hari keberangkatan justru saat
     *                  layar ini paling sering dibuka.
     * @param totalDays lama rencana perjalanan, <b>{@code Integer} karena BOLEH null</b>:
     *                  trip tanpa {@code plannedEndDate} memang tak punya lama rencana, dan
     *                  {@code null} di sini BUKAN 0 — 0 hari berarti trip yang tak pernah
     *                  berjalan. Tipe primitif akan memaksa keduanya jatuh ke angka yang
     *                  sama dan menghapus perbedaan itu tanpa jejak.
     */
    public record ActiveTrip(
            UUID id, String routeName, String status, int currentDay, Integer totalDays) {
    }
}
