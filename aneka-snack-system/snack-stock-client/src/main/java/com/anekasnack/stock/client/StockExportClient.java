package com.anekasnack.stock.client;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Kontrak baca BARIS-PER-BARIS stok untuk ekspor laporan (UC-O-26, API_CONTRACT §19).
 *
 * <p><b>Seluruh method di sini berlingkup BATCH / RENTANG-PERIODE dan memang dimaksudkan
 * mengembalikan ribuan baris sekaligus</b> — kebalikan dari {@link StockDashboardClient},
 * yang {@code recentMovements(int limit)}-nya sengaja top-N tanpa periode. Interface
 * TERSENDIRI, sebab menumpangkan method berlingkup-baris ke kontrak dashboard membuat
 * pembaca berikutnya menyimpulkan larangan N+1 di sana sudah dicabut.</p>
 *
 * <p><b>{@code maxRows} WAJIB menjadi batas QUERY, bukan pemotongan di memori.</b>
 * {@code stock_movements} adalah tabel paling cepat tumbuh di sistem ini — satu muat van saja
 * menerbitkan puluhan baris — jadi periode lima tahun tanpa pagar akan menariknya seluruhnya
 * ke heap, dan yang mati bukan job ekspornya melainkan seluruh backend.</p>
 *
 * <p><b>Nama produk & lokasi TIDAK ikut</b> di record mana pun; keduanya milik modul master
 * dan modul stok. Pemanggil melabelinya secara BATCH untuk seluruh daftar — pada ekspor,
 * pelabelan per baris terjadi 50.000 kali.</p>
 *
 * <p>Rentang berbentuk {@code [from, to)}, batas atas eksklusif, supaya dua periode berurutan
 * tidak menghitung ganda mutasi yang jatuh persis di perbatasan.</p>
 */
public interface StockExportClient {

    /**
     * Mutasi stok pada {@code [from, to)}, terlama dulu.
     *
     * <p>Urutannya MENAIK, kebalikan dari layar Mutasi yang menaruh terbaru di atas: berkas
     * ledger dibaca dari awal periode, dan saldo berjalan hanya masuk akal bila barisnya
     * menyusul urutan kejadian.</p>
     *
     * <p><b>{@code TRANSFER} IKUT</b>, berbeda dari kartu "Mutasi Hari Ini" di dashboard
     * gudang yang sengaja membuangnya. Di sana yang dihitung adalah barang MASUK dan KELUAR
     * perusahaan; di sini yang diminta adalah ledger utuh, dan ledger yang kehilangan
     * perpindahan antar lokasi tidak bisa menjelaskan saldo lokasi mana pun.</p>
     *
     * @param type {@code null} berarti seluruh jenis.
     */
    List<MovementExportRow> movements(Instant from, Instant to, UUID productId,
                                      UUID locationId, StockMovementType type, int maxRows);

    /**
     * Saldo stok per (lokasi, produk, kondisi).
     *
     * <p><b>Ini POTRET SAAT INI, bukan angka periode</b> — tidak menerima rentang tanggal, dan
     * itu bukan kelalaian: {@code stock_balances} adalah tabel yang ditimpa setiap mutasi,
     * sehingga saldo pada tanggal lampau tak punya sumber. Sheet yang memuatnya WAJIB
     * mengatakan itu; kolom saldo yang berdiri di bawah judul periode akan dibaca sebagai
     * saldo akhir periode, dan itu keliru untuk setiap periode selain yang berakhir hari ini.</p>
     */
    List<BalanceExportRow> balances(UUID locationId, UUID productId, int maxRows);

    /** Rekap mutasi atas SELURUH hasil saringan — bukan atas baris yang terambil. */
    StockExportTotals stockTotals(Instant from, Instant to, UUID productId, UUID locationId);

    /**
     * Mutasi yang DICATAT seorang pengguna pada {@code [from, to)} — sisi pergerakan stok
     * Laporan Aktivitas Operasional (FR-EXPORT-01c).
     *
     * @param userId wajib. {@code null} mengembalikan daftar kosong, bukan seluruh pengguna:
     *               laporan ini selalu tentang seseorang, dan parameter yang tertinggal
     *               kosong akan menerbitkan berkas 50.000 baris atas nama orang yang salah.
     */
    List<MovementExportRow> movementsByUser(Instant from, Instant to, UUID userId, int maxRows);

    /**
     * Nama lokasi untuk sekumpulan id, dalam SATU permintaan.
     *
     * <p>Ada di sini dan bukan memakai {@link StockClient#getLocation} berulang kali, dan itu
     * bukan kerapian: baris ledger memajang asal DAN tujuan, sehingga satu berkas 50.000 baris
     * akan memanggil {@code getLocation} sampai 100.000 kali. Lokasi yang tak ditemukan cukup
     * ABSEN dari peta — pemanggil yang memutuskan cara menampilkannya, dan lokasi yang sudah
     * dinonaktifkan tetap ikut sebab baris ledger lama menunjuknya.</p>
     */
    Map<UUID, String> locationNames(Collection<UUID> locationIds);
}
