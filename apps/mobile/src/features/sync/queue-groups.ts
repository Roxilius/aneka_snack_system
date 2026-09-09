import type { OutboxEntity } from "@anekasnack/contracts";
import type { Feather } from "@expo/vector-icons";
import type { OutboxEntry } from "@/src/core/types";

/**
 * Antrean outbox dipilah menurut JENIS PEKERJAANNYA, bukan disajikan sebagai satu daftar
 * datar (22 Agu 2026).
 *
 * <b>Kenapa dipilah.</b> Daftar datar mengurutkan entri menurut waktu pencatatan, sehingga
 * satu kunjungan yang menghasilkan lima dokumen berselang-seling dengan biaya trip dan
 * penitipan yang kebetulan dicatat di antaranya. Sales yang membuka tab ini hampir selalu
 * mencari satu hal — "kunjungan mana yang belum terkirim" — dan daftar datar menuntutnya
 * merakit sendiri jawaban itu dari dua belas baris berlabel mirip.
 *
 * <b>Urutan bagiannya mengikuti kelaziman, bukan `OUTBOX_PUSH_ORDER`.</b> Urutan kirim
 * ditentukan ketergantungan antar-dokumen — kepentingan mesin. Yang dicari mata sales
 * lebih dulu adalah kunjungan, dan itu pula yang paling sering punya entri menggantung.
 *
 * <b>Setiap entity harus punya rumah.</b> `LAINNYA` bukan hiasan: nilai baru bisa lahir di
 * `packages/contracts` sebelum peta ini menyusul, dan entri yang tak punya bagian akan
 * HILANG dari layar — sales lalu menyangka catatannya sudah terkirim. Sama alasannya
 * dengan `labelEntitas` yang menamai entity tak dikenal alih-alih menjatuhkannya.
 */

export type QueueGroupId =
  | "VISIT"
  | "TITIP"
  | "CARGO"
  | "EXPENSE"
  | "TOPUP"
  | "OUTLET"
  | "LAINNYA";

export interface QueueGroupDef {
  id: QueueGroupId;
  label: string;
  icon: keyof typeof Feather.glyphMap;
}

/**
 * Tujuh dokumen kunjungan berkumpul di SATU bagian, sebab ketujuhnya menggambarkan satu
 * peristiwa: sales berdiri di depan satu toko. Memisahkannya per entity akan memecah satu
 * kunjungan ke tujuh tempat berbeda — persis kebalikan dari yang dicari pembacanya.
 */
const GROUP_OF: Record<OutboxEntity, QueueGroupId> = {
  ACTIVITY: "VISIT",
  ACTIVITY_PHOTO: "VISIT",
  BALANCE_STOCK: "VISIT",
  SWAP: "VISIT",
  QUOTATION: "VISIT",
  RECEIPT: "VISIT",
  CHECKOUT: "VISIT",
  TITIP: "TITIP",
  TITIP_PICKUP: "TITIP",
  CARGO_PICKUP: "CARGO",
  EXPENSE: "EXPENSE",
  TOPUP_REQUEST: "TOPUP",
  OUTLET: "OUTLET",
};

export const QUEUE_GROUPS: QueueGroupDef[] = [
  { id: "VISIT", label: "Kunjungan outlet", icon: "map-pin" },
  { id: "TITIP", label: "Titipan barang", icon: "package" },
  { id: "CARGO", label: "Cargo", icon: "truck" },
  { id: "EXPENSE", label: "Biaya trip", icon: "credit-card" },
  { id: "TOPUP", label: "Permintaan top-up", icon: "plus-circle" },
  { id: "OUTLET", label: "Outlet baru", icon: "home" },
  { id: "LAINNYA", label: "Mutasi lain", icon: "file-text" },
];

export function groupOf(entity: string): QueueGroupId {
  return GROUP_OF[entity as OutboxEntity] ?? "LAINNYA";
}

export interface QueueGroup extends QueueGroupDef {
  entries: OutboxEntry[];
}

/**
 * Kelompokkan entri menurut bagiannya, membuang bagian yang kosong.
 *
 * Bagian kosong TIDAK dirender: deretan "Cargo — 0" pada sales yang memang tak pernah
 * mengambil cargo hanya memanjangkan layar dengan kabar bahwa tidak ada kabar. Yang nol
 * sudah terwakili angka total di kartu keadaan di atasnya.
 */
export function groupEntries(entries: OutboxEntry[]): QueueGroup[] {
  return QUEUE_GROUPS.map((group) => ({
    ...group,
    entries: entries.filter((entry) => groupOf(entry.entity) === group.id),
  })).filter((group) => group.entries.length > 0);
}
