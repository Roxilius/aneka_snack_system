package com.anekasnack.sales.client;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Satu invoice BEREDAR ({@code UNPAID}/{@code PARTIAL}) milik sebuah trip, BESERTA
 * barisnya — bahan {@code GET /sync/pull} (§15.1).
 *
 * <p>Satu-satunya slice di paket ini yang berupa BARIS, bukan agregat. Alasannya: paket
 * sinkron harus membuat perangkat sanggup menagih dan mencetak ulang struk tanpa sinyal,
 * dan keduanya berarti menyebut dokumen satu per satu — sebuah total tidak bisa
 * ditagihkan, apalagi dicetak.</p>
 *
 * <p>Bentuknya mengikuti {@code InvoiceResponse} (§8.4) yang sudah dipakai layar owner,
 * bukan bentuk ramping tersendiri: satu dokumen yang sama sebaiknya punya satu bentuk,
 * supaya klien tidak memelihara dua pembaca yang mirip untuk hal yang sama.</p>
 *
 * <p><b>Pelabelan lintas modul (outlet, produk) sengaja TIDAK dikerjakan di sini.</b>
 * Kontrak ini hanya membawa UUID; pemanggil yang melabeli lewat {@code OutletClient}/
 * {@code ProductClient} sendiri. Keputusan ini memutus siklus dependency sirkular
 * ({@code SalesTripClientImpl → SalesLabeler → OutletClient → OutletServiceImpl →
 * TripClient → … → SalesTripClientImpl}) yang terjadi di modular monolith, sekaligus
 * menjaga kontrak tetap bersih untuk migrasi ke microservice kelak.</p>
 *
 * @param items             baris invoice beserta harga SAAT DOKUMEN TERBIT. Ikut karena
 *                          harga adalah snapshot: mencocokkan ulang {@code productId}
 *                          dengan katalog di perangkat akan mencetak harga HARI INI pada
 *                          struk yang terbit minggu lalu, dan selisihnya tidak akan
 *                          pernah terlihat sebagai galat — hanya sebagai pelanggan yang
 *                          protes.
 * @param outstandingAmount sisa tagihan, DIHITUNG modul sales dari
 *                          {@code total_amount − paid_amount}. Sengaja ikut dikirim
 *                          alih-alih diserahkan ke pemanggil: pengurangan itu adalah
 *                          definisi "sisa piutang" milik modul ini, dan begitu ia
 *                          dikerjakan ulang di modul lain, keduanya bisa menyimpang saat
 *                          salah satunya kelak memperhitungkan sesuatu yang baru.
 * @param status            nama enum {@code InvoiceStatus} sebagai String —
 *                          {@code UNPAID} atau {@code PARTIAL}. Enum aslinya milik modul
 *                          impl sales; membocorkannya berarti setiap pemanggil ikut
 *                          memikul enum yang bukan miliknya (pola
 *                          {@code TripClientResponse.status}).
 * @param issuedAt          jam dinding UTC (DB_SCHEMA §1).
 * @param createdTz         zona (id IANA) tempat dokumen ini DIBUAT. Ikut karena struk
 *                          yang dicetak ulang di perangkat harus menyebut jam yang sama
 *                          dengan yang dulu tercetak untuk pelanggan — bukan jam
 *                          perangkat yang sedang membacanya.
 * @param outletId          {@code null} untuk penjualan WALK-IN. Baris seperti itu tidak
 *                          bisa ditagih ke siapa pun, tetapi tetap dikirim: ia bagian
 *                          dari pertanggungjawaban trip yang sedang berjalan.
 * @param dueDate           {@code null} bila tunai/walk-in — tidak berarti jatuh tempo
 *                          hari ini.
 */
public record OutstandingInvoiceSlice(
        UUID id,
        String docNo,
        UUID tripId,
        UUID outletId,
        long totalAmount,
        long paidAmount,
        long outstandingAmount,
        String status,
        LocalDateTime issuedAt,
        LocalDate dueDate,
        List<Item> items,
        String createdTz
) {

    /**
     * Satu baris invoice.
     *
     * @param unitPrice   harga SAAT DOKUMEN TERBIT, bukan harga efektif hari ini.
     * @param subtotal    {@code qty × unitPrice}, dihitung database (kolom
     *                    {@code GENERATED ALWAYS}) — bukan dikalikan ulang di klien.
     */
    public record Item(
            UUID productId, int qty, long unitPrice, long subtotal) {
    }
}
