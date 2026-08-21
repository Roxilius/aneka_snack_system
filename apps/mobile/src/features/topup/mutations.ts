import { createTopupPayloadSchema } from "@anekasnack/contracts";
import type { TopupRequest } from "@anekasnack/types";
import { enqueueMutationDeps } from "@/src/core/container";
import { enqueueMutation } from "@/src/core/usecases/enqueue-mutation";
import { FieldMutationError } from "@/src/core/usecases/record-expense";
import { pesanValidasi, type PetaLabelField } from "@/src/core/validation";
import { topupRequestsDao, tripsDao } from "@/src/db/dao";
import { systemClock, cryptoId } from "@/src/adapters/system";

/**
 * Perekat tipis antara layar dan lapisan bawah — layar tidak merakit dependency sendiri.
 *
 * Pengajuan top-up SENGAJA tidak diangkat ke `core/usecases`. Kriteria conventions.md §4.6
 * menuntut ketiganya sekaligus (uang/integritas + tidak reversibel + sulit diuji lewat UI),
 * dan pengajuan top-up tidak memenuhi yang pertama: ia tak menyentuh stok maupun uang —
 * barang baru bergerak ketika gudang menerbitkan cargo. Menaikkannya "biar seragam" hanya
 * menambah berkas tanpa menambah keyakinan.
 */

export { FieldMutationError };

/** Nama Indonesia tiap field payload — lihat `core/validation.ts`. */
const LABEL_FIELD: PetaLabelField = {
  destination: "Usulan loket tujuan",
  items: "Barang yang diminta",
  "items.qty": "Jumlah yang diminta",
  "items.productId": "Produk yang dipilih",
  tripId: "Trip berjalan",
};

/**
 * Ajukan top-up (§6.3) — screen → dao, tanpa usecase.
 *
 * Meski begitu, dua aturan tetap ditegakkan di sini karena keduanya menyangkut apa yang
 * DIKIRIM, bukan apa yang ditampilkan: payload divalidasi sebelum mengantre (cacat yang
 * lolos hanya ditemukan server, 5× percobaan kemudian), dan `createdTz` diambil dari zona
 * PERANGKAT — server berjalan di UTC, dan outbox di-push belakangan.
 *
 * Konteks trip dibaca LANGSUNG dari `tripsDao`, bukan lewat hook milik `features/trip`:
 * impor lintas-fitur dilarang, dan DAO memang lapisan yang boleh dipakai bersama.
 */
export function ajukanTopup(input: {
  destination?: string | null;
  notes?: string | null;
  /**
   * `productName` ikut dan sengaja TIDAK dikirim ke server — ia dibuang skema payload,
   * lalu dipakai lagi untuk BARIS OPTIMISTIC di bawah. Tanpa itu, permintaan yang baru
   * saja diajukan muncul di daftar sebagai baris tanpa nama sampai sinkron berikutnya
   * membawakan versi server — dan sales membaca dokumennya sendiri seperti data rusak.
   */
  items: { productId: string; productName?: string | null; qty: number }[];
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
    throw new FieldMutationError(
      pesanValidasi(parsed.error.issues, LABEL_FIELD, "Data permintaan tidak sah."),
    );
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
      // Nama dibawa dari layar, bukan dari server: baris ini memang belum pernah ada di
      // sana. Server mengirimkan namanya sendiri saat versi resminya datang.
      productName: item.productName ?? null,
      qty: item.qty,
      fulfilledQty: 0,
    })),
    createdTz: payload.createdTz,
  };
  topupRequestsDao.insertPending(request);
  return request;
}
