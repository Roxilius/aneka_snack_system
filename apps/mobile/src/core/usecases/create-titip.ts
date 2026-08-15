import { createTitipPayloadSchema } from "@anekasnack/contracts";
import type { StockTitip, StockTitipItem, TitipPlaceType } from "@anekasnack/types";
import { enqueueMutation } from "./enqueue-mutation";
import { FieldMutationError, type RecordExpenseDeps } from "./record-expense";

/**
 * Menitipkan barang (§6.4) — **titip = parkir stok, BUKAN konsinyasi**: barangnya tidak
 * dijual, dan bertahan lintas-trip.
 *
 * Memenuhi ketiga kriteria usecase (conventions.md §4.6): menyangkut INTEGRITAS STOK
 * (barang keluar van dan berpindah ke tangan orang lain), TIDAK REVERSIBEL (satu-satunya
 * jalan pulang adalah dokumen ambil-titipan tersendiri), dan mustahil diuji lewat UI
 * karena melewati antrean offline.
 *
 * Yang TIDAK dilakukan di sini: menggabungkan baris untuk produk yang sama. Dua kardus di
 * satu tempat adalah dua baris, dan itulah bentuk yang benar — penggabungannya jadi
 * movement per (produk, kondisi) urusan backend. Menggabungkan di klien menghapus label
 * kemasan yang justru jadi alasan packing list ada (jebakan #7 brief §6).
 */

export type CreateTitipDeps = RecordExpenseDeps;

export interface CreateTitipInput {
  /** Van, atau lokasi transit cargo bila sisa kiriman langsung dititipkan di loket. */
  sourceLocationId: string;
  titipPlace: { name: string; type: TitipPlaceType };
  items: StockTitipItem[];
  notes?: string | null;
  titipedAt?: string | null;
}

export function createTitip(deps: CreateTitipDeps, input: CreateTitipInput): StockTitip {
  const { outbox, cache, trip, clock, id } = deps;

  const current = trip.current();
  if (!current) {
    throw new FieldMutationError("Belum ada trip berjalan — penitipan tidak bisa dicatat.");
  }
  if (current.status !== "IN_PROGRESS") {
    throw new FieldMutationError("Trip belum berangkat; belum ada muatan untuk dititipkan.");
  }

  const titipedAt = input.titipedAt ?? clock.now().toISOString();
  const payload = {
    tripId: current.id,
    sourceLocationId: input.sourceLocationId,
    titipPlace: input.titipPlace,
    titipedAt,
    notes: input.notes ?? null,
    // `id` dibuang: baris ini belum pernah ada di server, dan mengirim id klien untuk
    // sesuatu yang server terbitkan sendiri hanya akan diabaikan diam-diam.
    items: input.items.map(({ id: _abaikan, productName: _nama, pickedQty: _diambil, ...rest }) => rest),
    createdTz: clock.timeZone(),
  };

  const parsed = createTitipPayloadSchema.safeParse(payload);
  if (!parsed.success) {
    throw new FieldMutationError(parsed.error.issues[0]?.message ?? "Data penitipan tidak sah.");
  }

  const entry = enqueueMutation(
    { outbox, clock, id },
    { entity: "TITIP", endpoint: "/api/stock/titips", method: "POST", payload: parsed.data },
  );

  const titip: StockTitip = {
    // Ditautkan ke entri outbox — alasannya sama dengan `record-expense`.
    id: entry.clientId,
    tripId: current.id,
    sourceLocationId: input.sourceLocationId,
    /**
     * Kosong sampai server menjawab: lokasi `CARGO_TITIP` DIBUAT-atau-DITEMUKAN server dari
     * nama tempat, jadi perangkat memang belum tahu id-nya. Mengarang id di sini akan
     * membuat baris lokal menunjuk lokasi yang tidak ada.
     */
    titipLocationId: "",
    titipPlaceName: input.titipPlace.name,
    titipedAt,
    notes: payload.notes,
    status: "OPEN",
    items: input.items.map((item) => ({ ...item, pickedQty: 0 })),
    createdTz: payload.createdTz,
  };
  cache.insertPendingTitip(titip);
  return titip;
}
