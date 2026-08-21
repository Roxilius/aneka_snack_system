import { cargoShipmentSchema, pageResponseSchema } from "@anekasnack/contracts";
import { env } from "@/src/config/env";
import { cargoShipmentsDao } from "@/src/db/dao";
import { apiFetch } from "@/src/services/http/client";
import { qs } from "@/src/shared/lib/query-string";

/**
 * Baca-online kiriman cargo, dengan penulisan TEMBUS ke cache SQLite.
 *
 * Alasan dokumen lapangan dibaca per-endpoint (bukan lewat `/sync/pull`), alasan hasilnya
 * SELALU ditulis ke cache alih-alih disimpan di state layar, dan aturan klaster mock yang
 * berlaku bagi keenam jalur baca ini ditulis sekali di `src/sync/field.ts` — modul yang
 * memanggil semuanya.
 */

/**
 * `GET /cargo/shipments?tripId=` — kiriman untuk trip ini, termasuk yang sudah diambil.
 *
 * Tanpa `prunePending` seperti tiga daftar lain di jalur ini: sales tidak pernah MEMBUAT
 * dokumen cargo (gudang yang menerbitkannya), jadi tak ada baris optimistic yang perlu
 * dibersihkan — penerimaannya mengubah dokumen yang id-nya sudah datang dari server.
 */
export async function refreshCargoShipments(tripId: string): Promise<void> {
  if (env.useMock) return;
  const page = await apiFetch(
    `/api/cargo/shipments${qs({ tripId, page: 0, size: 100 })}`,
    pageResponseSchema(cargoShipmentSchema),
  );
  cargoShipmentsDao.upsertMany(page.content);
}
