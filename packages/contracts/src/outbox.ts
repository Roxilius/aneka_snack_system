/**
 * Skema outbox mobile — amplop mutasi tertunda yang di-push per-endpoint dengan
 * `X-Idempotency-Key` (urutan §15.3). Divalidasi sebelum enqueue & sebelum push.
 */
import { z } from "zod";
import { uuidSchema } from "./common";
import type { FileKind } from "./files";

/**
 * Tipe entity outbox, urut dependency push (§15.3).
 *
 * Enum ini TERTUTUP dan divalidasi sebelum enqueue, jadi entity yang absen di sini
 * bukan sekadar "belum didukung" — mutasinya secara harfiah tidak bisa diantrekan.
 * Empat nilai trip (13 Agu 2026) ditambahkan justru karena itu: tanpanya seluruh sisi
 * lapangan §6 mustahil dikerjakan offline.
 */
export const outboxEntitySchema = z.enum([
  "OUTLET",
  "TOPUP_REQUEST",
  "CARGO_PICKUP",
  "ACTIVITY",
  "BALANCE_STOCK",
  "SWAP",
  "QUOTATION",
  "RECEIPT",
  "EXPENSE",
  "ACTIVITY_PHOTO",
  "TITIP",
  "TITIP_PICKUP",
  "CHECKOUT",
]);
export type OutboxEntity = z.infer<typeof outboxEntitySchema>;

export const outboxItemSchema = z.object({
  clientId: uuidSchema,
  entity: outboxEntitySchema,
  endpoint: z.string().min(1),
  method: z.enum(["POST", "PUT", "PATCH", "DELETE"]),
  idempotencyKey: uuidSchema,
  payload: z.unknown(),
  createdAt: z.string(),
  syncedAt: z.string().nullish(),
  attemptCount: z.number().int().nonnegative().default(0),
  lastError: z.string().nullish(),
});
export type OutboxItem = z.infer<typeof outboxItemSchema>;

/**
 * Urutan push berdasar entity (§15.3).
 *
 * Urutannya BUKAN selera, dan bukan pula sekadar "yang lama dulu". Tiga aturan yang
 * menentukannya, semuanya berasal dari penolakan yang akan terjadi di server bila
 * urutannya dibalik:
 *
 * 1. **Stok MASUK van mendahului yang memakainya.** `CARGO_PICKUP` memindahkan barang
 *    dari `CARGO_IN_TRANSIT` ke van; dokumen penjualan di bawahnya mengurangi van yang
 *    sama. Dikirim terbalik, penjualan yang sah di lapangan ditolak 422
 *    `STOCK_INSUFFICIENT` hanya karena barangnya belum tercatat masuk.
 * 2. **Stok KELUAR van menyusul sesudahnya.** `TITIP` memarkir sisa muatan; menitipkan
 *    lebih dulu berarti barang yang baru saja terjual sudah tak ada di van.
 * 3. **Dokumen turunan menyusul induknya.** `TITIP_PICKUP` menunjuk `titipId`, jadi ia
 *    harus SESUDAH `TITIP` — mengambil dari titipan yang belum tercipta adalah 404
 *    permanen, bukan gangguan sementara yang membaik bila diulang. Alasan yang sama
 *    menaruh `CARGO_PICKUP` sesudah `TOPUP_REQUEST`: pengambilan cargo yang lahir dari
 *    sebuah permintaan top-up tak boleh mendahului permintaannya.
 *
 * `TOPUP_REQUEST` sendiri diletakkan paling depan karena ia satu-satunya di kelompok ini
 * yang TIDAK menyentuh stok sama sekali — mendahulukannya tidak pernah merugikan.
 *
 * 4. **`BALANCE_STOCK` mendahului `QUOTATION`** (21 Agu 2026), dan itu BUKAN karena aliran
 *    stoknya. Server menolak slip baru selama slip lama di outlet yang sama belum
 *    di-balance (J10); dikirim terbalik, stock in slip yang SAH di lapangan ditolak 422
 *    hanya karena balance-nya masih mengantre di belakangnya — penolakan yang tak bisa
 *    diperbaiki dari mana pun, sebab urutan di lapangan sudah benar.
 * 5. **`SWAP` mendahului `QUOTATION`** (29 Agu 2026, keputusan pemilik proyek), dan ini
 *    kembali ke aturan 1: swap MENGEMBALIKAN barang lama ke van sebelum menyerahkan
 *    penggantinya, jadi slip yang mengantre di belakangnya punya stok lebih banyak untuk
 *    dipakai. Dikirim sesudah slip, van bisa kehabisan — dan yang ditolak
 *    `STOCK_INSUFFICIENT` justru dokumen yang MENAGIH, sementara yang nol uang lolos.
 *    Di lapangan urutannya memang terbalik (slip dulu, swap kemudian); urutan di sini
 *    mengikuti aliran STOK, bukan urutan ketukan.
 */
export const OUTBOX_PUSH_ORDER: OutboxEntity[] = [
  "OUTLET",
  "TOPUP_REQUEST",
  "CARGO_PICKUP",
  "ACTIVITY",
  "BALANCE_STOCK",
  "SWAP",
  "QUOTATION",
  "RECEIPT",
  "EXPENSE",
  "ACTIVITY_PHOTO",
  "TITIP",
  "TITIP_PICKUP",
  "CHECKOUT",
];

/**
 * Field payload yang memuat URL foto, per entity (D10/J5, 21 Agu 2026).
 *
 * <b>Kenapa peta ini ada.</b> Foto diambil saat tak ada sinyal dan disimpan di perangkat,
 * jadi yang mengantre di outbox adalah URI LOKAL. Saat push, mesin sinkron mengunggahnya
 * lebih dulu lalu menukar URI itu dengan URL hasil presign — dokumen tidak pernah terkirim
 * membawa alamat yang isinya belum ada. Tanpa peta, mesin harus MENEBAK dengan menyisir
 * seluruh payload, dan tebakan itu akan ikut menukar teks lain yang kebetulan berbentuk
 * URI (catatan, nomor referensi transfer).
 *
 * Yang TIDAK terdaftar berarti tidak punya foto — bukan "belum didukung". Jalur yang
 * memang tak berfoto (titip, top-up) sengaja absen supaya penambahan foto kelak adalah
 * keputusan sadar, bukan akibat sampingan. Slip & balance MASUK 24 Agu 2026 justru lewat
 * keputusan sadar itu; keduanya berfoto OPSIONAL, dan `collectPhotoValues` memang menjawab
 * daftar kosong untuk payload yang tak membawa satu pun.
 *
 * Jalur bersarang ditulis dengan titik: FOC tertanam di dalam payload checkout.
 *
 * `kind` ikut karena ia menentukan AWALAN key objek, dan server menolak URL yang awalannya
 * tidak cocok (§17.2). Menebaknya dari nama entity akan salah persis pada checkout: yang
 * difoto di sana adalah barang GRATIS-nya, bukan peristiwa checkout-nya.
 *
 * <b>Trip tempat berkasnya disimpan TIDAK diambil dari payload</b>, melainkan dari baris
 * antrean (`photoTripId`, diisi layar saat mengantre). Payload tetap persis seperti kontrak
 * endpoint-nya — server sudah bisa menurunkan trip dari dokumennya sendiri (checkout dari
 * `activityId`, foto dari activity-nya), jadi klaim klien di body hanya bisa BERSELISIH
 * dengan kebenaran, tidak pernah menambahinya.
 */
export const OUTBOX_PHOTO_FIELDS: Partial<
  Record<OutboxEntity, { kind: FileKind; paths: readonly string[] }>
> = {
  ACTIVITY: { kind: "ACTIVITY", paths: ["photoUrls"] },
  ACTIVITY_PHOTO: { kind: "ACTIVITY", paths: ["photoUrls"] },
  RECEIPT: { kind: "RECEIPT", paths: ["evidenceUrls"] },
  CHECKOUT: { kind: "FOC", paths: ["foc.photoUrls"] },
  /**
   * Slip & balance, 24 Agu 2026 — fotonya OPSIONAL, dan jenisnya masing-masing sendiri.
   *
   * Jenis yang berbeda bukan kerapian penamaan: ia yang membuat URL bukti balance tidak bisa
   * ditempelkan ke slip, sebab yang diperiksa server adalah awalan key. Disamakan jadi
   * `ACTIVITY`, satu-satunya pagar yang tersisa adalah `tripId` — yang sama untuk seluruh
   * kunjungan hari itu.
   */
  QUOTATION: { kind: "QUOTATION", paths: ["photoUrls"] },
  BALANCE_STOCK: { kind: "BALANCE", paths: ["photoUrls"] },
  /**
   * Swap, 29 Agu 2026 — fotonya WAJIB, satu-satunya di peta ini selain FOC berisi barang.
   *
   * Swap tak menyentuh uang sama sekali, jadi tak ada satu pun angka yang bisa membantahnya
   * kelak; fotonya adalah satu-satunya bukti bahwa barang yang ditukar memang ada.
   */
  SWAP: { kind: "SWAP", paths: ["photoUrls"] },
  /** Struk biaya hanya satu, jadi field-nya string tunggal — bukan larik berisi satu. */
  EXPENSE: { kind: "EXPENSE", paths: ["photoUrl"] },
};

/** Jenis berkas milik sebuah entity; `null` bila entity itu memang tak berfoto. */
export function photoKindOf(entity: OutboxEntity): FileKind | null {
  return OUTBOX_PHOTO_FIELDS[entity]?.kind ?? null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readPath(payload: unknown, path: string): unknown {
  return path
    .split(".")
    .reduce<unknown>((current, segment) => (isRecord(current) ? current[segment] : undefined), payload);
}

/**
 * Seluruh nilai foto di sebuah payload, larik maupun string tunggal.
 *
 * <b>Tidak pernah melempar.</b> Foto memang opsional di hampir semua dokumen, jadi field
 * yang absen bukan keadaan luar biasa — dan fungsi yang melempar di sini akan menjatuhkan
 * seluruh pengurasan antrean gara-gara satu entri tanpa foto.
 */
export function collectPhotoValues(entity: OutboxEntity, payload: unknown): string[] {
  const values: string[] = [];
  for (const path of OUTBOX_PHOTO_FIELDS[entity]?.paths ?? []) {
    const value = readPath(payload, path);
    if (typeof value === "string") {
      values.push(value);
    } else if (Array.isArray(value)) {
      for (const item of value) {
        if (typeof item === "string") values.push(item);
      }
    }
  }
  return values;
}

function writePath(payload: unknown, path: string, nextValue: unknown): unknown {
  if (!isRecord(payload)) return payload;
  const [head, ...rest] = path.split(".");
  if (head === undefined) return payload;
  if (rest.length === 0) return { ...payload, [head]: nextValue };
  const child = payload[head];
  if (!isRecord(child)) return payload;
  return { ...payload, [head]: writePath(child, rest.join("."), nextValue) };
}

/**
 * Payload BARU dengan URI lokal ditukar URL hasil unggah. Yang asal tidak disentuh —
 * entri outbox baru boleh berubah setelah unggahannya benar-benar berhasil.
 *
 * <b>Nilai di luar `mapping` dibiarkan apa adanya.</b> Percobaan KEDUA membawa payload yang
 * sebagian URI-nya sudah tertukar di percobaan pertama; menghapus yang tak dikenali akan
 * membuang foto yang justru sudah berhasil diunggah, tepat saat pengiriman diulang.
 */
export function replacePhotoValues(
  entity: OutboxEntity,
  payload: unknown,
  mapping: Record<string, string>,
): unknown {
  let result = payload;
  for (const path of OUTBOX_PHOTO_FIELDS[entity]?.paths ?? []) {
    const value = readPath(result, path);
    if (typeof value === "string") {
      const next = mapping[value];
      if (next !== undefined) result = writePath(result, path, next);
    } else if (Array.isArray(value)) {
      result = writePath(
        result,
        path,
        value.map((item) => (typeof item === "string" ? (mapping[item] ?? item) : item)),
      );
    }
  }
  return result;
}

/**
 * Id dokumen yang DISUPLAI KLIEN di sebuah payload; `null` bila tak ada.
 *
 * <b>Kenapa ini ada.</b> Sejak keputusan J8, dokumen kunjungan membawa id buatan perangkat
 * — itulah yang membuat slip, balance, kuitansi, dan checkout bisa mengantre menunjuk
 * kunjungan yang BELUM terkirim. Konsekuensinya: membatalkan satu entri antrean bisa
 * menghapus induk yang masih ditunjuk entri lain, dan yang yatim itu baru ketahuan di
 * server, lima percobaan kemudian, jauh dari layar yang bisa memperbaikinya.
 *
 * Dokumen yang id-nya diterbitkan SERVER (biaya, titipan, top-up) tidak punya `id` di
 * payload, dan memang tak bisa ditunjuk siapa pun selagi mengantre — jadi `null` di sini
 * bukan kekurangan data, ia jawaban yang benar.
 */
export function documentIdOf(payload: unknown): string | null {
  if (!isRecord(payload)) return null;
  const id = payload["id"];
  return typeof id === "string" && id.length > 0 ? id : null;
}

/**
 * Apakah sebuah payload MENYEBUT `id` di mana pun di dalamnya.
 *
 * <b>Disisir menyeluruh, bukan lewat daftar field per entity.</b> Rantai dokumen masih akan
 * bertambah (swap, walk-in, cancel activity), dan daftar yang harus diingat pasti
 * tertinggal justru pada rantai terbaru — yaitu yang paling mungkin salah. Penyisiran
 * menyeluruh tidak bisa tertinggal.
 *
 * Aman dari salah tuduh karena yang dicari adalah UUID v4 dan dicocokkan PERSIS: string
 * yang kebetulan MEMUAT id itu sebagai bagian teks bukan rujukan, dan tidak ada nilai lain
 * di payload mana pun yang secara kebetulan sama dengan sebuah UUID. Id kosong ditolak
 * lebih dulu — dilonggarkan sedikit saja, ia akan cocok dengan segalanya dan seluruh
 * antrean saling mengunci.
 */
export function payloadReferences(payload: unknown, id: string): boolean {
  if (!id) return false;
  if (typeof payload === "string") return payload === id;
  if (Array.isArray(payload)) return payload.some((item) => payloadReferences(item, id));
  if (isRecord(payload)) {
    return Object.values(payload).some((value) => payloadReferences(value, id));
  }
  return false;
}

/** Satu pergeseran saldo yang ditimbulkan sebuah dokumen; `delta` negatif = barang keluar. */
export interface OutboxStockDelta {
  productId: string;
  condition: "GOOD" | "OBBF" | "SPOILED";
  delta: number;
}

/**
 * Pergeseran saldo VAN yang ditimbulkan sebuah entri antrean (25 Agu 2026).
 *
 * <b>Kenapa ia di sini, bukan di masing-masing pemakainya.</b> Angka ini dibutuhkan DUA jalur
 * yang berjauhan: usecase pembatalan (`core/`) yang harus MEMBALIKNYA, dan penyegaran lapangan
 * (`src/sync/`) yang harus MENERAPKANNYA ULANG sesudah saldo ditimpa jawaban server. Keduanya
 * dilarang saling impor, jadi rumus yang disalin akan menyimpang persis ketika satu dokumen
 * baru ditambahkan — dan simpangannya tak terlihat sebagai kerusakan, sebab saldonya tetap
 * berupa angka yang masuk akal.
 *
 * <b>Arahnya PENERAPAN, bukan pembatalan.</b> Pembatalan tinggal menegasikan hasilnya; satu
 * arah yang dinegasikan mustahil berselisih dengan dirinya sendiri, sedangkan dua fungsi
 * berlawanan bisa.
 *
 * <b>Tidak pernah melempar.</b> Payload yang rusak menghasilkan larik KOSONG — ia sudah punya
 * jalurnya sendiri (`PermanentDispatchError`), dan pembaca yang ikut melempar akan menjatuhkan
 * penyegaran seluruh trip gara-gara satu entri.
 */
export function stockDeltasOf(entity: OutboxEntity, payload: unknown): OutboxStockDelta[] {
  if (!isRecord(payload)) return [];

  if (entity === "QUOTATION") {
    // Barang KELUAR van menuju outlet; kondisinya selalu GOOD (J14).
    return baris(payload["items"]).flatMap((item) =>
      qty(item, "qty") === null
        ? []
        : [{ productId: item.productId, condition: "GOOD" as const, delta: -qty(item, "qty")! }],
    );
  }

  if (entity === "BALANCE_STOCK") {
    /*
     * Barang PULANG ke van, per kondisi — yang turun kelas masuk sebagai kondisi BARUNYA
     * (J15). Menyamakan kondisinya di sini akan menambah `GOOD` yang tak pernah kembali dan
     * melewatkan `SPOILED` yang benar-benar ada di van.
     */
    return baris(payload["returnItems"]).flatMap((item) =>
      (
        [
          ["qtyGood", "GOOD"],
          ["qtyObbf", "OBBF"],
          ["qtySpoiled", "SPOILED"],
        ] as const
      ).flatMap(([field, condition]) => {
        const nilai = qty(item, field);
        return nilai === null || nilai === 0
          ? []
          : [{ productId: item.productId, condition, delta: nilai }];
      }),
    );
  }

  if (entity === "SWAP") {
    /*
     * SATU-SATUNYA entity yang menggeser saldo ke DUA arah dari satu baris: barang lama MASUK
     * van dengan kondisi returnya, barang baru KELUAR sebagai GOOD.
     *
     * Melipatnya jadi satu angka bersih menghasilkan nol pada kasus yang paling lazim — tukar
     * GOOD dengan GOOD — dan van yang menerima 10 pcs rusak lalu menyerahkan 10 pcs bagus akan
     * tampak tidak bergerak sama sekali.
     *
     * Kondisi yang tak dikenali membuang SELURUH barisnya, termasuk sisi keluarnya: keduanya
     * berasal dari baris yang sama, dan menyimpan separuhnya berarti mengurangi van tanpa
     * pernah menambahnya kembali. Menjadikannya GOOD lebih buruk lagi — barang rusak masuk ke
     * stok jualan, dan slip berikutnya akan menawarkannya.
     */
    return baris(payload["items"]).flatMap((item) => {
      const nilai = qty(item, "qty");
      const condition = item["returnedCondition"];
      if (nilai === null || nilai === 0) return [];
      if (condition !== "GOOD" && condition !== "OBBF" && condition !== "SPOILED") return [];
      return [
        { productId: item.productId, condition, delta: nilai },
        { productId: item.productId, condition: "GOOD" as const, delta: -nilai },
      ];
    });
  }

  if (entity === "CHECKOUT") {
    // Barang GRATIS keluar van; kondisinya selalu GOOD (J14).
    const foc = payload["foc"];
    if (!isRecord(foc)) return [];
    return baris(foc["items"]).flatMap((item) =>
      qty(item, "qty") === null
        ? []
        : [{ productId: item.productId, condition: "GOOD" as const, delta: -qty(item, "qty")! }],
    );
  }

  return [];
}

/** Baris payload yang setidaknya punya `productId` — sisanya dibuang tanpa suara. */
function baris(value: unknown): (Record<string, unknown> & { productId: string })[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) =>
    isRecord(item) && typeof item["productId"] === "string"
      ? [item as Record<string, unknown> & { productId: string }]
      : [],
  );
}

function qty(item: Record<string, unknown>, field: string): number | null {
  const nilai = item[field];
  return typeof nilai === "number" && Number.isFinite(nilai) ? nilai : null;
}
