import type { SettingCategory, SystemSetting } from "@anekasnack/types";
import type { SettingDraft, SettingGroupView } from "./types";

/**
 * Judul & keterangan per kategori.
 *
 * Keterangan `DEFAULT_VALUES` MENGATAKAN bahwa nilainya belum dibaca modul mana pun
 * (FR-SET-04..08 belum dipasang). Setelan yang bisa diubah tapi tak berefek adalah
 * setelan yang berbohong: owner yang mengubah "jatuh tempo 14 hari" lalu melihat
 * invoice berikutnya tetap sama akan menyimpulkan layarnya rusak, bukan bahwa
 * konsumennya belum ada. Hapus kalimat ini begitu konsumennya terpasang — pola yang
 * sama dengan keterangan T-2 di `owner/trips`.
 */
const GROUPS: Record<SettingCategory, { title: string; note: string | null }> = {
  UMKM_INFO: {
    title: "Identitas UMKM",
    note: "Dipakai sebagai kepala struk dan laporan cetak.",
  },
  DEFAULT_VALUES: {
    title: "Nilai Bawaan",
    note: "Nilainya tersimpan, tetapi belum dibaca modul mana pun — perubahannya belum mengubah perhitungan di layar lain.",
  },
  OPERATIONAL: {
    title: "Operasional",
    note: null,
  },
  GENERAL: {
    title: "Lain-lain",
    note: null,
  },
};

/**
 * Kelompokkan menurut kategori TANPA mengurutkan ulang.
 *
 * Urutan baris maupun urutan grup datang dari server (`findAllOrdered`), dan mengurutkan
 * ulang di sini akan membuat dua klien memajang grup yang sama dalam urutan berbeda tanpa
 * satu pun terlihat salah. Grup yang tidak punya isi tidak dirender sama sekali.
 */
export function groupByCategory(settings: SystemSetting[]): SettingGroupView[] {
  const groups: SettingGroupView[] = [];
  for (const setting of settings) {
    const last = groups.at(-1);
    if (last?.category === setting.category) {
      last.settings.push(setting);
      continue;
    }
    const existing = groups.find((g) => g.category === setting.category);
    if (existing) {
      existing.settings.push(setting);
      continue;
    }
    const meta = GROUPS[setting.category];
    groups.push({
      category: setting.category,
      title: meta.title,
      note: meta.note,
      settings: [setting],
    });
  }
  return groups;
}

/** Keadaan TERSIMPAN sebagai draf — pembanding untuk menghitung perubahan. */
export function initialDraft(settings: SystemSetting[]): SettingDraft {
  return Object.fromEntries(settings.map((s) => [s.key, s.value]));
}

/**
 * Berapa isian yang berbeda dari keadaan tersimpan.
 *
 * Hanya kunci yang ADA di keadaan tersimpan yang dihitung: kunci asing di draf tidak
 * mungkin lahir dari layar ini, dan bila ia lahir dari cacat, ia tidak boleh menyalakan
 * tombol Simpan atas sesuatu yang server pasti tolak.
 */
export function countChanges(draft: SettingDraft, saved: SettingDraft): number {
  return Object.keys(saved).filter((key) => (draft[key] ?? "") !== saved[key]).length;
}

/**
 * Payload bulk `PUT /system-settings` — HANYA yang berubah.
 *
 * Mengirim ke-12 baris juga akan bekerja (backend punya no-op guard), tetapi payload yang
 * memuat hal yang tidak disentuh membuat satu isian yang ditolak validasi menggagalkan
 * penyimpanan atas nilai yang bahkan tidak dibuka owner — dan pesannya menyebut kunci
 * yang tidak ada hubungannya dengan yang baru saja diketik.
 */
export function toItemsPayload(
  draft: SettingDraft,
  saved: SettingDraft,
): { key: string; value: string }[] {
  return Object.keys(saved)
    .filter((key) => (draft[key] ?? "") !== saved[key])
    .map((key) => ({ key, value: draft[key] ?? "" }));
}
