package com.anekasnack.stock.client;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Kontrak MENGUBAH dan MEMBACA stok untuk modul trip &amp; sales.
 *
 * <p>Ada karena muat van, cargo, titip, dan penjualan semuanya memindahkan stok, sementara
 * modul-modul itu DILARANG mengimpor {@code snack-stock} langsung (ArchUnit,
 * PDD §2.4.2). Sebelum interface ini, satu-satunya cara memindahkan stok dari modul lain
 * adalah menulis ke {@code stock_balances} sendiri — persis yang dilarang DB_SCHEMA §11.2,
 * karena saldo yang diubah di dua tempat berhenti cocok dengan ledger-nya dan tidak ada
 * satu pun query yang bisa menunjukkan kapan mulai menyimpang.</p>
 *
 * <p><b>Semua mutasi di sini tetap lewat pintu tunggal</b> {@code StockMovementService.move}
 * di modul stok — interface ini membungkusnya, bukan menyediakan jalur kedua. Yang berbeda
 * hanya bentuknya: {@link MoveCommand} memakai {@code UUID locationId}, bukan entity
 * {@code StockLocation}, sebab modul pemanggil tidak boleh melihat entity milik stok.</p>
 *
 * <p><b>WAJIB dipanggil di dalam transaksi pemanggil.</b> "Buat cargo lalu kurangi stok"
 * harus bisa dibatalkan bersama; bila mutasinya bertransaksi sendiri, dokumen yang gagal
 * disimpan akan meninggalkan stok yang sudah terlanjur berpindah.</p>
 */
public interface StockClient {

    /**
     * Terapkan satu pergerakan. {@code fromLocationId}/{@code toLocationId} null berarti
     * sisi itu tidak disentuh (IN dari produksi: from null; OUT final: to null).
     *
     * @param docNo     nomor dokumen sumber; null untuk mutasi tanpa dokumen.
     * @param createdTz zona (id IANA) yang DIWARISI dari dokumen sumber — mis. zona van
     *                  loading atau cargo shipment yang memicunya. Sengaja ikut di
     *                  perintah, bukan dibaca dari server: server berjalan di UTC
     *                  ({@code UtcTimeZoneVerifier} menolak boot bila bukan), sehingga
     *                  membacanya di sana membuat setiap mutasi tampil meleset dari
     *                  dokumen yang melahirkannya.
     *                  <p>Saldo asal kurang → 422 {@code STOCK_INSUFFICIENT} (dilempar
     *                  implementasinya sebagai {@code BusinessException}; tipenya tidak
     *                  disebut di tanda tangan agar kontrak ini tetap pure Java).</p>
     */
    void move(MoveCommand command);

    /**
     * Terapkan SEKELOMPOK pergerakan dari satu dokumen — dipakai dokumen bulk (van loading,
     * cargo, titip) setelah packing list-nya diagregasi.
     *
     * <p>Bukan sekadar perulangan {@link #move}: dengan satu panggilan, kegagalan di baris
     * ke-7 menggagalkan keenam baris sebelumnya juga. Van yang separuh termuat lebih buruk
     * daripada van yang gagal dimuat, sebab tidak ada dokumen yang mencatat separuh itu.</p>
     */
    void moveAll(List<MoveCommand> commands);

    /**
     * Baca satu lokasi — untuk MEMERIKSA tipenya sebelum bertindak ({@code vanLocationId}
     * benar-benar VAN, lokasi asal muat van benar-benar WAREHOUSE).
     *
     * <p>{@link Optional#empty()} berarti lokasinya tidak ada; pemanggil yang memutuskan
     * apakah itu 404 atau 400 (pola {@code UserClient.getUser}).</p>
     */
    Optional<StockLocationClientResponse> getLocation(UUID locationId);

    /**
     * Temukan-atau-buat lokasi {@code CARGO_TITIP} ad-hoc bernama {@code name}
     * (API_CONTRACT §6.4).
     *
     * <p>Titip terjadi di tempat arbitrer yang tidak pernah didaftarkan lebih dulu, jadi
     * lokasinya lahir saat dokumennya dibuat. <b>Temukan dulu, baru buat</b>: sales yang
     * menitip dua kali di loket yang sama harus melihat SATU lokasi bersaldo dua dokumen,
     * bukan dua lokasi yang masing-masing tampak separuh.</p>
     *
     * @return id lokasi titip, siap dipakai sebagai {@code toLocationId}.
     */
    UUID findOrCreateTitipLocation(String name, TitipPlaceKind kind);

    /**
     * Temukan-atau-buat lokasi {@code OUTLET} milik sebuah toko (D2, 21 Agu 2026).
     *
     * <p><b>Kenapa barang di toko butuh tempat di ledger.</b> Konsinyasi keluar van
     * berhari-hari sebelum tertagih, dan direct sale pun baru tuntas saat di-balance. Tanpa
     * lokasi ini barang itu lenyap dari pembukuan lalu muncul kembali entah dari mana saat
     * diretur — dan pertanyaan "berapa barang kita yang sedang ada di toko orang" tak punya
     * satu pun jawaban.</p>
     *
     * <p>Lahir on-demand, bukan didaftarkan lebih dulu: outlet bertambah dari lapangan
     * (UC-S-05), dan lokasi yang harus dibuat manual lebih dulu berarti penjualan pertama di
     * outlet baru selalu gagal. Pola yang sama dengan {@link #findOrCreateTitipLocation}.</p>
     *
     * <p><b>Dicari lewat {@code outletId}, bukan nama.</b> Nama outlet boleh berubah kapan
     * saja, dan pencocokan lewat nama akan diam-diam membuat lokasi kedua untuk toko yang
     * sama — saldonya terbelah, dan separuhnya menghilang dari balance berikutnya.</p>
     *
     * <p>Saldonya HABIS setiap kali balance stock tuntas (J11). Lokasi outlet yang isinya
     * menumpuk lintas kunjungan adalah tanda balance-nya belum dikerjakan, bukan keadaan
     * normal.</p>
     *
     * @param outletName dipakai HANYA saat membuat baris baru, untuk menamainya
     */
    UUID findOrCreateOutletLocation(UUID outletId, String outletName);

    /**
     * Lokasi {@code CARGO_IN_TRANSIT} — tempat barang yang sudah keluar gudang tetapi
     * belum sampai ke van.
     *
     * <p>Ada TEPAT SATU di sistem ini: pembukuan tidak membedakan barang per ekspedisi,
     * yang perlu dijawab hanyalah "sudah keluar gudang, belum sampai van". Tanpa lokasi
     * ini, barang yang berhari-hari di perjalanan lenyap dari ledger.</p>
     *
     * <p>{@link Optional#empty()} bila belum ada — pemanggil yang memutuskan pesannya,
     * sebab modul stok tidak tahu untuk apa lokasi itu sedang dicari. Bila kelak ada
     * lebih dari satu, yang dikembalikan adalah yang paling dulu dibuat.</p>
     */
    Optional<UUID> findTransitLocation();

    /**
     * Total pcs di sebuah lokasi, <b>menjumlahkan SEMUA kondisi</b> (GOOD + OBBF + SPOILED).
     *
     * <p>Dipakai guard "van harus nol" sebelum {@code POST /trips/{id}/close}. Sengaja
     * bukan "yang layak jual": prasyarat §6.1 menuntut gudang mentransfer barang layak ke
     * gudang DAN me-write-off yang rusak hingga van benar-benar 0. Bila guard-nya hanya
     * menghitung GOOD+OBBF, van yang masih menyimpan barang rusak lolos ditutup dan
     * saldonya menggantung selamanya di lokasi milik trip yang sudah selesai.</p>
     */
    long totalQtyByLocation(UUID locationId);

    /**
     * Nonaktifkan lokasi TITIP yang isinya sudah habis diambil.
     *
     * <p>Tempat titip lahir on-demand ({@link #findOrCreateTitipLocation}) dan sebelum
     * 13 Agu 2026 tidak pernah pergi: setiap rumah, warung, dan loket yang pernah
     * dititipi menumpuk selamanya di {@code GET /stock/locations}, memenuhi setiap
     * dropdown lokasi dengan tempat yang sudah tidak menyimpan apa pun.</p>
     *
     * <p><b>Dinonaktifkan, bukan DIHAPUS — dan itu bukan pilihan gaya.</b> Empat foreign
     * key menunjuk ke {@code stock_locations} ({@code stock_movements} asal &amp; tujuan,
     * {@code stock_balances}, {@code stock_opnames}, {@code production_batches}), dan
     * lokasi titip PASTI punya movement sebab itulah cara barangnya sampai ke sana.
     * {@code DELETE} akan ditolak database; kalaupun bisa, ia menghapus riwayat
     * perpindahan yang menjelaskan ke mana barang pernah pergi.</p>
     *
     * <p><b>Syaratnya saldo LOKASI nol, bukan dokumen titip selesai.</b> Satu lokasi bisa
     * menampung beberapa dokumen — {@code findOrCreateTitipLocation} memakai ulang tempat
     * bernama sama, termasuk milik trip lain. Menutupnya begitu satu dokumen habis akan
     * menyembunyikan titipan orang lain yang masih ada di sana.</p>
     *
     * <p>Hanya berlaku untuk tipe {@code CARGO_TITIP}: gudang dan van yang kebetulan
     * kosong bukan tempat yang selesai dipakai, dan menonaktifkannya akan membuat trip
     * berikutnya kehilangan van tujuannya. Aman dipanggil berulang.</p>
     *
     * @return {@code true} bila baris ini benar-benar berpindah jadi non-aktif
     */
    boolean deactivateTitipLocationIfEmpty(UUID locationId);

    /**
     * Van milik seorang sales — dibuat bila ia belum punya.
     *
     * <p>Ada karena tidak ada satu pun jalur membuat lokasi bertipe {@code VAN}:
     * {@code StockLocationController} hanya punya {@code @GetMapping}, sehingga sebelum
     * 13 Agu 2026 van hanya lahir dari seed. Sales keempat yang ditambahkan lewat
     * {@code POST /users} akan mendapati dirinya tanpa van, dan {@code POST /trips}
     * mewajibkan {@code vanLocationId} — satu-satunya jalan keluar adalah memilih van
     * milik sales LAIN, yang membuat saldo kedua orang tercampur di satu baris lokasi
     * dan tidak bisa dipisahkan lagi.</p>
     *
     * <p>Dibuat saat TRIP dibuat, bukan saat akunnya dibuat: van yang lahir bersama akun
     * akan menumpuk untuk sales yang belum pernah jalan, dan modul auth tidak perlu
     * mengenal stok sama sekali. Polanya sama dengan
     * {@link #findOrCreateTitipLocation} — tempat lahir saat pertama kali dibutuhkan.</p>
     *
     * <p>Pencarian memakai {@code owner_user_id}, BUKAN nama: nama van boleh diubah
     * kapan saja, dan pencocokan lewat nama akan diam-diam membuat van kedua untuk orang
     * yang sama. Hanya van AKTIF yang dipakai ulang.</p>
     *
     * @param salesUserId pemilik van
     * @param salesName   dipakai HANYA saat membuat baris baru, untuk menamainya
     */
    UUID findOrCreateVanForSales(UUID salesUserId, String salesName);

    /**
     * Pemilik sebuah lokasi van, bila tercatat.
     *
     * <p>{@link Optional#empty()} berarti lokasinya tidak ada ATAU tak bertuan — van
     * tanpa pemilik memang sah (data lama, atau van cadangan bersama), dan pemanggil
     * yang memutuskan apakah itu boleh dipakai.</p>
     */
    Optional<UUID> vanOwner(UUID locationId);

    /**
     * Perintah satu pergerakan — versi {@code -client} dari
     * {@code StockMovementService.MovementCommand}, memakai id lokasi alih-alih entity.
     */
    record MoveCommand(
            UUID productId,
            UUID fromLocationId,
            UUID toLocationId,
            int qty,
            StockCondition condition,
            StockMovementType movementType,
            StockMovementRef refType,
            UUID refId,
            String docNo,
            UUID actorId,
            String notes,
            String createdTz
    ) {
    }
}
