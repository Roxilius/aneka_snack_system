import { pageResponseSchema, stockBalanceSchema } from "@anekasnack/contracts";
import { stockBalancesDao } from "@/src/db/dao";
import { apiFetch } from "@/src/services/http/client";
import { qs } from "@/src/shared/lib/query-string";

/**
 * Baca-online muatan van, dengan penulisan TEMBUS ke cache SQLite.
 *
 * Alasan dokumen lapangan dibaca per-endpoint (bukan lewat `/sync/pull`), alasan hasilnya
 * SELALU ditulis ke cache alih-alih disimpan di state layar, dan aturan klaster mock yang
 * berlaku bagi keenam jalur baca ini ditulis sekali di `src/sync/field.ts` — modul yang
 * memanggil semuanya.
 */

/**
 * `GET /stock/balances?locationId=<van>` — isi van trip berjalan, per (produk, kondisi).
 *
 * **Dibaca dari modul STOK, bukan dari dashboard.** Muatan van adalah daftar barang, dan
 * daftar barang yang diringkas menjadi satu angka di kartu ringkasan tidak bisa dipakai
 * menawarkan apa pun. Izinnya (`stock:view`) memang sudah dipegang sales lewat blok
 * tersendiri di V003, jadi tak ada endpoint baru yang perlu dibuat untuk ini.
 *
 * **TANPA blok `if (env.useMock)`** — pekerjaan yang dimulai setelah 13 Agu 2026 memakai
 * jalur HTTP-nya langsung (CLAUDE.md). Dalam mode mock ia tak pernah dipanggil dari
 * orkestrator penyegaran, yang sudah berhenti lebih dulu.
 *
 * Ukuran halaman 200, lebih besar dari daftar dokumen lain dan karena alasan yang mirip
 * dengan `refreshActivities`: cacahnya bukan sebanyak produk melainkan sebanyak
 * (produk × kondisi), dan halaman yang terpotong akan menghilangkan justru baris `SPOILED`
 * yang terurut belakangan — barang yang tak boleh dijual, hilang dari layar yang ada untuk
 * memisahkannya.
 *
 * `vanLocationId` datang dari cache trip. Ia `null` hanya pada baris cache LAMA (kolomnya
 * ditambahkan belakangan); trip yang ditulis `GET /trips/current` selalu membawanya, sebab
 * `trips.van_location_id` NOT NULL di backend. Tanpa itu fungsi ini diam saja alih-alih
 * menebak lokasi — saldo lokasi yang salah lebih buruk daripada tidak ada saldo.
 */
export async function refreshVanStock(vanLocationId: string): Promise<void> {
  /**
   * Baris cache lama memetakan `van_location_id` NULL menjadi string kosong
   * (`trips.mapper.ts`), dan `qs()` MEMBUANG nilai kosong — tanpa pagar ini permintaannya
   * berubah menjadi `/stock/balances` tanpa filter, yaitu saldo SELURUH lokasi, lalu
   * `replaceForLocation("")` menuliskannya semua sebagai isi van. Sales akan membaca
   * seluruh gudang sebagai muatannya sendiri.
   */
  if (!vanLocationId) return;
  const page = await apiFetch(
    `/api/stock/balances${qs({ locationId: vanLocationId, page: 0, size: 200 })}`,
    pageResponseSchema(stockBalanceSchema),
  );
  stockBalancesDao.replaceForLocation(vanLocationId, page.content);
}
