import type { OutboxEntity } from "@anekasnack/contracts";
import type { Activity } from "@anekasnack/types";
import type { OutboxEntry } from "@/src/core/types";
import { langkah, type VisitStepId } from "@/src/shared/lib/visit-flow";

/**
 * Antrean kunjungan, dirakit ulang menjadi POTRET PER KUNJUNGAN (22 Agu 2026).
 *
 * <b>Kenapa per entri tidak cukup.</b> Satu kunjungan menerbitkan sampai enam dokumen yang
 * saling menunjuk, dan daftar per-entri memajang keenamnya sebagai enam baris sejajar yang
 * tak menyebutkan hubungannya. Pertanyaan yang benar-benar dibawa sales ke tab ini bukan
 * "entri mana yang mengantre" melainkan <i>"kunjungan mana yang belum sampai, dan sudah
 * sejauh mana"</i>.
 *
 * <b>Dikelompokkan per ACTIVITY, bukan per OUTLET.</b> Satu outlet boleh dikunjungi lebih
 * dari sekali dalam satu trip, dan kunci per outlet akan melipat dua kunjungan terpisah
 * menjadi satu kartu — enam langkahnya lalu bertabrakan: dua check-in menempati satu titik,
 * dan balance kunjungan pagi menandai kunjungan sore sebagai sudah dikerjakan. Nama outlet
 * tetap menjadi JUDUL kartu, sebab itu yang dikenali sales; yang membedakan dua kartu
 * beroutlet sama adalah jam check-in-nya.
 *
 * <b>Lingkupnya trip BERJALAN.</b> Kartu per outlet berbicara tentang pekerjaan hari ini;
 * kunjungan trip lama yang masih menggantung tetap ditampilkan, tetapi sebagai daftar
 * biasa di bawah kartu-kartu itu ({@link VisitQueue.lainnya}) — tidak ada entri yang hilang
 * dari layar, sebab entri yang hilang terbaca sebagai entri yang sudah terkirim.
 *
 * <b>Yang dibaca hanya OUTBOX, bukan keadaan dokumen.</b> Sebuah langkah disebut "terkirim"
 * bila entrinya ada dan sudah `synced` — bukan disimpulkan dari baris invoice atau slip di
 * cache. Itu disengaja: layar ini menjawab pertanyaan tentang PENGIRIMAN, dan menyimpulkan
 * dari dokumen akan menandai langkah sebagai selesai pada kunjungan yang datanya kebetulan
 * ikut terbawa penyegaran dari perangkat lain. Akibat yang diterima sadar: langkah yang
 * dikerjakan di perangkat lain tampil "belum" di sini. Itu jawaban yang jujur — di
 * perangkat INI ia memang tak pernah dicatat.
 */

/** Langkah kunjungan, urut sesuai alur yang ditetapkan pemilik proyek (21 Agu 2026). */
export interface VisitStepDef {
  label: string;
  /**
   * Entity yang mewakili langkah ini. `ACTIVITY_PHOTO` menempel pada check-in, bukan
   * berdiri sendiri: foto adalah bagian dari kunjungan yang sama, dan langkah ketujuh
   * bernama "Foto" akan membuat alur enam langkah terbaca tujuh.
   */
  entities: OutboxEntity[];
}

/**
 * Entity outbox yang mewakili tiap langkah. Hanya PEMETAAN — urutan dan namanya datang dari
 * `shared/lib/visit-flow`, sumber yang sama yang dipakai rantai layar kunjungan.
 *
 * Sempat disalin ke sini lengkap dengan labelnya sendiri ("Balance", "Slip", "Bayar"),
 * dan itu dua sumber untuk satu urutan (22 Agu 2026). Yang menyimpang dari salinan semacam
 * itu bukan urutannya — ia jarang berubah — melainkan NAMANYA: sales membaca "Slip" di tab
 * Sinkron dan "Stock in slip" di layar kunjungan, lalu mengira keduanya hal berbeda.
 * Langkah yang kelak disisipkan pun hanya akan disisipkan di satu tempat.
 *
 * `ACTIVITY_PHOTO` menempel pada check-in, bukan berdiri sendiri: foto bagian dari kunjungan
 * yang sama, dan langkah ketujuh bernama "Foto" membuat alur enam langkah terbaca tujuh.
 * `swap` sengaja tanpa entity — modulnya dijadwalkan Tahap 6, dan slot kosong lebih jujur
 * daripada langkah yang dihilangkan lalu muncul kembali menggeser nomor di bawahnya.
 */
const ENTITIES_PER_STEP: [VisitStepId, OutboxEntity[]][] = [
  ["check-in", ["ACTIVITY", "ACTIVITY_PHOTO"]],
  ["balance-stock", ["BALANCE_STOCK"]],
  ["stock-in-slip", ["QUOTATION"]],
  ["swap", []],
  ["payment", ["RECEIPT"]],
  ["checkout", ["CHECKOUT"]],
];

/**
 * Langkah RINGKASAN sengaja TIDAK ikut di sini.
 *
 * Bilah roadmap memajangnya karena ia tempat yang bisa dituju sales; tab Sinkron memajang
 * PENGIRIMAN, dan ringkasan tidak menerbitkan dokumen apa pun. Memberinya titik kemajuan
 * sendiri akan membuat satu dokumen terhitung dua kali — sekali sebagai langkah isian, sekali
 * lagi sebagai ringkasannya — dan kunjungan yang tuntas terbaca separuh jalan.
 *
 * Labelnya tetap datang dari `visit-flow`, sumber yang sama yang dipakai rantai layar: sales
 * yang membaca "Stock in slip" di kunjungan tak boleh menemukan "Slip" di tab Sinkron lalu
 * mengira keduanya hal berbeda.
 */
export const VISIT_STEPS: VisitStepDef[] = ENTITIES_PER_STEP.map(([id, entities]) => ({
  label: langkah(id)?.label ?? id,
  entities,
}));

export type VisitStepStatus = "terkirim" | "mengantre" | "macet" | "belum";

export interface VisitStepState {
  label: string;
  status: VisitStepStatus;
}

export interface VisitCard {
  activityId: string;
  /** `null` pada penjualan walk-in — kunjungan yang memang tak menempel outlet mana pun. */
  outletId: string | null;
  /** Judul kartu: nama outlet, atau sebutan walk-in bila kunjungan ini tak beroutlet. */
  outletName: string;
  /** Pembeda dua kunjungan ke outlet yang SAMA dalam satu trip. */
  checkInAt: string | null;
  steps: VisitStepState[];
  entries: OutboxEntry[];
  menunggu: number;
  macet: number;
}

export interface VisitQueue {
  cards: VisitCard[];
  /** Entri kunjungan yang tak bisa ditautkan ke outlet trip berjalan — tetap ditampilkan. */
  lainnya: OutboxEntry[];
}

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

function readString(payload: Record<string, unknown> | null, key: string): string | null {
  const value = payload?.[key];
  return typeof value === "string" && value.length > 0 ? value : null;
}

/**
 * Kunjungan yang ditunjuk sebuah entri.
 *
 * Dua bentuk, dan keduanya perlu: entri `ACTIVITY` MEMBUAT kunjungan (id-nya di `id`),
 * sedangkan lima entri lain MENUNJUKnya (`activityId`). Membaca `activityId` saja akan
 * menjatuhkan justru check-in-nya — kartu outlet lalu berdiri tanpa langkah pertama, atau
 * tak berdiri sama sekali karena tak ada entri yang mengaku miliknya.
 */
function activityIdOf(entry: OutboxEntry): string | null {
  const payload = readPayload(entry.payload);
  if (entry.entity === "ACTIVITY") return readString(payload, "id");
  return readString(payload, "activityId");
}

function statusOf(entries: OutboxEntry[]): VisitStepStatus {
  if (entries.length === 0) return "belum";
  if (entries.some((entry) => entry.status === "needs_review")) return "macet";
  if (entries.some((entry) => entry.status !== "synced")) return "mengantre";
  return "terkirim";
}

/**
 * Rakit kartu per outlet dari entri antrean kunjungan.
 *
 * @param entries entri bergolongan `VISIT` — antre, macet, MAUPUN yang sudah terkirim.
 *   Yang terkirim ikut karena tanpanya langkah yang sudah selesai tampil "belum", dan
 *   kartu yang menyembunyikan kemajuan justru menghilangkan alasan kartu itu ada.
 * @param activities kunjungan trip berjalan menurut cache perangkat — kartu hanya lahir
 *   untuk kunjungan yang ada di sini, sebab hanya dari sanalah outlet & jam check-in-nya
 *   diketahui.
 * @param outletName nama outlet menurut katalog — dilanggan SEKALI di layar lalu dioperkan,
 *   bukan dibaca di dalam sini: satu langganan katalog per kartu adalah biaya yang tak
 *   perlu, aturan yang sama dengan peringkas payload.
 */
export function buildVisitQueue(
  entries: OutboxEntry[],
  activities: Activity[],
  outletName: (outletId: string) => string,
): VisitQueue {
  const kunjunganOf = new Map<string, Activity>();
  for (const activity of activities) kunjunganOf.set(activity.id, activity);

  const perActivity = new Map<string, OutboxEntry[]>();
  const lainnya: OutboxEntry[] = [];

  for (const entry of entries) {
    const activityId = activityIdOf(entry);
    const kunjungan = activityId ? kunjunganOf.get(activityId) : undefined;
    /*
     * Entri yang sudah terkirim TIDAK ikut jatuh ke `lainnya`. Ia hanya berguna sebagai
     * penanda kemajuan di dalam kartunya; berdiri sendiri di daftar sisa, ia menjadi baris
     * yang tak bisa dibatalkan maupun dicoba lagi — pekerjaan selesai yang memajang dirinya
     * sebagai pekerjaan tertinggal.
     */
    if (!kunjungan) {
      if (entry.status !== "synced") lainnya.push(entry);
      continue;
    }
    const bucket = perActivity.get(kunjungan.id);
    if (bucket) bucket.push(entry);
    else perActivity.set(kunjungan.id, [entry]);
  }

  const cards: VisitCard[] = [];
  for (const [activityId, milik] of perActivity) {
    const belumTerkirim = milik.filter((entry) => entry.status !== "synced");
    /*
     * Kunjungan yang SELURUH entrinya sudah terkirim tidak berkartu. Tab ini menampilkan
     * yang tertinggal; kunjungan yang tuntas sepenuhnya sudah punya tempatnya sendiri di
     * Rencana kunjungan, dan mengulangnya di sini membuat daftar "belum terkirim" berisi
     * mayoritas hal yang sudah terkirim.
     */
    if (belumTerkirim.length === 0) continue;

    const kunjungan = kunjunganOf.get(activityId);
    const outletId = kunjungan?.outletId ?? null;

    cards.push({
      activityId,
      outletId,
      /*
       * Walk-in memang tak beroutlet, dan menamainya "Outlet tanpa nama" akan membuatnya
       * terbaca sebagai katalog yang tertinggal — dua keadaan yang berbeda sama sekali.
       */
      outletName: outletId ? outletName(outletId) : "Penjualan di van (walk-in)",
      checkInAt: kunjungan?.checkInAt ?? null,
      steps: VISIT_STEPS.map((step) => ({
        label: step.label,
        status: statusOf(
          milik.filter((entry) => step.entities.includes(entry.entity as OutboxEntity)),
        ),
      })),
      entries: belumTerkirim,
      menunggu: belumTerkirim.filter((entry) => entry.status !== "needs_review").length,
      macet: belumTerkirim.filter((entry) => entry.status === "needs_review").length,
    });
  }

  /*
   * Yang MACET lebih dulu: ia tak akan bergerak sendiri, sedangkan yang menunggu akan.
   * Sesudah itu urut waktu check-in — dua kartu beroutlet sama hanya bisa dibedakan
   * pembacanya lewat urutan kejadiannya, dan urutan abjad akan mengacaknya.
   */
  cards.sort((a, b) => b.macet - a.macet || (a.checkInAt ?? "").localeCompare(b.checkInAt ?? ""));
   return { cards, lainnya };
}
