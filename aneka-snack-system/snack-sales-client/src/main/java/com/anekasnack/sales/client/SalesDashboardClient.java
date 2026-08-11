package com.anekasnack.sales.client;

import java.time.Instant;
import java.util.List;

/**
 * Kontrak baca agregat penjualan untuk dashboard (API_CONTRACT §14.1).
 *
 * <p><b>Kenapa client, bukan view database.</b> Sejak 9 Agu 2026 tidak ada lagi view
 * agregat di sistem ini — {@code sales.receivables} (V004), yang terakhir, dibongkar
 * menjadi query di {@code ReceivableRepository}. Lewat interface ini, dashboard tetap
 * benar bila {@code snack-sales} kelak pindah ke schema, database, atau service
 * tersendiri: yang berubah hanya implementasinya, bukan pemanggilnya.</p>
 *
 * <p><b>Semua method di sini AGREGAT atau BATCH.</b> Tidak ada satu pun yang dimaksudkan
 * dipanggil di dalam perulangan — versi per-baris akan menjadi N+1 lintas modul, hal
 * termahal di arsitektur ini (conventions.md §3.5).</p>
 *
 * <p><b>Batas ketelitian yang perlu diketahui pembaca angkanya:</b> sisi TULIS modul
 * penjualan belum ada (TECH_DEBT T-2). Tabel {@code sales.invoices} baru terisi lewat
 * seed, dan {@code sales.receipts} belum terisi sama sekali — sehingga
 * {@link #totalCashReceived()} mengembalikan 0 selama itu. Angka nol di sini berarti
 * "belum ada uang yang tercatat", bukan "gagal dibaca".</p>
 *
 * <p>Invoice ber-status {@code VOID} TIDAK PERNAH ikut di method mana pun: invoice yang
 * dibatalkan bukan penjualan, dan memasukkannya membuat dashboard melaporkan uang yang
 * tidak pernah ada. Aturan yang sama sudah dipakai {@code InvoiceRepository.sumSince}.</p>
 */
public interface SalesDashboardClient {

    /**
     * Total penjualan pada rentang {@code [from, to)} — batas bawah inklusif, batas atas
     * eksklusif, supaya dua periode berurutan tidak menghitung ganda transaksi yang
     * jatuh persis di perbatasan.
     *
     * <p>Rentang diterima sebagai {@link Instant} (bukan tanggal): zona waktu adalah
     * keputusan PEMANGGIL — dashboard menghitung batas harinya di WIB — dan modul sales
     * tidak boleh ikut menebaknya.</p>
     */
    SalesPeriodTotal totalSalesBetween(Instant from, Instant to);

    /**
     * Penjualan per hari kalender pada rentang {@code [from, to)}, dikelompokkan di zona
     * {@code zoneId}.
     *
     * <p>Zona dikirim sebagai parameter, bukan dibaca dari konstanta modul ini: penentu
     * "hari" adalah pemanggil yang tahu untuk siapa angkanya ditampilkan. Nilainya id
     * zona IANA (mis. {@code "Asia/Jakarta"}) — String, bukan {@code ZoneId}, agar
     * kontrak tetap bisa diteruskan lewat batas proses bila modul ini dipecah.</p>
     *
     * <p>Hasil terurut menaik menurut tanggal; hari tanpa transaksi absen (lihat
     * {@link SalesDaySlice}).</p>
     */
    List<SalesDaySlice> salesTrendByDay(Instant from, Instant to, String zoneId);

    /**
     * Sisa piutang SELURUH perusahaan: total tagihan belum lunas dikurangi saldo kredit
     * pelanggan, tidak pernah negatif.
     *
     * <p>Tanpa rentang waktu — piutang adalah SALDO, bukan angka periode. Piutang bulan
     * lalu yang belum dibayar tetap piutang hari ini.</p>
     *
     * <p>Aturannya diturunkan dari SQL yang sama dengan {@code GET /receivables}
     * (API_CONTRACT §13.1) supaya angka di dashboard dan di layar piutang tidak pernah
     * berbeda.</p>
     */
    long totalOutstandingReceivables();

    /**
     * Total uang TUNAI yang pernah diterima sales dari pelanggan, sepanjang waktu.
     *
     * <p>Setengah dari KPI "kas belum disetor": sisanya — berapa yang sudah disetor ke
     * owner — ada di modul trip ({@code trip_closures}), dan pemanggil yang
     * mengurangkannya. Sengaja TIDAK dihitung di sini: menjumlahkan dua modul di dalam
     * salah satunya memaksa sales tahu soal penutupan trip.</p>
     *
     * <p>Transfer tidak ikut — uang yang masuk rekening tidak pernah perlu disetor.</p>
     */
    long totalCashReceived();

    /**
     * Produk terlaris pada rentang {@code [from, to)}, terurut menurun berdasarkan
     * pendapatan, paling banyak {@code limit} baris.
     *
     * <p>Diurutkan dan dipotong DI DATABASE, bukan dengan menarik seluruh baris item
     * lalu mengurutkannya di service (conventions.md §1).</p>
     */
    List<TopProductSlice> topProductsBetween(Instant from, Instant to, int limit);

    /**
     * Invoice terbaru se-perusahaan, terbaru dulu, paling banyak {@code limit} baris.
     *
     * <p>Urutan ditetapkan di dalam kontrak, bukan diserahkan ke pemanggil: "terakhir"
     * harus berarti hal yang sama di setiap layar yang menampilkannya — alasan yang sama
     * dengan {@code InvoiceRepository.findByOutletId}.</p>
     */
    List<RecentInvoiceSlice> recentInvoices(int limit);
}
