import { checkInPayloadSchema } from "@anekasnack/contracts";
import type { Activity, ActivityServiceType } from "@anekasnack/types";
import { pesanValidasi, type PetaLabelField } from "../validation";
import { enqueueMutation } from "./enqueue-mutation";
import { FieldMutationError, type RecordExpenseDeps } from "./record-expense";

/**
 * Check-in kunjungan outlet (§7.1) — pembuka seluruh alur lapangan.
 *
 * <b>Diangkat ke usecase</b> meski tak menyentuh uang maupun stok, dan itu memang
 * pengecualian terhadap kriteria conventions §4.6 yang perlu dijelaskan: kunjungan adalah
 * INDUK yang ditunjuk seluruh dokumen berikutnya — quotation, checkout, swap, foto. Id yang
 * salah di sini tidak melahirkan satu catatan keliru, melainkan seuntai dokumen yang
 * menggantung pada kunjungan yang tak pernah ada, dan tak satu pun bisa diperbaiki dari
 * lapangan. Itu setara "tidak reversibel" pada kriteria itu.
 *
 * <b>Id dibuat DI SINI dan dikirim ke server</b> (keputusan 21 Agu 2026). Inilah yang
 * membuat sales bisa berjualan tanpa sinyal: dokumen berikutnya sudah punya sesuatu untuk
 * ditunjuk pada detik kunjungan dicatat, bukan setelah antreannya terkirim.
 *
 * <b>Foto masuk sebagai URI LOKAL</b>, bukan URL. Mesin sinkron yang mengunggahnya lalu
 * menukarnya sebelum dokumen dikirim (§17.3) — dan `photoTripId` pada entri antrean yang
 * memberitahunya di trip mana berkas itu harus disimpan.
 */

export type CheckInDeps = RecordExpenseDeps;

export interface CheckInInput {
  outletId: string;
  serviceType: ActivityServiceType;
  /** Null bila perangkat gagal mengunci GPS — kunjungan tetap sah dicatat (R-06). */
  lat?: number | null;
  lng?: number | null;
  notes?: string | null;
  /** URI berkas di perangkat (`file://…`), hasil `services/files`. */
  photoUris?: string[];
}

/** Nama Indonesia tiap field payload — lihat `core/validation.ts`. */
const LABEL_FIELD: PetaLabelField = {
  id: "Kunjungan",
  outletId: "Outlet yang dikunjungi",
  serviceType: "Hasil kunjungan",
  tripId: "Trip berjalan",
  checkInAt: "Waktu check-in",
};

export function checkIn(deps: CheckInDeps, input: CheckInInput): Activity {
  const { outbox, cache, trip, clock, id } = deps;

  const current = trip.current();
  if (!current) {
    throw new FieldMutationError("Belum ada trip berjalan — kunjungan tidak bisa dicatat.");
  }
  /*
   * Backend menolaknya juga (`TRIP_NOT_ACTIVE`). Menolak di sini berarti sales tahu SEKARANG,
   * bukan setelah entrinya gagal berkali-kali di antrean — saat ia sudah di outlet berikutnya.
   */
  if (current.status !== "IN_PROGRESS") {
    throw new FieldMutationError(
      "Trip belum berangkat; kunjungan hanya bisa dicatat setelah van dimuat.",
    );
  }

  const now = clock.now();
  const activityId = id.uuid();
  const payload = {
    id: activityId,
    tripId: current.id,
    outletId: input.outletId,
    serviceType: input.serviceType,
    checkInLat: input.lat ?? null,
    checkInLng: input.lng ?? null,
    checkInAt: now.toISOString(),
    notes: input.notes ?? null,
    photoUrls: input.photoUris ?? [],
    createdTz: clock.timeZone(),
  };

  const parsed = checkInPayloadSchema.safeParse(payload);
  if (!parsed.success) {
    throw new FieldMutationError(
      pesanValidasi(parsed.error.issues, LABEL_FIELD, "Data kunjungan tidak sah."),
    );
  }

  enqueueMutation(
    { outbox, clock, id },
    {
      entity: "ACTIVITY",
      endpoint: "/api/activities",
      method: "POST",
      payload: parsed.data,
      // Foto check-in disimpan di bawah trip ini; lihat §17.3 untuk alasan nilainya diisi
      // SAAT MENGANTRE alih-alih dibaca saat push.
      photoTripId: current.id,
    },
  );

  /*
   * Baris optimistic memakai id yang SAMA dengan yang dikirim ke server — bukan `clientId`
   * entri outbox seperti dokumen lapangan lain. Itu bisa dilakukan justru karena
   * `POST /activities` menerima id dari klien, dan akibatnya baris ini tak butuh
   * `prunePending`: jawaban server akan menimpanya apa adanya saat sinkron berjalan.
   */
  const activity: Activity = {
    id: activityId,
    tripId: current.id,
    kind: "OUTLET_VISIT",
    serviceType: input.serviceType,
    outletId: input.outletId,
    outletName: null,
    salesUserId: "",
    salesUserName: null,
    /*
     * `CLOSED` langsung COMPLETED, mencerminkan aturan server. Kalau layar menampilkannya
     * sebagai kunjungan yang masih terbuka, sales akan mencari tombol Checkout yang tidak
     * akan pernah ada untuk outlet yang tertutup.
     */
    status: input.serviceType === "CLOSED" ? "COMPLETED" : "STARTED",
    checkInAt: payload.checkInAt,
    checkInLat: payload.checkInLat,
    checkInLng: payload.checkInLng,
    completedAt: input.serviceType === "CLOSED" ? payload.checkInAt : null,
    canceledAt: null,
    cancelReason: null,
    notes: payload.notes,
    photos: [],
    createdTz: payload.createdTz,
  };
  cache.insertPendingActivity(activity);
  return activity;
}
