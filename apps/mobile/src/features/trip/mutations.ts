import { createTopupPayloadSchema } from "@anekasnack/contracts";
import type { TopupRequest } from "@anekasnack/types";
import { enqueueMutationDeps, fieldMutationDeps } from "@/src/core/container";
import { enqueueMutation } from "@/src/core/usecases/enqueue-mutation";
import { createTitip, type CreateTitipInput } from "@/src/core/usecases/create-titip";
import { pickupCargo, type PickupCargoInput } from "@/src/core/usecases/pickup-cargo";
import { pickupTitip, type PickupTitipInput } from "@/src/core/usecases/pickup-titip";
import {
  FieldMutationError,
  recordExpense,
  type RecordExpenseInput,
} from "@/src/core/usecases/record-expense";
import { topupRequestsDao, tripsDao } from "@/src/db/dao";
import { systemClock, cryptoId } from "@/src/adapters/system";

/**
 * Perekat tipis antara layar dan usecase — layar tidak merakit dependency sendiri.
 *
 * Empat dari lima mutasi diteruskan ke `core/usecases`; yang kelima (ajukan top-up)
 * sengaja TIDAK diangkat ke sana. Kriteria conventions.md §4.6 menuntut ketiganya sekaligus
 * (uang/integritas + tidak reversibel + sulit diuji lewat UI), dan pengajuan top-up tidak
 * memenuhi yang pertama: ia tak menyentuh stok maupun uang — barang baru bergerak ketika
 * gudang menerbitkan cargo. Menaikkannya "biar seragam" hanya menambah berkas tanpa
 * menambah keyakinan.
 */

export { FieldMutationError };

export const catatBiaya = (input: RecordExpenseInput) => recordExpense(fieldMutationDeps, input);

export const titipkanBarang = (input: CreateTitipInput) => createTitip(fieldMutationDeps, input);

export const ambilTitipan = (input: PickupTitipInput) => pickupTitip(fieldMutationDeps, input);

export const ambilCargo = (input: PickupCargoInput) => pickupCargo(fieldMutationDeps, input);

/**
 * Ajukan top-up (§6.3) — screen → dao, tanpa usecase.
 *
 * Meski begitu, dua aturan tetap ditegakkan di sini karena keduanya menyangkut apa yang
 * DIKIRIM, bukan apa yang ditampilkan: payload divalidasi sebelum mengantre (cacat yang
 * lolos hanya ditemukan server, 5× percobaan kemudian), dan `createdTz` diambil dari zona
 * PERANGKAT — server berjalan di UTC, dan outbox di-push belakangan.
 */
export function ajukanTopup(input: {
  destination?: string | null;
  notes?: string | null;
  items: { productId: string; qty: number }[];
}): TopupRequest {
  const trip = tripsDao.getCurrent();
  if (!trip) throw new FieldMutationError("Belum ada trip berjalan — top-up tidak bisa diajukan.");
  if (trip.status !== "IN_PROGRESS") {
    throw new FieldMutationError("Trip belum berangkat; top-up diajukan saat van sudah di jalan.");
  }

  const payload = {
    tripId: trip.id,
    destination: input.destination?.trim() || null,
    notes: input.notes?.trim() || null,
    items: input.items,
    createdTz: systemClock.timeZone(),
  };

  const parsed = createTopupPayloadSchema.safeParse(payload);
  if (!parsed.success) {
    throw new FieldMutationError(parsed.error.issues[0]?.message ?? "Data permintaan tidak sah.");
  }

  const entry = enqueueMutation(enqueueMutationDeps, {
    entity: "TOPUP_REQUEST",
    endpoint: "/api/topup-requests",
    method: "POST",
    payload: parsed.data,
  });

  const request: TopupRequest = {
    // Ditautkan ke entri outbox — `POST /topup-requests` tak menerima id dari klien, jadi
    // inilah satu-satunya cara membuang baris ini setelah versi servernya datang.
    id: entry.clientId,
    tripId: trip.id,
    requestedByUserId: "",
    requestedByUserName: null,
    destination: payload.destination,
    notes: payload.notes,
    status: "PENDING",
    rejectReason: null,
    cargoShipmentId: null,
    requestedAt: systemClock.now().toISOString(),
    // `fulfilledQty` 0, bukan absen: layar memajangnya sebagai "0 dari 120", dan medan yang
    // hilang membuatnya terbaca "— dari 120".
    items: input.items.map((item) => ({
      id: cryptoId.uuid(),
      productId: item.productId,
      qty: item.qty,
      fulfilledQty: 0,
    })),
    createdTz: payload.createdTz,
  };
  topupRequestsDao.insertPending(request);
  return request;
}
