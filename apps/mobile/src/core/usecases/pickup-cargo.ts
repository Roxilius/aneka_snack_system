import { cargoPickupPayloadSchema } from "@anekasnack/contracts";
import type { CargoShipment, StockCondition } from "@anekasnack/types";
import { enqueueMutation } from "./enqueue-mutation";
import { pesanValidasi, type PetaLabelField } from "../validation";
import { FieldMutationError, type RecordExpenseDeps } from "./record-expense";

/**
 * Mengambil kiriman cargo di loket (§6.2) — stok berpindah `CARGO_IN_TRANSIT` → van.
 *
 * Memenuhi ketiga kriteria usecase: integritas stok (barang MASUK van, dan seluruh
 * penjualan sesudahnya bergantung padanya), tidak reversibel, dan melewati antrean offline.
 *
 * Brief §3.3 tidak menyebutnya secara eksplisit — ia hanya menamai biaya dan titip — tetapi
 * kriterianya yang menentukan, bukan daftarnya. Yang memang TIDAK diangkat adalah pengajuan
 * top-up: ia tak menyentuh stok maupun uang, jadi screen → hook → dao sudah cukup.
 *
 * Dua hal yang sengaja TIDAK ada di sini:
 * - **`vanLocationId`.** Server menentukannya dari trip; klien yang menyebutkannya membuka
 *   peluang barang mendarat di van orang lain.
 * - **Sisa yang tak muat.** Itu dokumen titip TERSENDIRI (`createTitip` dengan
 *   `sourceLocationId` = lokasi transit). Satu dokumen yang memindahkan stok ke dua arah
 *   tak bisa lagi menjawab berapa yang benar-benar naik van.
 */

export type PickupCargoDeps = RecordExpenseDeps;

export interface PickupCargoInput {
  shipmentId: string;
  /** Per (produk, kondisi) — kardus yang dibuka di loket tak lagi punya identitas. */
  receivedItems: { productId: string; qty: number; condition: StockCondition }[];
  notes?: string | null;
  pickedAt?: string | null;
}

/** Nama Indonesia tiap field payload — lihat `core/validation.ts`. */
const LABEL_FIELD: PetaLabelField = {
  receivedItems: "Barang yang diterima",
  "receivedItems.qty": "Jumlah yang diterima",
  "receivedItems.productId": "Produk yang diterima",
  "receivedItems.condition": "Kondisi barang",
};

export function pickupCargo(deps: PickupCargoDeps, input: PickupCargoInput): CargoShipment {
  const { outbox, cache, trip, clock, id } = deps;

  const current = trip.current();
  if (!current) {
    throw new FieldMutationError("Belum ada trip berjalan — cargo tidak bisa diambil.");
  }
  if (current.status !== "IN_PROGRESS") {
    throw new FieldMutationError("Trip belum berangkat; belum ada van untuk menerima cargo.");
  }

  const shipment = cache.findCargo(input.shipmentId);
  if (!shipment) throw new FieldMutationError("Kiriman tidak ditemukan di perangkat ini.");
  // Cermin `CargoServiceImpl.pickup`. Tidak ada status `ARRIVED` di mana pun (dibuang
  // 19 Jul 2026): `IN_TRANSIT` langsung ke `PICKED_UP`.
  if (shipment.status !== "IN_TRANSIT") {
    throw new FieldMutationError(
      `Cargo berstatus ${shipment.status}; hanya yang masih dalam perjalanan bisa diambil.`,
    );
  }

  const payload = {
    pickedAt: input.pickedAt ?? clock.now().toISOString(),
    notes: input.notes ?? null,
    receivedItems: input.receivedItems,
    createdTz: clock.timeZone(),
  };

  const parsed = cargoPickupPayloadSchema.safeParse(payload);
  if (!parsed.success) {
    throw new FieldMutationError(
      pesanValidasi(parsed.error.issues, LABEL_FIELD, "Data penerimaan tidak sah."),
    );
  }

  enqueueMutation(
    { outbox, clock, id },
    {
      entity: "CARGO_PICKUP",
      endpoint: `/api/cargo/shipments/${input.shipmentId}/pickup`,
      method: "POST",
      payload: parsed.data,
    },
  );

  // Seperti ambil-titipan: yang berubah adalah dokumen yang SUDAH dikenal server, jadi
  // id-nya tetap id server dan pembacaan online berikutnya cukup menimpanya.
  //
  // Yang dioper adalah payload yang SUDAH divalidasi, bukan `input` mentah: keduanya
  // harus menceritakan pengambilan yang sama persis, dan cache yang diisi dari sumber
  // lain akan menyimpang dari apa yang benar-benar dikirim ke server.
  cache.markCargoPickedUp(input.shipmentId, parsed.data);
  return {
    ...shipment,
    status: "PICKED_UP",
    pickedAt: parsed.data.pickedAt ?? null,
    pickupNotes: parsed.data.notes ?? null,
    receivedItems: parsed.data.receivedItems,
  };
}
