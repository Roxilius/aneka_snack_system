import { cancelActivityPayloadSchema, cancelActivityResponseSchema } from "@anekasnack/contracts";
import { uuid } from "@anekasnack/calc";
import { activitiesDao, syncMetaDao, visitDraftsDao } from "@/src/db/dao";
import { apiFetch } from "@/src/services/http/client";

/**
 * Pembatalan kunjungan (§7.4, UC-S-08) — satu-satunya mutasi rantai kunjungan yang TIDAK
 * lewat outbox.
 *
 * <b>Kenapa online-only</b> (keputusan pemilik proyek, 22 Agu 2026). Boleh-tidaknya sebuah
 * pembatalan bergantung pada keadaan SERVER: kuitansi mana menyentuh tagihan mana, dan apakah
 * saldo van masih memegang barang yang harus dikembalikan. Pembatalan yang diantrekan karena
 * itu bisa ditolak berjam-jam kemudian — dan pada saat penolakannya terbaca, sales sudah
 * check-in ulang di outlet yang sama dan mengira kunjungan pertamanya sudah tiada.
 *
 * Karena tak lewat outbox, ia juga tidak punya usecase di `core/`: tak ada payload yang
 * tersimpan untuk dicoba lagi belakangan, dan satu-satunya aturan uang di sini ditegakkan
 * server. Yang tersisa di perangkat adalah membereskan jejak lokal kunjungan itu.
 */

/**
 * Membatalkan kunjungan di server, lalu membereskan jejaknya di perangkat.
 *
 * Ketiga penulisan lokal terjadi SESUDAH server menjawab, tidak optimistic: pembatalan yang
 * ditolak tak boleh meninggalkan kunjungan yang terbaca "Dibatalkan" di layar sementara
 * dokumennya masih hidup di kantor.
 *
 * Yang dibereskan, dan sebabnya:
 * - baris kunjungan → `CANCELED`, supaya hub segera memajang keadaannya tanpa menunggu sinkron;
 * - penunjuk langkah (`sync_meta`) → dibuang, sebab penunjuk yang tertinggal akan melempar
 *   sales kembali ke tengah rantai kunjungan yang sudah tiada;
 * - draf isian → dibuang, sebab draf yang tertinggal menawarkan melanjutkan kunjungan itu.
 *
 * Dokumen anaknya (slip, balance, swap, FOC, kuitansi) TIDAK dibersihkan di sini: muatan
 * `/sync/pull` adalah potret PENUH trip berjalan, dan backend sudah berhenti mengirimkan
 * dokumen yang dibatalkan — jadi keduanya hilang sendiri pada sinkron berikutnya. Menghapusnya
 * di sini berarti aturan yang sama hidup di dua tempat.
 *
 * @throws ApiError 422 `RECEIPT_SPANS_OTHER_INVOICES` / `ACTIVITY_CANCEL_STOCK_MOVED` /
 *   `ACTIVITY_ALREADY_COMPLETED` — layar yang menerjemahkannya jadi kalimat.
 */
export async function cancelActivity(activityId: string, reason: string): Promise<void> {
  /*
   * Divalidasi SEBELUM dikirim, pola yang sama dengan mutasi lapangan lain: `@NotBlank` di
   * server menolak alasan kosong, dan penolakan yang tiba dari jaringan membuat sales
   * menebak-nebak bagian mana dari dialog yang salah.
   */
  const parsed = cancelActivityPayloadSchema.safeParse({ reason });
  if (!parsed.success) {
    throw new Error("Alasan pembatalan belum diisi.");
  }

  const hasil = await apiFetch(
    `/api/activities/${activityId}/cancel`,
    cancelActivityResponseSchema,
    {
      method: "POST",
      body: parsed.data,
      /*
       * Jalur ini justru yang paling mungkin ditekan dua kali: ia online-only dan dijalankan
       * di lapangan, sehingga balasan yang lambat terbaca sebagai ketukan yang tak sampai.
       * Kunci baru per PANGGILAN, bukan per kunjungan — cache idempotency backend hanya
       * menyimpan 2xx, jadi percobaan yang gagal tak meninggalkan jejak yang menelan
       * percobaan berikutnya.
       */
      idempotencyKey: uuid(),
    },
  );

  activitiesDao.markCanceled(activityId, hasil.canceledAt, parsed.data.reason);
  syncMetaDao.clearVisitStep(activityId);
  visitDraftsDao.clearVisit(activityId);
}
