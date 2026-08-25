import {
  collectPhotoValues,
  documentIdOf,
  OUTBOX_PUSH_ORDER,
  payloadReferences,
  photoKindOf,
  replacePhotoValues,
  type OutboxEntity,
} from "@anekasnack/contracts";
import { PermanentDispatchError } from "../errors";
import type { ClockPort, FilePort, OutboxPort, SyncTransportPort } from "../ports";
import type { OutboxEntry, PushOutboxResult } from "../types";

/** Batas percobaan sebelum entri diparkir untuk ditinjau manual. */
export const MAX_ATTEMPTS = 5;

export interface PushOutboxDeps {
  outbox: OutboxPort;
  transport: SyncTransportPort;
  clock: ClockPort;
  files: FilePort;
}

/** URI berkas di perangkat — belum pernah diunggah. */
function isLocalFile(value: string): boolean {
  return value.startsWith("file://");
}

/** Berkas lokal beserta alamat servernya sesudah terunggah — bahan salinan cache (K15). */
interface PhotoUpload {
  localUri: string;
  remoteUrl: string;
}

/**
 * Urutkan entri pending sesuai dependency antar-entity (API_CONTRACT §15.3),
 * lalu `createdAt` agar urutan kejadian di lapangan terjaga. Entity tak dikenal
 * ditaruh paling belakang — bukan dibuang, supaya tidak ada mutasi hilang diam-diam.
 */
function orderPending(rows: OutboxEntry[]): OutboxEntry[] {
  const rank = (e: string) => {
    const i = OUTBOX_PUSH_ORDER.indexOf(e as OutboxEntity);
    return i < 0 ? OUTBOX_PUSH_ORDER.length : i;
  };
  return rows
    .filter((r) => r.status === "pending")
    .sort((a, b) => rank(a.entity) - rank(b.entity) || a.createdAt.localeCompare(b.createdAt));
}

/**
 * Unggah foto yang masih berupa berkas lokal, lalu kembalikan entri dengan payload yang
 * URI-nya sudah ditukar URL hasil unggah (D10/J5).
 *
 * <b>Payload yang sudah ditukar DISIMPAN sebelum dokumennya dikirim.</b> Tanpa itu,
 * percobaan berikutnya akan mengunggah foto yang sama sekali lagi — berkas ganda di
 * penyimpanan, dan kuota jaringan lapangan terpakai dua kali untuk gambar yang sama.
 *
 * <b>`tripId` diambil dari BARIS ANTREAN (`photoTripId`), bukan dari payload dan bukan dari
 * trip yang sedang berjalan.</b> Bukan dari payload karena server sudah bisa menurunkannya
 * dari dokumennya sendiri — klaim klien di sana hanya bisa berselisih dengan kebenaran.
 * Bukan dari trip berjalan karena antrean dikirim BELAKANGAN: sales yang menutup trip malam
 * hari lalu sinkron besok pagi akan mengunggah seluruh fotonya ke trip yang salah, dan
 * ditolak `FILE_URL_INVALID` tanpa satu pun cara memperbaikinya dari lapangan.
 *
 * Entri berfoto tanpa `photoTripId` adalah entri cacat yang mustahil membaik: dilempar
 * sebagai {@link PermanentDispatchError} supaya langsung terlihat di tab Sinkron, bukan
 * menghabiskan lima percobaan yang pasti gagal.
 */
async function uploadPhotosFirst(
  deps: PushOutboxDeps,
  entry: OutboxEntry,
  updatedAt: string,
): Promise<{ prepared: OutboxEntry; uploaded: PhotoUpload[] }> {
  const entity = entry.entity as OutboxEntity;
  const kind = photoKindOf(entity);
  if (!kind) return { prepared: entry, uploaded: [] };

  let payload: unknown;
  try {
    payload = JSON.parse(entry.payload);
  } catch (cause) {
    throw new PermanentDispatchError(
      `Payload outbox ${entry.clientId} (${entry.entity}) tidak bisa dibaca — mengulang tidak akan menolong.`,
      { cause },
    );
  }

  const localUris = collectPhotoValues(entity, payload).filter(isLocalFile);
  if (localUris.length > 0) {
    console.log("[push] upload foto:", localUris.length, "entity:", entity, "entry:", entry.clientId);
  }
  if (localUris.length === 0) return { prepared: entry, uploaded: [] };

  const tripId = entry.photoTripId;
  if (!tripId) {
    throw new PermanentDispatchError(
      `Entri ${entry.clientId} (${entry.entity}) membawa foto tanpa photoTripId — kunci berkasnya tak bisa disusun.`,
    );
  }

  const urls = await deps.files.upload(localUris, kind, tripId);
  const mapping = Object.fromEntries(localUris.map((uri, i) => [uri, urls[i] ?? uri]));
  const prepared: OutboxEntry = {
    ...entry,
    payload: JSON.stringify(replacePhotoValues(entity, payload, mapping)),
    updatedAt,
  };
  deps.outbox.update(prepared);
  /*
   * Pasangannya DIBAWA ke pemanggil, bukan cuma daftar URI lokalnya. Salinan cache
   * dinamai menurut URL-nya (K15), jadi tanpa pasangan ini pemanggil memegang berkas
   * tanpa tahu foto server yang mana yang diwakilinya.
   *
   * URI yang unggahannya tak menghasilkan URL (`urls[i]` kosong) TIDAK ikut: ia belum
   * jadi bukti apa pun di server, dan menyimpannya sebagai cache berarti mengaku punya
   * salinan atas alamat yang tak pernah ada.
   */
  return {
    prepared,
    uploaded: localUris.flatMap((localUri, i) => {
      const remoteUrl = urls[i];
      return remoteUrl && remoteUrl !== localUri ? [{ localUri, remoteUrl }] : [];
    }),
  };
}

/**
 * PUSH outbox (API_CONTRACT §15.3) — per-endpoint, berurut dependency, setiap
 * entri membawa `X-Idempotency-Key` miliknya sendiri.
 *
 * Kegagalan satu entri TIDAK menghentikan sisanya: entri yang gagal dinaikkan
 * `attempts`-nya dan dicoba lagi pada siklus berikutnya, sampai `MAX_ATTEMPTS`
 * lalu diparkir sebagai `needs_review`. Kunci idempotensi tidak pernah diganti,
 * jadi retry atas mutasi yang sebenarnya sudah diterima server tidak menggandakan apa pun.
 *
 * Pengecualian: `PermanentDispatchError` langsung diparkir tanpa menghabiskan sisa
 * percobaan — mengulang sesuatu yang mustahil berhasil hanya menunda entri di belakangnya.
 *
 * Entri berfoto melewati satu langkah tambahan LEBIH DULU: berkasnya diunggah, URI lokal di
 * payload ditukar URL hasilnya, baru dokumennya dikirim (D10/J5). Urutan itu yang membuat
 * dokumen tidak pernah mendarat di server sambil menjanjikan bukti yang isinya belum ada.
 */
export async function pushOutbox(deps: PushOutboxDeps): Promise<PushOutboxResult> {
  const { outbox, transport, clock, files } = deps;
  const result: PushOutboxResult = { synced: 0, retrying: 0, needsReview: 0, ditahan: 0 };

  /*
   * Id dokumen yang TIDAK JADI sampai di siklus ini — entri yang gagal, dan entri yang
   * ditahan karena induknya gagal.
   *
   * <b>Kenapa penahanan ini ada.</b> Urutan push memang menaruh induk lebih dulu, tetapi
   * kegagalan induknya tidak menghentikan apa pun: slip yang menunjuk kunjungan yang gagal
   * terkirim tetap dicoba, ditolak server dengan "kunjungan tidak ditemukan", lalu
   * mengulanginya sampai lima kali dan berakhir `needs_review` — jauh dari layar yang bisa
   * memperbaikinya, dan atas penolakan yang sudah pasti sejak percobaan pertama.
   *
   * Yang ditahan tetap `pending` dan jatah percobaannya TIDAK dikurangi: begitu induknya
   * sampai pada siklus berikutnya, ia berangkat dengan lima percobaan utuh — bukan sisa
   * jatah yang habis dipakai menunggu.
   *
   * Bersifat MENULAR: entri yang ditahan ikut menahan yang menunjuknya. Tanpa itu, balance
   * yang menunjuk slip yang tertahan tetap berangkat dan ditolak.
   */
  const tertahan = new Set<string>();

  for (const entry of orderPending(outbox.listAll())) {
    const updatedAt = clock.now().toISOString();
    /*
     * Entri TERBARU, bukan yang dibaca dari antrean. Unggahan foto menukar payload-nya, dan
     * bila pengiriman dokumennya kemudian gagal, menulis balik `entry` yang lama akan
     * MENGEMBALIKAN URI lokal ke antrean — foto yang sudah terkirim diunggah lagi pada
     * percobaan berikutnya, satu salinan baru setiap kali.
     */
    let current = entry;

    const payload = bacaPayload(entry.payload);
    const penghalang = [...tertahan].find((id) => payloadReferences(payload, id));
    if (penghalang) {
      const idSendiri = documentIdOf(payload);
      if (idSendiri) tertahan.add(idSendiri);
      outbox.update({
        ...entry,
        status: "pending",
        /*
         * `lastError` diisi supaya tab Sinkron bisa MENGATAKAN sebabnya. Entri yang diam di
         * antrean tanpa keterangan terbaca sebagai antrean yang macet, dan sales akan
         * membatalkannya lalu mencatat ulang — persis yang tak perlu terjadi, sebab ia akan
         * berangkat sendiri begitu induknya sampai.
         */
        lastError: "Menunggu dokumen sebelumnya terkirim lebih dulu.",
        updatedAt,
      });
      result.ditahan += 1;
      continue;
    }

    try {
      const { prepared, uploaded } = await uploadPhotosFirst(deps, entry, updatedAt);
      current = prepared;
      await transport.dispatch(prepared);
      console.log("[push] OK:", entry.entity, entry.clientId);
      outbox.update({ ...prepared, status: "synced", lastError: null, updatedAt });
      /*
       * Berkas lokal DISIMPAN sebagai salinan cache — bukan dibuang (K15, 24 Agu 2026).
       *
       * Dilakukan HANYA setelah dokumennya benar-benar diterima, alasan yang sama seperti
       * saat langkah ini masih berupa pembuangan: memindahkannya begitu unggahan selesai
       * akan memindahkan satu-satunya salinan yang tersisa bila pengiriman dokumennya
       * kemudian gagal berhari-hari — dan percobaan berikutnya membacanya dari tempat lama.
       */
      files.retain(uploaded);
      result.synced += 1;
    } catch (err) {
      const attempts = current.attempts + 1;
      const permanent = err instanceof PermanentDispatchError;
      const exhausted = permanent || attempts >= MAX_ATTEMPTS;
      outbox.update({
        ...current,
        status: exhausted ? "needs_review" : "pending",
        attempts,
        lastError: err instanceof Error ? err.message : String(err),
        updatedAt,
      });
      console.error("[push] GAGAL:", entry.entity, entry.clientId, err instanceof Error ? err.message : err);
      /*
       * Dokumen ini tak jadi ada di server siklus ini, jadi apa pun yang menunjuknya harus
       * ikut ditahan — termasuk saat entrinya berakhir `needs_review`, sebab yang menunjuk
       * dokumen yang TIDAK AKAN pernah ada justru paling pasti ditolak.
       */
      const idSendiri = documentIdOf(bacaPayload(current.payload));
      if (idSendiri) tertahan.add(idSendiri);

      if (exhausted) result.needsReview += 1;
      else result.retrying += 1;
    }
  }

  return result;

/**
 * Payload entri sebagai objek; `null` bila tak bisa dibaca.
 *
 * Tak pernah melempar — payload rusak sudah punya jalurnya sendiri
 * ({@link PermanentDispatchError} di `uploadPhotosFirst`), dan melempar DI SINI akan
 * menjatuhkan seluruh pengurasan antrean sebelum satu entri pun sempat berangkat.
 */
function bacaPayload(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
}
