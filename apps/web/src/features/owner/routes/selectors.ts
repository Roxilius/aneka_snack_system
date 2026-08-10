/**
 * Turunan tampilan penyusun urutan kunjungan. MURNI — tanpa I/O, tanpa React — supaya
 * keputusannya bisa diuji, bukan diyakini lewat mata di browser.
 *
 * Yang paling perlu dikunci di sini: `sequenceOrder` dihitung ULANG 1..n dari urutan
 * TAMPILAN saat simpan. Kalau aturan itu pernah bergeser menjadi "kirim angka lama",
 * kartu "Masuk rute" di halaman detail outlet akan berbunyi "urutan ke-4 dari 3".
 */
import type { Route } from "@anekasnack/types";
import type { ComboboxOption } from "@/shared/lib/combobox";
import type { RouteDraftItem } from "./types";

/**
 * Susunan tersimpan sebagai draf awal.
 *
 * Diurutkan ulang di sini meski backend sudah mengirimnya terurut: urutan tampilan
 * ADALAH satu-satunya sumber kebenaran begitu draf mulai disunting, jadi ia tidak boleh
 * bergantung pada urutan kiriman yang kebetulan benar.
 */
export function initialDraft(route: Route): RouteDraftItem[] {
  return [...route.outlets]
    .sort((a, b) => a.sequenceOrder - b.sequenceOrder)
    .map((o) => ({ outletId: o.outletId, outletName: o.outletName ?? null }));
}

/**
 * Tukar dengan tetangga di ATAS. Di baris pertama = tanpa efek, BUKAN pindah ke
 * bawah: rute melingkar bukan hal yang pernah diminta pengguna, dan baris yang
 * melompat ke ujung lain terbaca sebagai hilang.
 */
export function moveUp(draft: readonly RouteDraftItem[], index: number): RouteDraftItem[] {
  if (index <= 0 || index >= draft.length) return [...draft];
  const next = [...draft];
  [next[index - 1], next[index]] = [next[index], next[index - 1]];
  return next;
}

/** Tukar dengan tetangga di BAWAH. Di baris terakhir = tanpa efek (lihat `moveUp`). */
export function moveDown(draft: readonly RouteDraftItem[], index: number): RouteDraftItem[] {
  if (index < 0 || index >= draft.length - 1) return [...draft];
  const next = [...draft];
  [next[index], next[index + 1]] = [next[index + 1], next[index]];
  return next;
}

export function removeAt(draft: readonly RouteDraftItem[], index: number): RouteDraftItem[] {
  if (index < 0 || index >= draft.length) return [...draft];
  return draft.filter((_, i) => i !== index);
}

/**
 * Tambah outlet di AKHIR susunan.
 *
 * Outlet yang sudah ada di rute diabaikan — bukan ditambahkan dua kali: UNIQUE
 * (route_id, outlet_id) di V005 akan menolaknya, dan penolakan itu baru muncul saat
 * Simpan, jauh setelah pengguna lupa apa yang ia klik. Combobox-nya sendiri sudah
 * menyembunyikan yang terpilih; ini jaring terakhir.
 */
export function append(
  draft: readonly RouteDraftItem[],
  option: ComboboxOption,
): RouteDraftItem[] {
  if (draft.some((item) => item.outletId === option.value)) return [...draft];
  return [...draft, { outletId: option.value, outletName: option.label }];
}

/**
 * Payload `POST /routes/{id}/outlets` — replace penuh.
 *
 * `sequenceOrder` DIHITUNG ULANG 1..n dari posisi array, bukan diwarisi dari angka
 * tersimpan. Alasannya bukan kerapian: menaikkan satu baris lalu mengeluarkan baris
 * lain meninggalkan urutan bolong (1, 2, 4), dan angka itulah yang dipajang kartu
 * "Masuk rute" di `/owner/outlets/{id}` sebagai "urutan ke-N dari M" — dengan M
 * dihitung dari jumlah baris. Urutan bolong membuatnya berbunyi "ke-4 dari 3".
 *
 * Menulis ulang seluruh urutan tidak mahal justru karena endpoint-nya memang mengganti
 * seluruh susunan (§4.7): tidak ada jalur "kirim yang berubah saja" yang bisa dihemat.
 */
export function toOutletsPayload(
  draft: readonly RouteDraftItem[],
): { outletId: string; sequenceOrder: number }[] {
  return draft.map((item, i) => ({ outletId: item.outletId, sequenceOrder: i + 1 }));
}

/**
 * Berapa perubahan dibanding keadaan tersimpan. Bar aksi menyebut ANGKA ini — "ada
 * perubahan" saja tidak memberi tahu owner apakah ia memindahkan satu outlet atau tak
 * sengaja mengeluarkan sepuluh.
 *
 * Dibandingkan sebagai URUTAN, bukan himpunan: memindahkan outlet ke posisi lain adalah
 * perubahan yang berarti (kapan toko itu disinggahi) meski isi rutenya sama persis.
 * Yang dihitung: outlet yang keluar, outlet yang masuk, dan outlet yang pindah posisi.
 */
export function countChanges(
  draft: readonly RouteDraftItem[],
  saved: readonly RouteDraftItem[],
): number {
  const draftIndex = new Map(draft.map((item, i) => [item.outletId, i]));
  const savedIndex = new Map(saved.map((item, i) => [item.outletId, i]));

  let changed = 0;
  for (const [outletId, position] of draftIndex) {
    const before = savedIndex.get(outletId);
    if (before === undefined || before !== position) changed++;
  }
  // Outlet yang DIKELUARKAN tidak punya posisi baru untuk dibandingkan di atas, tapi ia
  // justru perubahan yang paling berarti — sebuah toko berhenti disinggahi.
  for (const outletId of savedIndex.keys()) {
    if (!draftIndex.has(outletId)) changed++;
  }
  return changed;
}

/**
 * Ringkasan sebuah rute untuk header detail: "N outlet · M trip berjalan".
 *
 * Angkanya dari agregat backend (`outletCount`/`tripCount`), BUKAN `outlets.length` —
 * lihat `Route` di `@anekasnack/types`.
 */
export function routeSummary(route: Route): string {
  const outlets =
    route.outletCount === 0 ? "belum ada outlet" : `${route.outletCount} outlet`;
  const trips =
    route.tripCount === 0 ? "belum dipakai trip" : `${route.tripCount} trip berjalan`;
  return `${outlets} · ${trips}`;
}

/** Id outlet yang SUDAH masuk rute — dipakai combobox agar tak menawarkan duplikat. */
export const draftOutletIds = (draft: readonly RouteDraftItem[]): string[] =>
  draft.map((item) => item.outletId);
