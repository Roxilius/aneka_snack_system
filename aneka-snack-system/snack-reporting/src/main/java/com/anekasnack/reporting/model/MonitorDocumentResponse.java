package com.anekasnack.reporting.model;

import java.time.Instant;
import java.util.UUID;

/**
 * Satu dokumen pada lini masa monitor trip — LARIK TUNGGAL ber-{@code type}, bukan lima
 * larik terpisah (UC-O-18b §14.7).
 *
 * <p><b>Kenapa diratakan.</b> Yang ditanya owner saat memantau adalah urutan: apa yang
 * dikerjakan sales, berturut-turut. Lima larik terpisah menyerahkan penggabungan dan
 * pengurutannya kepada browser, dan urutan yang lahir di klien akan berbeda dari urutan yang
 * dipakai layar lain atas data yang sama — pada dokumen yang justru dipakai untuk menilai
 * apakah seseorang bekerja sesuai urutan yang seharusnya. Diurutkan {@code issuedAt}
 * MENURUN: yang terbaru dulu, sebab monitor dibuka untuk melihat yang barusan terjadi.</p>
 *
 * <h2>{@code amount} bermakna BERBEDA di tiap tipe — dan layar wajib mengatakannya</h2>
 *
 * <ul>
 *   <li>{@code QUOTATION} — SUBTOTAL slip: nilai barang yang keluar dari van. Pada
 *       konsinyasi ini BELUM tentu tagihan; tagihannya baru lahir saat balance stock.</li>
 *   <li>{@code INVOICE} — TOTAL tagihan yang terbit. Ia bagian dari {@code QUOTATION} di atas
 *       yang sudah menjadi tagihan, bukan uang kedua. Yang sudah LUNAS tetap ikut — tagihan
 *       yang menghilang dari lini masa tepat saat dibayar menghapus kejadian yang paling
 *       ingin dilihat pembacanya; yang {@code VOID} tidak pernah ikut.</li>
 *   <li>{@code RECEIPT} — TOTAL uang yang diterima (tunai + transfer). Satu kuitansi boleh
 *       menutup beberapa tagihan sekaligus, jadi angka ini tidak berpasangan satu-satu
 *       dengan dokumen mana pun di larik ini.</li>
 *   <li>{@code FOC} — nilai INFORMASI barang gratis (§8.4b), BUKAN pendapatan dan bukan
 *       tagihan. Menjumlahkannya dengan yang lain akan melaporkan omzet yang tak pernah ada.</li>
 *   <li>{@code SWAP} — selalu {@code 0}, dan itu FAKTA, bukan nilai yang belum terisi: tukar
 *       barang tidak menggerakkan satu rupiah pun dan tidak menyentuh tagihan (§11.5).</li>
 * </ul>
 *
 * <p><b>Konsekuensi yang mengikat pembacanya: larik ini TIDAK BOLEH dijumlahkan.</b> Angka
 * uang trip sudah punya tempatnya sendiri di {@link TripMonitorSummaryResponse}, dihitung
 * modul sumbernya masing-masing.</p>
 *
 * <p><b>Kuitansi yang DIBATALKAN tidak ikut larik ini.</b> Record ini tidak punya kolom
 * keadaan, sehingga kuitansi batal akan berdiri tak terbedakan dari uang yang benar-benar
 * masuk — dan {@code summary.collectedAmount} memang sudah tidak menghitungnya, jadi layar
 * akan memajang penerimaan yang tak pernah dijumlahkan ke totalnya sendiri. Lini masa ini
 * potret "apa yang sedang terjadi", bukan ledger audit; riwayat pembatalan tetap terbaca di
 * halaman detail kunjungan. Alasan yang sama membuang tagihan {@code VOID}.</p>
 *
 * <p><b>Dokumen BALANCE tidak ikut</b> meski ia ada di muatan sumber yang sama: ia tak punya
 * id maupun nomor dokumen — {@code VisitDocumentSlice.BalanceSlice} dikelompokkan per
 * {@code (activityId, quotationId)} — dan barisnya cacah barang, bukan uang. Memaksakannya ke
 * dalam bentuk ini berarti mengarang dua nilai sekaligus.</p>
 *
 * @param type       {@code QUOTATION|INVOICE|RECEIPT|FOC|SWAP}.
 * @param docNo      {@code null} pada {@code SWAP} — {@code sales.swaps} memang tidak punya
 *                   kolom {@code doc_no} (V011 §3.12.4). Layar menyebutnya apa adanya
 *                   ("tanpa nomor"), tidak menggantinya dengan id yang tak pernah dibacakan
 *                   ke siapa pun.
 * @param outletName {@code null} pada dokumen walk-in ({@code outletId} juga null).
 * @param createdTz  zona (id IANA) tempat dokumen DIBUAT — jamnya dipajang memakai zona itu,
 *                   sebab yang dicetak untuk pemilik toko adalah jam setempat.
 */
public record MonitorDocumentResponse(
        String type,
        UUID id,
        String docNo,
        UUID activityId,
        UUID outletId,
        String outletName,
        long amount,
        Instant issuedAt,
        String createdTz
) {
}
