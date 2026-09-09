import { checkInPayloadSchema } from "@anekasnack/contracts";
import type { Activity, ActivityKind, ActivityServiceType } from "@anekasnack/types";
import { pesanValidasi, type PetaLabelField } from "../validation";
import { enqueueMutation } from "./enqueue-mutation";
import { FieldMutationError, type RecordExpenseDeps } from "./record-expense";

/**
 * Pembuka sebuah episode kerja lapangan (§7.1) — check-in outlet MAUPUN penjualan di van.
 *
 * <b>Dua bentuk, satu jalur</b> (26 Agu 2026). `WALK_IN` adalah penjualan kepada pembeli
 * perorangan di depan van: tanpa outlet, tanpa GPS yang perlu diisikan ke master, tanpa
 * "toko tutup". Sisanya — slip, kuitansi, checkout — memakai rantai yang sama persis, dan
 * itulah sebabnya walk-in tidak punya usecase tersendiri: rantai kedua yang mirip akan
 * menyimpang dari yang pertama tepat pada aturan yang paling jarang disentuh.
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
  /**
   * `null` = penjualan WALK-IN, di depan van. Bukan "outlet yang belum dipilih": layar
   * walk-in memang tak pernah punya satu, dan usecase ini menerjemahkannya jadi
   * `kind = WALK_IN` — bukan menebaknya dari nilai yang kebetulan kosong.
   */
  outletId: string | null;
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
  kind: "Jenis kunjungan",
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
  const kind: ActivityKind = input.outletId ? "OUTLET_VISIT" : "WALK_IN";
  /*
   * Walk-in SELALU `NORMAL`, mencerminkan aturan server. "Toko tutup" tak punya arti di depan
   * van, dan episode yang lahir `COMPLETED` tak akan pernah bisa menjual apa pun — sales cuma
   * bisa membukanya lagi sambil meninggalkan catatan kosong.
   */
  const serviceType: ActivityServiceType = kind === "WALK_IN" ? "NORMAL" : input.serviceType;
  const payload = {
    id: activityId,
    tripId: current.id,
    kind,
    outletId: input.outletId,
    serviceType,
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
    kind,
    serviceType,
    outletId: input.outletId,
    outletName: null,
    salesUserId: "",
    salesUserName: null,
    /*
     * `CLOSED` langsung COMPLETED, mencerminkan aturan server. Kalau layar menampilkannya
     * sebagai kunjungan yang masih terbuka, sales akan mencari tombol Checkout yang tidak
     * akan pernah ada untuk outlet yang tertutup.
     */
    status: serviceType === "CLOSED" ? "COMPLETED" : "STARTED",
    checkInAt: payload.checkInAt,
    checkInLat: payload.checkInLat,
    checkInLng: payload.checkInLng,
    completedAt: serviceType === "CLOSED" ? payload.checkInAt : null,
    canceledAt: null,
    cancelReason: null,
    notes: payload.notes,
    photos: [],
    createdTz: payload.createdTz,
  };
  cache.insertPendingActivity(activity);
  return activity;
}
