/**
 * Keadaan panel Tambah/Ubah yang hidup di URL (`?new=1`, `?edit={id}`).
 *
 * Ditaruh di `shared/` karena SEMUA layar master data memakainya (produk, kategori,
 * outlet, rute, …) dan aturannya harus sama persis di semuanya — bukan karena kebetulan
 * mirip. Menyalinnya per fitur berarti tiap layar bebas menyimpang pada hal-hal yang
 * justru paling mudah salah: siapa menang saat `?new=1&edit=x` muncul bersamaan, dan
 * apakah filter ikut terbawa saat panel ditutup.
 *
 * Kenapa di URL sama sekali, bukan `useState`: tombol Back menutup panel, tautan "ubah
 * yang ini" bisa dikirim ke staf, dan me-refresh saat panel terbuka tidak melemparkan
 * pengguna kembali ke daftar kosong.
 */

export type PanelState = { mode: "closed" } | { mode: "new" } | { mode: "edit"; id: string };

/** Nilai searchParams Next bisa berupa array bila kuncinya muncul dua kali di URL. */
type RawParam = string | string[] | undefined;

const firstOf = (raw: RawParam): string =>
  (Array.isArray(raw) ? (raw[0] ?? "") : (raw ?? "")).trim();

export function parsePanel(sp: Record<string, RawParam>): PanelState {
  const editId = firstOf(sp.edit);
  if (editId) return { mode: "edit", id: editId };
  if (firstOf(sp.new) === "1") return { mode: "new" };
  return { mode: "closed" };
}

/**
 * Tempelkan keadaan panel ke URL daftar yang sudah jadi.
 *
 * Menerima href BASE (sudah lengkap dengan filter & halaman) alih-alih merakitnya
 * sendiri: tiap layar punya query-nya sendiri, dan helper ini tidak perlu tahu apa pun
 * tentang itu — ia hanya menjamin panel tidak menghapus konteks yang sedang dilihat.
 */
export function withPanel(baseHref: string, panel: PanelState): string {
  if (panel.mode === "closed") return baseHref;
  const separator = baseHref.includes("?") ? "&" : "?";
  const param = panel.mode === "new" ? "new=1" : `edit=${encodeURIComponent(panel.id)}`;
  return `${baseHref}${separator}${param}`;
}
