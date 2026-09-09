import { env } from "@/src/config/env";
import { applyPendingEffects } from "./pending-effects";
import { tripsDao } from "@/src/db/dao";
import { refreshCargoShipments } from "@/src/features/cargo";
import { refreshExpenses } from "@/src/features/expenses";
import { refreshTitips } from "@/src/features/titip";
import { refreshTopupRequests } from "@/src/features/topup";
import { refreshCurrentTrip } from "@/src/features/trip";
import { refreshVanStock } from "@/src/features/van-stock";
import { refreshOutletQuotations } from "@/src/features/swap";
import { refreshActivities } from "@/src/features/visits";

/**
 * Penyegaran SELURUH data lapangan — orkestrasi lintas-fitur, di lapisan `src/sync/`.
 *
 * **Kenapa di sini dan bukan di salah satu fitur.** Enam jalur baca di bawah dimiliki enam
 * fitur berbeda (trip, biaya, top-up, cargo, titipan, muatan van, rencana kunjungan), dan
 * `features/*` DILARANG saling impor — ditegakkan lint. `src/sync/` adalah lapisan yang
 * memang ditetapkan sebagai orkestrasi lintas-domain dan boleh mengimpor fitur, sama
 * seperti `engine.ts` di sebelahnya.
 *
 * **Akibatnya satu arah, dan itu harus dijaga: `features/*` TIDAK BOLEH mengimpor berkas
 * ini.** Kalau sampai terjadi, modul yang mengimpor fitur akan diimpor balik oleh fitur
 * dan siklusnya jadi nyata. Karena itu layar yang perlu menyegarkan seluruh data lapangan
 * (tab Trip, Beranda, Muatan van, Rencana kunjungan) menerima penyegarnya sebagai PROP
 * dari route-nya — lihat `src/sync/hooks.ts` untuk hook yang membungkusnya.
 *
 * ---
 *
 * **Kenapa dokumen lapangan dibaca per-endpoint, bukan lewat `/sync/pull`.** Endpoint
 * agregat itu SUDAH ADA sejak 15 Agu 2026 — tetapi paketnya sengaja TIDAK memuat dokumen
 * lapangan (§15.1): melebarkannya berarti mengubah satu payload yang dipakai seluruh
 * sinkron demi layar yang endpoint-nya sudah ada dan hanya dibutuhkan saat trip berjalan.
 * Dokumen lapangan karena itu dibaca memakai izin yang memang sudah dipegang
 * sales (`expense:read`, `topup:read`, `cargo:read_own`, `titip:read`, `activity:read`,
 * `stock:view`) — dan `trip:read_own` untuk tripnya sendiri. Dua di antaranya ber-action
 * `read_own`, bukan `read`: endpoint daftarnya tidak menyaring per-pemilik, jadi izin
 * `read` di tangan sales berarti seluruh trip dan kiriman semua sales bisa dibaca.
 *
 * **Hasilnya SELALU ditulis ke cache**, bukan disimpan di state layar: itulah yang membuat
 * layar tetap terisi saat jaringan hilang, dan yang membuat baris optimistic hidup
 * berdampingan dengan baris server dalam satu daftar.
 *
 * **KLASTER MOCK:** fungsi di bawah dan empat jalur baca yang dipanggilnya short-circuit
 * saat `env.useMock` — cache-nya sudah di-seed `bootstrap/seed.ts`, jadi pull inert (pola
 * yang sama dengan `sync/engine.ts`). Dua jalur yang dimulai setelah 13 Agu 2026
 * (`refreshActivities`, `refreshVanStock`) sengaja TIDAK punya blok itu; dalam mode mock
 * keduanya tak pernah tercapai sebab fungsi ini sudah berhenti lebih dulu. Hapus blok mock
 * saat BE rilis; lihat docs/FE-MOCK-CHECKLIST.md.
 */

/**
 * Guard re-entrancy. Beranda dan tab Trip sama-sama menyegarkan saat dibuka, dan keduanya
 * sering mount berbarengan. Tanpa ini satu pembukaan aplikasi menembakkan dua belas
 * permintaan HTTP untuk data yang sama — mahal di jaringan lapangan, dan urutan penulisan
 * cache-nya jadi tak tentu. Pemanggil kedua IKUT menunggu hasil yang pertama, bukan
 * dilewatkan begitu saja: ia menunggu penyegaran, bukan sekadar memicunya.
 */
let sedangMenyegarkan: Promise<void> | null = null;

/**
 * Segarkan dokumen milik SATU outlet — dipakai saat layar kunjungan dibuka.
 *
 * Terpisah dari {@link refreshFieldData} karena lingkupnya memang berbeda: yang itu
 * berlingkup TRIP dan ditarik saat tab dibuka, sedangkan slip berlingkup OUTLET dan
 * melintasi batas trip. Menggabungkannya berarti menarik slip seluruh rute setiap kali tab
 * Trip dibuka — puluhan permintaan di jaringan lapangan demi dokumen yang mungkin tak satu
 * pun dibuka hari itu.
 *
 * <b>Sejak 29 Agu 2026 yang ditarik adalah SELURUH slip outlet, bukan hanya yang terbuka.</b>
 * Menu Balance stock cuma membutuhkan yang terbuka, tetapi menu Tukar barang membutuhkan yang
 * SUDAH ditutup — barang yang bisa ditukar adalah barang yang sudah tertagih. Yang terbuka
 * adalah bagian dari yang seluruhnya, jadi satu permintaan melayani kedua menu; dua permintaan
 * untuk pertanyaan yang saling memuat hanya menggandakan lalu lintas di jaringan lapangan.
 *
 * Kegagalannya DITELAN menjadi keheningan yang disengaja: layar sudah menampilkan isi
 * cache, dan sales yang kehilangan sinyal di depan toko tidak butuh layar merah.
 */
export async function refreshOutletDocuments(outletId: string): Promise<void> {
  if (env.useMock) return;
  await refreshOutletQuotations(outletId);
}

/**
 * Segarkan seluruh data lapangan sekali jalan — dipakai tarik-untuk-segarkan di tab Trip,
 * Beranda, Muatan van, dan Rencana kunjungan.
 *
 * Trip dibaca lebih dulu dan berurutan, sisanya paralel: kelima daftar berikutnya
 * membutuhkan `tripId` yang baru saja diperoleh, dan menjalankannya berbarengan dengan
 * pembacaan trip berarti menyaring memakai id yang sudah usang.
 *
 * Kegagalan satu daftar tidak menjatuhkan yang lain (`allSettled`): sales yang sinyalnya
 * putus-putus lebih baik mendapat empat dari lima daftar daripada nol.
 */
export async function refreshFieldData(): Promise<void> {
  if (env.useMock) return;
  if (sedangMenyegarkan) return sedangMenyegarkan;
  sedangMenyegarkan = jalankanRefreshFieldData().finally(() => {
    sedangMenyegarkan = null;
  });
  return sedangMenyegarkan;
}

async function jalankanRefreshFieldData(): Promise<void> {
  await refreshCurrentTrip();
  const trip = tripsDao.getCurrent();
  if (!trip) return;
  await Promise.allSettled([
    refreshExpenses(trip.id),
    refreshTopupRequests(trip.id),
    refreshCargoShipments(trip.id),
    refreshTitips(),
    refreshActivities(trip.id),
    // Muatan van ikut di sini, bukan dipanggil terpisah dari layarnya: kartu muatan di
    // Beranda dan layar Muatan van membacanya dari cache yang SAMA, dan cache yang hanya
    // terisi saat layarnya dibuka akan membuat Beranda melaporkan van kosong kepada sales
    // yang belum pernah membuka layar itu.
    refreshVanStock(trip.vanLocationId),
  ]);

  /*
   * SESUDAH seluruh penyegaran, bukan setelah masing-masing: yang baru saja ditulis di atas
   * adalah keadaan menurut SERVER, dan server belum mengenal dokumen yang masih mengantre.
   * Tanpa langkah ini saldo van kembali seperti sebelum slip dicatat, dan kunjungan yang
   * sudah di-checkout terbuka lagi. Lihat `applyPendingEffects`.
   */
  applyPendingEffects();
}
