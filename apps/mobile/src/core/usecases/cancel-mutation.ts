import type { OutboxPort } from "../ports";
import type { OutboxEntry } from "../types";
import { FieldMutationError } from "./record-expense";

/**
 * Batalkan satu entri antrean — buang catatan lapangan yang belum pernah sampai ke server.
 *
 * Ada karena tab Sinkron sebelumnya sepenuhnya baca-saja: sales yang salah mencatat hanya
 * disarankan "catat ulang lewat layar asalnya", dan saran itu MENAMBAH masalahnya — entri
 * lamanya tetap mengantre, jadi yang sampai ke server adalah dua dokumen untuk satu
 * kejadian. Membatalkan lebih dulu adalah satu-satunya urutan yang tidak menggandakan.
 *
 * **Yang dipilih adalah membatalkan, BUKAN mengedit payload.** Setiap entri membawa
 * `idempotencyKey` yang lahir bersamanya (`core/types.ts`), dan kunci itu adalah janji
 * kepada server bahwa percobaan berikutnya membawa badan yang SAMA. Mengubah isinya sambil
 * mempertahankan kuncinya membuat server mengembalikan respons percobaan pertama untuk
 * badan yang sudah berbeda; mengganti kuncinya membuang satu-satunya pengaman duplikat.
 * Batal-lalu-catat-ulang tidak punya kedua jebakan itu — entri barunya lahir utuh.
 */

export interface CancelMutationDeps {
  outbox: OutboxPort;
}

export function cancelMutation(deps: CancelMutationDeps, clientId: string): OutboxEntry {
  const { outbox } = deps;

  const entry = outbox.find(clientId);
  /*
   * Entri yang sudah tidak ada BUKAN kesalahan pengguna: ia bisa terkirim di antara saat
   * layar merendernya dan saat tombolnya ditekan. Tetap dilaporkan sebagai kalimat, sebab
   * diam di sini terbaca sebagai tombol yang tidak berfungsi.
   */
  if (!entry) {
    throw new FieldMutationError("Entri ini sudah tidak ada di antrean — mungkin baru terkirim.");
  }

  /*
   * `synced` tidak boleh dibatalkan. Server sudah memilikinya, dan menghapus barisnya di
   * sini hanya menghapus JEJAKNYA di perangkat — dokumennya tetap hidup di sana, kini
   * tanpa satu pun tanda di aplikasi bahwa ia pernah dikirim. Pembatalan dokumen yang
   * sudah diterima adalah urusan pembukuan, bukan urusan antrean.
   */
  if (entry.status === "synced") {
    throw new FieldMutationError(
      "Mutasi ini sudah terkirim ke server dan tidak bisa dibatalkan dari sini. Hubungi admin untuk membatalkan dokumennya.",
    );
  }

  outbox.remove(clientId);
  return entry;
}
