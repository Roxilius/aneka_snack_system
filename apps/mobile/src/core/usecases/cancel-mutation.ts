import type { OutboxEntity } from "@anekasnack/contracts";
import {
  collectPhotoValues,
  documentIdOf,
  payloadReferences,
  stockDeltasOf,
} from "@anekasnack/contracts";
import type {
  FieldDocsCachePort,
  FilePort,
  OutboxPort,
  StockSnapshotPort,
  TripContextPort,
} from "../ports";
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
 *
 * **Tiga hal yang harus terjadi bersama, dan dua di antaranya sempat hilang** (22 Agu 2026):
 *
 * 1. Entri dibuang dari antrean.
 * 2. **Baris optimistic dokumennya ikut dibuang.** Sebelumnya tidak, dan akibatnya paling
 *    terlihat pada check-in: outlet tetap berbunyi "sedang dikunjungi" selamanya, untuk
 *    kunjungan yang tak akan pernah ada. Baris itu KEBAL terhadap penyegaran karena dua
 *    aturan yang masing-masing benar — `replaceForTrip` sengaja hanya membuang baris
 *    `synced = true` supaya check-in tanpa sinyal tidak lenyap, dan `prunePending` hanya
 *    melayani dokumen yang id-nya diterbitkan server. Dokumen ber-id-klien (J8) jatuh di
 *    antara keduanya: ia mengandalkan jawaban server untuk menimpanya, dan jawaban itu
 *    tidak akan pernah datang untuk entri yang dibatalkan.
 * 3. **Berkas foto lokalnya dihapus.** Ia tak akan pernah diunggah, dan tak ada lagi yang
 *    menyebutnya — dibiarkan, ia memakan penyimpanan perangkat sampai aplikasi dicopot.
 */

export interface CancelMutationDeps {
  outbox: OutboxPort;
  docs: FieldDocsCachePort;
  files: FilePort;
  /** Untuk membalik geseran saldo van yang dilakukan slip & balance. */
  stock: StockSnapshotPort;
  /** Sumber `vanLocationId` -- payload tak membawanya. */
  trip: TripContextPort;
}

/**
 * Pembatalan ditolak karena entri LAIN masih menunjuk dokumen ini.
 *
 * Membawa daftar `clientId` penghalangnya, bukan hanya kalimat, karena yang paling menolong
 * di layar adalah menyebut entri mana — dan peringkas yang bisa menuliskannya dengan bahasa
 * pencatatnya ("Balance stock · 3 produk") hidup di `features/sync`, yang tak boleh diimpor
 * dari sini. Jadi `core` menegakkan ATURANnya dan menyediakan bahannya; layar yang menyusun
 * kalimatnya. `message` tetap terisi utuh supaya pemanggil yang tak mengenal kelas ini —
 * dan setiap pemanggil baru — tetap memajang sesuatu yang bisa dibaca.
 */
export class DependentMutationsError extends FieldMutationError {
  constructor(
    message: string,
    readonly blockerClientIds: string[],
  ) {
    super(message);
    this.name = "DependentMutationsError";
  }
}

export function cancelMutation(deps: CancelMutationDeps, clientId: string): OutboxEntry {
  const { outbox, docs, files } = deps;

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
   * sudah diterima adalah urusan pembukuan, bukan urusan antrean: kunjungan yang terlanjur
   * terkirim dibatalkan lewat `POST /activities/{id}/cancel` (§7.4), yang me-rollback
   * seluruh turunannya — dan itu hanya bisa diputuskan server, sebab syaratnya bergantung
   * pada dokumen yang tak ada di perangkat (kuitansi mana menyentuh invoice mana).
   *
   * Sejak 1 Sep 2026 jalur itu SUDAH ADA di aplikasi (hub outlet, `features/activity`), jadi
   * pesannya menunjuk ke sana alih-alih ke "kantor". Arahnya justru berbalik: pembatalan itu
   * menolak berjalan selama kunjungan yang bersangkutan masih punya entri di antrean ini.
   */
  if (entry.status === "synced") {
    throw new FieldMutationError(
      "Mutasi ini sudah terkirim ke server dan tidak bisa dibatalkan dari sini. Untuk membatalkan kunjungannya beserta seluruh isinya, buka outletnya lalu pilih Batalkan kunjungan.",
    );
  }

  const entity = entry.entity as OutboxEntity;
  const payload = readPayload(entry.payload);
  const documentId = documentIdOf(payload);

  /*
   * Urutan pembatalan MUNDUR, ditegakkan di sini alih-alih dipercayakan pada urutan yang
   * kebetulan ditempuh pengguna.
   *
   * Kenapa harus dijaga: sejak J8 dokumen kunjungan membawa id buatan perangkat, jadi slip,
   * balance, kuitansi, dan checkout bisa mengantre menunjuk kunjungan yang BELUM terkirim.
   * Membuang induknya lebih dulu meninggalkan entri yatim yang pasti ditolak server —
   * ditolak lima percobaan kemudian, berakhir `needs_review`, jauh dari layar yang bisa
   * memperbaikinya, dan tanpa satu pun petunjuk bahwa sebabnya adalah pembatalan yang
   * dilakukan sendiri beberapa menit sebelumnya.
   *
   * Yang dipilih adalah MENOLAK sambil menyebut penghalangnya, bukan membuang berantai:
   * pembatalan tak bisa dikembalikan, dan satu ketukan yang membuang tiga catatan lapangan
   * sekaligus adalah ketukan yang akan disesali. Membatalkan mundur satu per satu membuat
   * setiap pembuangan disadari.
   */
  if (documentId) {
    const blockers = outbox
      .listAll()
      .filter(
        (other) =>
          other.clientId !== clientId &&
          other.status !== "synced" &&
          payloadReferences(readPayload(other.payload), documentId),
      );
    if (blockers.length > 0) {
      throw new DependentMutationsError(
        `Belum bisa dibatalkan — ${blockers.length} mutasi lain masih menunjuk catatan ini. Batalkan mutasi itu lebih dulu, lalu kembali ke sini.`,
        blockers.map((blocker) => blocker.clientId),
      );
    }
  }

  outbox.remove(clientId);

  /*
   * Berkas dihapus SESUDAH entri hilang dari antrean, bukan sebelumnya. Bila urutannya
   * dibalik dan penghapusan berkas sempat gagal di tengah, yang tersisa adalah entri yang
   * masih mengantre sambil menunjuk foto yang sudah tak ada — dan ia akan dicoba terus.
   * `files.discard` sendiri memang tak pernah melempar (lihat `FilePort`).
   */
  files.discard(collectPhotoValues(entity, payload).filter(isLocalFile));

  /*
   * Baris optimistic hanya ada untuk dokumen ber-id-klien yang memang menyisipkannya.
   *
   * Biaya, titipan, dan top-up tidak disebut di sini dengan sengaja: id-nya diterbitkan
   * server, jadi baris optimistic-nya memakai `clientId` entri dan sudah dijemput
   * `prunePending` pada penyegaran berikutnya.
   *
   * <b>Slip dan balance punya AKIBAT SAMPING di luar barisnya sendiri, dan pembatalan
   * membalik SEMUANYA</b> (22 Agu 2026, keputusan pemilik proyek: batal berarti batalkan
   * seluruh akibatnya, bukan sekadar kirimannya). Lihat {@link revertSideEffects}.
   */
  if (documentId) {
    if (entry.entity === "ACTIVITY") docs.removePendingActivity(documentId);
    if (entry.entity === "QUOTATION") docs.removeQuotation(documentId);
    /*
     * OUTLET ikut di sini — bukan di `revertSideEffects` — karena akibatnya bukan angka
     * melainkan KEBERADAAN barisnya. Adapternya sekaligus mengeluarkannya dari rencana
     * kunjungan trip berjalan: outlet yang barisnya hilang tapi tetap berdiri di rencana
     * akan dibuka sales lalu memajang layar tanpa nama.
     *
     * Yang TIDAK ikut terbalik: kunjungan atau dokumen yang terlanjur dicatat di outlet itu.
     * Keduanya entri antrean tersendiri yang akan ditolak server, dan layar Sinkron memang
     * MENAHAN pembatalan selama masih ada entri yang menunjuknya.
     */
    if (entry.entity === "OUTLET") docs.removePendingOutlet(documentId);
    /*
     * KUITANSI sengaja TIDAK dibuang di sini melainkan di `revertSideEffects`, dan urutan itu
     * bukan kerapian: alokasinya — ke tagihan mana uangnya pergi, sebesar berapa — hanya
     * tersimpan di BARIS kuitansi itu, bukan di payload entrinya. Membuang barisnya lebih
     * dulu berarti membalik geseran sisa tagihan tanpa tahu berapa yang harus dibalik.
     */
  }
  revertSideEffects(deps, entity, payload);

  return entry;
}

/**
 * Kembalikan akibat optimistic sebuah entri yang dibatalkan.
 *
 * <b>Kenapa harus dibalik.</b> Sejak slip & balance menggeser saldo van, menandai slip
 * diretur, dan menerbitkan tagihan lokal, membuang entrinya saja meninggalkan perangkat
 * dalam keadaan yang tak pernah akan dibenarkan siapa pun: dokumennya tidak akan pernah
 * sampai ke server, jadi tak ada jawaban yang bisa menimpanya. Untuk dokumen yang sudah
 * dikenal server penyegaran memang meluruskannya, tetapi entri yang dibatalkan justru
 * yang PASTI tidak dikenal server — di sanalah simpangannya menetap.
 *
 * Yang paling berbahaya di antara ketiganya adalah tagihan: ia bernilai uang, muncul di
 * daftar piutang perangkat, dan bisa dibayar — kuitansi atasnya lalu menunjuk invoice yang
 * tak pernah ada, dan penolakannya baru datang lima percobaan kemudian.
 *
 * <b>Tidak pernah melempar.</b> Pembatalan sudah terjadi saat fungsi ini dipanggil —
 * entrinya sudah hilang dari antrean — jadi kegagalan di sini tak bisa membatalkan
 * pembatalan, hanya bisa menjatuhkan layar tepat setelah pekerjaannya selesai. Payload
 * rusak dibiarkan lewat tanpa suara; ia memang tak pernah punya akibat yang perlu dibalik.
 */
function revertSideEffects(deps: CancelMutationDeps, entity: OutboxEntity, payload: unknown): void {
  const { docs } = deps;
  if (!isRecord(payload)) return;

  if (entity === "QUOTATION") {
    const invoiceId = payload["invoiceId"];
    if (typeof invoiceId === "string") docs.removePendingInvoice(invoiceId);

    balikkanStok(deps, entity, payload);
    return;
  }

  if (entity === "RECEIPT") {
    const receiptId = payload["id"];
    if (typeof receiptId !== "string") return;
    /*
     * Dibaca DULU, baru dibuang. Alokasinya hidup di baris kuitansi — payload entri hanya
     * membawa `selectedInvoiceIds` dan nominalnya, dan menghitung ulang pembagiannya di sini
     * menuntut sisa tagihan SEBELUM pembayaran, angka yang sudah tidak ada lagi di mana pun.
     *
     * Yang dibalik adalah geseran sisa tagihan. Tanpanya, membatalkan kuitansi meninggalkan
     * tagihan yang tampak sudah dibayar padahal tak seorang pun membayarnya — dan tak ada
     * jawaban server yang akan meluruskannya, sebab kuitansinya memang tak pernah dikirim.
     */
    const receipt = docs.findReceipt(receiptId);
    if (receipt) docs.shiftInvoicePaid(receipt.allocations, -1);
    docs.removePendingReceipt(receiptId);
    return;
  }

  if (entity === "CHECKOUT") {
    /*
     * Checkout punya DUA akibat, dan yang pertama tak punya dokumen sendiri: kunjungannya
     * ditandai tertutup. Membuang entrinya tanpa membalik penandaan itu meninggalkan
     * kunjungan yang mengaku selesai padahal penutupannya tak pernah sampai ke server — dan
     * tak ada jawaban server yang akan meluruskannya, sebab checkout-nya memang dibatalkan.
     */
    const activityId = payload["activityId"];
    if (typeof activityId === "string") docs.unmarkActivityCompleted(activityId);

    const foc = payload["foc"];
    if (!isRecord(foc)) return;

    const focId = foc["id"];
    if (typeof focId === "string") docs.removePendingFoc(focId);

    /*
     * Barang gratis mengurangi saldo van saat dicatat, jadi pembatalannya MENAMBAH kembali.
     * Kondisinya selalu `GOOD` (J14) — yang OBBF atau rusak tidak pernah diserahkan sebagai
     * contoh maupun bonus, jadi tak ada kondisi lain yang perlu dibalik.
     */
    balikkanStok(deps, entity, payload);
    return;
  }

  if (entity === "SWAP") {
    const swapId = payload["id"];
    if (typeof swapId === "string") docs.removePendingSwap(swapId);

    /*
     * Swap menggeser saldo van ke DUA arah saat dicatat, jadi pembatalannya membalik
     * keduanya: barang lama yang tadi masuk (kondisi returnya) dikurangi lagi, barang baru
     * yang tadi keluar dikembalikan sebagai `GOOD`. `stockDeltasOf` sudah menyatakan
     * keduanya dalam satu daftar, jadi tak ada arah yang bisa terlewat sendirian.
     */
    balikkanStok(deps, entity, payload);
    return;
  }

  if (entity === "BALANCE_STOCK") {
    const invoiceId = payload["invoiceId"];
    if (typeof invoiceId === "string") docs.removePendingInvoice(invoiceId);

    const quotationId = payload["quotationId"];
    if (typeof quotationId === "string") docs.unmarkQuotationReturned(quotationId);

    /*
     * Retur menambah saldo van saat dicatat, jadi pembatalannya MENGURANGI — per kondisi,
     * sebab barang yang pulang turun kelas masuk van sebagai barang yang berbeda (J15).
     * Menyamakan kondisinya di sini akan mengembalikan `GOOD` yang tak pernah ditambahkan
     * dan meninggalkan `SPOILED` yang tak pernah dibuang.
     */
    balikkanStok(deps, entity, payload);
  }
}

/**
 * Balikkan geseran saldo van yang ditimbulkan sebuah dokumen.
 *
 * <b>Rumusnya DIPINJAM, bukan disalin</b> (25 Agu 2026): `stockDeltasOf` di
 * `@anekasnack/contracts` menghitung arah PENERAPAN, dan pembatalan tinggal menegasikannya.
 * Satu arah yang dinegasikan mustahil berselisih dengan dirinya sendiri, sedangkan dua fungsi
 * berlawanan bisa — dan simpangannya tak terlihat sebagai kerusakan, sebab saldonya tetap
 * berupa angka yang masuk akal. Pemakai keduanya berjauhan: penyegaran lapangan menerapkan
 * ulang, jalur ini membalik.
 *
 * Van yang dipulihkan adalah van trip BERJALAN, bukan van yang tercatat di payload. Keduanya
 * sama dalam praktik — entri hanya bisa dibuat selagi tripnya jalan — dan bila ternyata
 * berbeda, memulihkan ke van trip LAMA jauh lebih buruk daripada tidak memulihkan sama
 * sekali: ia menambahkan barang ke kendaraan yang sudah dikembalikan ke gudang.
 */
function balikkanStok(
  deps: CancelMutationDeps,
  entity: OutboxEntity,
  payload: Record<string, unknown>,
): void {
  const van = deps.trip.current()?.vanLocationId ?? null;
  if (!van) return;
  const deltas = stockDeltasOf(entity, payload).map((row) => ({ ...row, delta: -row.delta }));
  if (deltas.length > 0) deps.stock.applyDelta(van, deltas);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isLocalFile(value: string): boolean {
  return value.startsWith("file://");
}

/**
 * Payload entri sebagai objek; `null` bila isinya tak bisa dibaca.
 *
 * **Tidak pernah melempar**, aturan yang sama dengan peringkas di tab Sinkron dan karena
 * alasan yang sama: entri yang payload-nya rusak justru yang PALING mungkin dibatalkan — ia
 * satu-satunya yang tak bisa diperbaiki dengan cara lain, dan pembatalan yang ikut jatuh
 * padanya menutup satu-satunya jalan keluarnya.
 *
 * Akibat yang diterima sadar: entri rusak tidak ikut terhitung sebagai penghalang. Itu tidak
 * merugikan — ia sudah mustahil terkirim dalam keadaan apa pun (`PermanentDispatchError`),
 * jadi menahan pembatalan induknya demi entri yang toh tak akan pernah sampai hanya
 * memindahkan kebuntuan.
 */
function readPayload(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
