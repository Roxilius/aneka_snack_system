import { stockDeltasOf, type OutboxEntity } from "@anekasnack/contracts";
import { activitiesDao, outboxDao, quotationsDao, stockBalancesDao, tripsDao } from "@/src/db/dao";

/**
 * Terapkan ULANG akibat entri antrean yang belum terkirim, sesudah penyegaran lapangan
 * menimpa cache dengan jawaban server (25 Agu 2026).
 *
 * <h2>Bug yang dilunasinya</h2>
 *
 * Penyegaran lapangan menulis ulang cache dari server: `replaceForLocation` mengganti seluruh
 * saldo van, `replaceForTrip` mengganti seluruh kunjungan trip itu. Keduanya benar sebagai
 * penyegaran — tetapi dokumen yang masih MENGANTRE belum diketahui server, jadi jawaban itu
 * menggambarkan keadaan SEBELUM dokumennya ada. Akibatnya dua hal yang terlihat di lapangan:
 *
 * 1. **Saldo van tidak berkurang** sesudah slip/balance/checkout dicatat — bukan karena
 *    geserannya tak pernah diterapkan, melainkan karena penyegaran berikutnya menghapusnya.
 *    Sales lalu menyerahkan barang yang menurut layar masih ada.
 * 2. **Kunjungan yang sudah di-checkout terbuka kembali** — statusnya kembali `STARTED`,
 *    layar checkout kembali bisa diisi, dan sales menutup kunjungan yang sama dua kali. Yang
 *    kedua ditolak server (`ACTIVITY_ALREADY_COMPLETED`) dan berakhir `needs_review`.
 *
 * <b>Yang dipilih: menerapkan ULANG, bukan melarang penyegarannya.</b> Menahan penyegaran
 * selama ada entri mengantre berarti sales yang satu entrinya macet berhenti menerima seluruh
 * pembaruan — harga, outlet, tagihan — sampai ia menyentuh antreannya. Menerapkan ulang
 * membiarkan kebenaran server tetap masuk, lalu menumpuknya kembali dengan apa yang memang
 * belum diketahuinya.
 *
 * <b>Idempoten terhadap urutan.</b> Ia dipanggil SESUDAH seluruh penyegaran selesai, bukan
 * setelah masing-masing: dijalankan di tengah, penyegaran berikutnya akan menimpa hasilnya
 * lagi.
 *
 * <b>Tidak pernah melempar.</b> Ia pemulihan, bukan pekerjaan yang diminta pengguna;
 * menjatuhkan seluruh siklus sinkron gara-gara satu payload rusak adalah pertukaran yang
 * salah — dan payload rusak sudah punya jalurnya sendiri (`PermanentDispatchError`).
 */
export function applyPendingEffects(): void {
  try {
    const vanLocationId = tripsDao.getCurrent()?.vanLocationId ?? null;

    for (const entry of outboxDao.listAll()) {
      if (entry.status === "synced") continue;

      const entity = entry.entity as OutboxEntity;
      const payload = readPayload(entry.payload);
      if (payload === null) continue;

      /*
       * Geseran saldo dihitung `@anekasnack/contracts`, bukan di sini. Rumus yang sama
       * dipakai pembatalan entri (yang menegasikannya), dan dua salinan akan menyimpang
       * persis ketika satu dokumen baru ditambahkan — tanpa terlihat sebagai kerusakan,
       * sebab saldonya tetap berupa angka yang masuk akal.
       */
      if (vanLocationId) {
        const deltas = stockDeltasOf(entity, payload);
        if (deltas.length > 0) stockBalancesDao.applyDelta(vanLocationId, deltas);
      }

      if (entity === "BALANCE_STOCK") {
        /*
         * Slip yang sudah dihitung tetap ditandai diretur: tanpa ini menu Balance stock
         * muncul kembali sesudah penyegaran, dan sales menghitung ulang rak yang barusan
         * selesai dihitungnya — hitungan kedua lalu mengantre sebagai dokumen kedua.
         */
        const quotationId = payload["quotationId"];
        if (typeof quotationId === "string") quotationsDao.markReturned(quotationId);
      }

      if (entity === "CHECKOUT") {
        /*
         * Kunjungan tetap TERTUTUP. Tanpa ini layar checkout kembali bisa diisi, dan
         * penutupan kedua ditolak server atas kunjungan yang memang sudah selesai.
         *
         * Waktunya diambil dari entrinya, bukan jam sekarang: yang dicatat adalah kapan
         * sales menutup kunjungan itu, bukan kapan perangkat kebetulan menyegarkan.
         */
        const activityId = payload["activityId"];
        if (typeof activityId === "string") {
          activitiesDao.markCompleted(activityId, entry.createdAt);
        }
      }
    }
  } catch (err) {
    console.warn("[sync] terapkan ulang efek antrean gagal:", err);
  }
}

/**
 * Payload entri sebagai objek; `null` bila tak bisa dibaca.
 *
 * Tak pernah melempar — aturan yang sama dengan peringkas di tab Sinkron, dan karena alasan
 * yang sama: entri yang payload-nya rusak tak boleh menjatuhkan pemulihan entri lain.
 */
function readPayload(raw: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}
