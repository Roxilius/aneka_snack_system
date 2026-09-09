import type { SettingCategory, SystemSetting } from "@anekasnack/types";

/**
 * Draf layar Pengaturan: `key` → nilai yang sedang diketik, SELALU string.
 *
 * String, apa pun `valueType`-nya, karena itulah bentuk yang dikirim ke backend dan
 * bentuk yang dibaca kembali darinya. Menyimpan angka di draf berarti setiap
 * perbandingan "berubah atau tidak" harus menormalkan tipe lebih dulu, dan yang lupa
 * menormalkan akan melaporkan perubahan pada isian yang tidak disentuh siapa pun.
 */
export type SettingDraft = Record<string, string>;

/** Satu kelompok pengaturan sebagaimana dipajang layar. */
export interface SettingGroupView {
  category: SettingCategory;
  title: string;
  /** Keterangan grup; menyebut hal yang belum bisa disimpulkan dari isinya. */
  note: string | null;
  settings: SystemSetting[];
}
