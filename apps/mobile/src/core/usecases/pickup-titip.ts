import { titipPickupPayloadSchema } from "@anekasnack/contracts";
import type { StockTitip } from "@anekasnack/types";
import { enqueueMutation } from "./enqueue-mutation";
import { pesanValidasi, type PetaLabelField } from "../validation";
import { FieldMutationError, type RecordExpenseDeps } from "./record-expense";

/**
 * Mengambil kembali titipan (§6.4) — boleh SEBAGIAN, dan boleh setelah tripnya ditutup.
 *
 * Memenuhi ketiga kriteria usecase: integritas stok, tidak reversibel, dan aritmetika
 * sisa-per-baris yang mustahil diuji lewat UI dengan biaya wajar — justru bagian inilah
 * yang paling mudah salah.
 *
 * Dua aturan yang ditegakkan di sini, keduanya cermin `TitipServiceImpl.pickup`:
 *
 * 1. **Baris ditunjuk lewat `titipItemId`, bukan `productId`.** Satu produk boleh punya
 *    beberapa baris titip (dua kardus), jadi produk saja tidak cukup untuk tahu baris mana
 *    yang berkurang.
 * 2. **`PICKED_UP` hanya saat SELURUH baris habis.** Sisa sebanyak apa pun membuat
 *    dokumennya tetap `OPEN` — barang perusahaan yang masih di tempat orang lain tidak
 *    boleh hilang dari daftar.
 */

export type PickupTitipDeps = RecordExpenseDeps;

export interface PickupTitipInput {
  titipId: string;
  items: { titipItemId: string; qty: number }[];
  notes?: string | null;
  pickedAt?: string | null;
}

/** Nama Indonesia tiap field payload — lihat `core/validation.ts`. */
const LABEL_FIELD: PetaLabelField = {
  titipId: "Titipan yang dipilih",
  items: "Kemasan yang diambil",
  "items.qty": "Jumlah yang diambil",
  "items.titipItemId": "Baris titipan yang dipilih",
};

export function pickupTitip(deps: PickupTitipDeps, input: PickupTitipInput): StockTitip {
  const { outbox, cache, trip, clock, id } = deps;

  const current = trip.current();
  if (!current) {
    throw new FieldMutationError("Belum ada trip berjalan — titipan tidak bisa diambil.");
  }
  if (current.status !== "IN_PROGRESS") {
    throw new FieldMutationError("Trip belum berangkat; belum ada van untuk menerima titipan.");
  }

  const titip = cache.findTitip(input.titipId);
  if (!titip) throw new FieldMutationError("Titipan tidak ditemukan di perangkat ini.");
  if (titip.status === "PICKED_UP") {
    throw new FieldMutationError("Titipan ini sudah diambil seluruhnya.");
  }

  // Seluruh baris divalidasi SEBELUM satu pun angka bergerak: pengambilan separuh jadi
  // meninggalkan `pickedQty` yang tak cocok dengan apa pun, dan sales tidak punya cara
  // membatalkannya dari lapangan.
  for (const minta of input.items) {
    const baris = titip.items.find((item) => item.id === minta.titipItemId);
    if (!baris) throw new FieldMutationError("Baris titipan tidak ada di dokumen ini.");
    const sisa = baris.qty - (baris.pickedQty ?? 0);
    if (minta.qty > sisa) {
      throw new FieldMutationError(`Sisa titipan hanya ${sisa} pcs, diminta ${minta.qty}.`);
    }
  }

  const payload = {
    titipId: input.titipId,
    pickedAt: input.pickedAt ?? clock.now().toISOString(),
    notes: input.notes ?? null,
    items: input.items,
    createdTz: clock.timeZone(),
  };

  const parsed = titipPickupPayloadSchema.safeParse(payload);
  if (!parsed.success) {
    throw new FieldMutationError(
      pesanValidasi(parsed.error.issues, LABEL_FIELD, "Data pengambilan tidak sah."),
    );
  }

  enqueueMutation(
    { outbox, clock, id },
    {
      entity: "TITIP_PICKUP",
      endpoint: "/api/stock/titip-pickups",
      method: "POST",
      payload: parsed.data,
    },
  );

  /**
   * Baris optimistic di sini BUKAN dokumen baru melainkan pembaruan dokumen yang sudah ada,
   * jadi id-nya tetap id server. Konsekuensinya menyenangkan: pembacaan online berikutnya
   * cukup menimpanya lewat `upsertMany` biasa — tak perlu `prunePending` seperti pada
   * biaya & penitipan, yang id-nya memang belum pernah dikenal server.
   */
  const diambil = new Map(input.items.map((item) => [item.titipItemId, item.qty]));
  const items = titip.items.map((item) => ({
    ...item,
    pickedQty: (item.pickedQty ?? 0) + (diambil.get(item.id ?? "") ?? 0),
  }));

  const updated: StockTitip = {
    ...titip,
    items,
    status: items.every((item) => (item.pickedQty ?? 0) >= item.qty) ? "PICKED_UP" : "OPEN",
  };
  cache.applyPendingTitipPickup(updated);
  return updated;
}
