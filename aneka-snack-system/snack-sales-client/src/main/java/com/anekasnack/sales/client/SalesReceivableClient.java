package com.anekasnack.sales.client;

import java.util.Collection;
import java.util.Map;
import java.util.UUID;

/**
 * Kontrak baca PIUTANG untuk modul lain (master).
 *
 * <p>Ada karena {@code sales.invoices.outlet_id} menunjuk {@code master.outlets} sebagai
 * UUID polos — FK lintas modul sengaja dilepas (PDD §2.4.2). Tanpa kontrak ini modul
 * master tidak punya satu pun jalur sah untuk mengetahui apakah sebuah outlet masih
 * berutang, sehingga {@code OutletServiceImpl.delete} menghapus outlet yang tagihannya
 * belum lunas. Outlet di-SOFT delete, jadi yang terjadi bukan baris yatim melainkan
 * sesuatu yang lebih sunyi: piutangnya tetap hidup di {@code sales.invoices} dan tetap
 * muncul di {@code GET /receivables/aging}, tetapi sebagai baris TANPA NAMA — pelabelan
 * lintas modul memakai {@code OutletClient} yang menyaring {@code deleted_at IS NULL}.
 * Pekerjaan penagihan yang tak bisa lagi dikenali dari layar mana pun.</p>
 *
 * <p>Bentuknya menirukan {@code TripClient.existsActiveByRouteId} — pola guard hapus yang
 * sama persis, hanya berganti modul tujuan.</p>
 *
 * <p><b>Yang menahan hanya invoice BEREDAR</b> ({@code UNPAID} + {@code PARTIAL}).
 * {@code PAID} dan {@code VOID} adalah riwayat: menahan penghapusan selamanya hanya
 * karena outlet itu pernah bertransaksi membuat outlet lama menumpuk tanpa cara
 * membersihkannya — argumen yang sama persis dipakai {@code TripClient} untuk
 * mengecualikan trip {@code CLOSED}. Barisnya pun tetap ada di DB setelah soft delete,
 * jadi riwayatnya tidak benar-benar kehilangan rujukan.</p>
 *
 * <p>Terpisah dari {@link SalesDashboardClient} yang seluruh method-nya menjawab
 * pertanyaan se-PERUSAHAAN, dan dari {@link SalesTripClient} yang bertanya per-trip:
 * ini pertanyaan per-OUTLET. Alasan pemisahannya sama seperti yang dicatat di
 * {@code SalesTripClient} — satu argumen yang salah ketik tidak boleh diam-diam
 * mengubah cakupan jawabannya.</p>
 */
public interface SalesReceivableClient {

    /**
     * Guard hapus outlet: masih ada invoice beredar atas nama outlet ini?
     *
     * <p>Sengaja mengembalikan {@code boolean}, bukan sisa tagihannya — pemanggil hanya
     * perlu memutuskan boleh atau tidak, dan mengembalikan angka uang berarti modul
     * master ikut memegang nilai yang bukan urusannya (alasan yang sama dengan
     * {@code TripClient.isInProgress} yang tidak mengembalikan {@code TripStatus}).</p>
     *
     * <p>Dipakai HANYA di jalur hapus — satu outlet, satu permintaan. Jangan memanggilnya
     * dari dalam perulangan baris: itu N+1 lintas modul, dan untuk melabeli daftar sudah
     * ada {@code GET /receivables/aging} yang menghitung seluruh halaman sekaligus.</p>
     *
     * <p>Outlet yang tidak pernah bertransaksi juga {@code false} — "tidak punya invoice"
     * dan "seluruh invoicenya lunas" sama-sama berarti tak ada yang menahan.</p>
     */
    boolean hasOutstandingReceivable(UUID outletId);

    /**
     * Rekap piutang untuk SEKUMPULAN outlet sekaligus — bahan {@code GET /sync/pull}
     * (§15.1), ditambahkan 15 Agu 2026.
     *
     * <p><b>Ada justru supaya {@link #hasOutstandingReceivable} tidak dipanggil di dalam
     * perulangan.</b> Yang di atas dirancang untuk satu jalur hapus, satu outlet, satu
     * permintaan; memakainya untuk membekali cache offline berarti satu query lintas modul
     * per outlet dalam rute — N+1 yang justru paling terasa di jalur yang dipanggil setiap
     * kali sales membuka aplikasi. Ia juga hanya menjawab ada/tidak, sedangkan yang
     * dibutuhkan lapangan adalah angkanya.</p>
     *
     * <p><b>Outlet yang LUNAS cukup ABSEN dari hasil</b> (pola
     * {@code TripClient.countActiveByRouteIds}). Rekap ini lahir dari {@code GROUP BY}
     * atas invoice beredar, jadi outlet tanpa tagihan tidak melahirkan grup sama sekali —
     * dan memaksanya menjadi baris nol berarti modul ini ikut memegang daftar outlet, yang
     * bukan miliknya. Pemanggil yang menerjemahkan absen menjadi "tidak ada piutang".</p>
     *
     * <p>Definisi "beredar" SAMA dengan seluruh jalur piutang lain ({@code UNPAID} +
     * {@code PARTIAL}). Koleksi kosong dijawab peta kosong, bukan galat.</p>
     */
    Map<UUID, OutletReceivableSlice> summarizeByOutlets(Collection<UUID> outletIds);
}
